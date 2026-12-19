"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { flushScheduledSync, getQueue, processSyncQueue } from "@/lib/sync";
import { isCloudSyncEnabled } from "@/lib/sync/feature-flags";
import { useSyncStatusStore } from "@/lib/sync/sync-status-store";
import { useAuthStore } from "@/modules/auth/use-auth";

const SYNC_INTERVAL_MS = 3 * 60 * 1000; // 3 minutos

/**
 * Hook que gerencia sincronização automática em background.
 *
 * Responsabilidades:
 * - Restaurar contador de fila pendente na montagem
 * - Polling periódico da fila a cada 3 minutos (se online + autenticado)
 * - Processar fila pendente ao reconectar à internet
 * - Fazer flush do debounce ao ocultar a aba (visibilitychange)
 * - Atualizar status offline ao perder conexão
 */
export function useSyncScheduler() {
  const user = useAuthStore((s) => s.user);
  const setStatus = useSyncStatusStore((s) => s.setStatus);
  const setPendingChanges = useSyncStatusStore((s) => s.setPendingChanges);
  const cloudSyncEnabled = isCloudSyncEnabled();

  useEffect(() => {
    if (!cloudSyncEnabled) {
      setStatus("idle");
      setPendingChanges(0);
      return;
    }

    const pendingCount = getQueue().length;
    setPendingChanges(pendingCount);
    if (!navigator.onLine) {
      setStatus("offline");
    } else if (pendingCount > 0) {
      setStatus("pending");
    }
  }, [cloudSyncEnabled, setStatus, setPendingChanges]);

  // Polling periódico da fila pendente
  useEffect(() => {
    if (!cloudSyncEnabled || !user) return;

    const interval = setInterval(() => {
      if (!navigator.onLine || getQueue().length === 0) return;
      processSyncQueue().catch((err) => {
        console.error("[SyncScheduler] Erro no polling:", err);
        toast.error("Erro ao sincronizar, tentando novamente...");
      });
    }, SYNC_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [cloudSyncEnabled, user]);

  // Listeners de reconexão e visibilidade da aba
  useEffect(() => {
    if (!cloudSyncEnabled || !user) return;

    const handleOnline = () => {
      if (getQueue().length > 0) {
        processSyncQueue().catch((err) => {
          console.error(
            "[SyncScheduler] Erro ao sincronizar ao voltar online:",
            err,
          );
          toast.error("Erro ao sincronizar, tentando novamente...");
        });
      } else {
        const lastSync = useSyncStatusStore.getState().lastSync;
        setStatus(lastSync ? "synced" : "idle");
      }
    };

    const handleOffline = () => {
      setStatus("offline");
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushScheduledSync();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [cloudSyncEnabled, user, setStatus]);
}

/**
 * Componente wrapper para usar o hook no layout (Server Components não aceitam hooks).
 */
export function SyncScheduler() {
  useSyncScheduler();
  return null;
}
