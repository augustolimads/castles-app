"use client";

import {
  AlertCircle,
  Check,
  CloudOff,
  CloudUpload,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCompendiumStore } from "../data/compendium-store";

interface CompendiumSyncBadgeProps {
  className?: string;
}

function formatSyncTime(timestamp: number | null): string {
  if (!timestamp) return "Ainda não sincronizado";
  const date = new Date(timestamp);
  return `Última sincronização às ${date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })}`;
}

export function CompendiumSyncBadge({ className }: CompendiumSyncBadgeProps) {
  const syncStatus = useCompendiumStore((state) => state.syncStatus);
  const pendingCount = useCompendiumStore((state) => state.pendingOps.length);
  const lastSyncedAt = useCompendiumStore((state) => state.lastSyncedAt);
  const lastError = useCompendiumStore((state) => state.lastError);
  const syncNow = useCompendiumStore((state) => state.syncNow);

  const isSyncing = syncStatus === "syncing";

  let icon = <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />;
  let label = "Sincronizar";
  let title = formatSyncTime(lastSyncedAt);
  let toneClass = "text-muted-foreground";

  if (syncStatus === "syncing") {
    icon = <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />;
    label =
      pendingCount > 0 ? `Salvando (${pendingCount})...` : "Sincronizando...";
    title = "Sincronizando alterações com o Firebase...";
    toneClass = "text-blue-600 dark:text-blue-400";
  } else if (syncStatus === "offline") {
    icon = <CloudOff className="h-3.5 w-3.5 text-muted-foreground" />;
    label =
      pendingCount > 0 ? `Offline (${pendingCount} local)` : "Offline (local)";
    title =
      pendingCount > 0
        ? "Sem conexão. Suas alterações estão salvas localmente e serão enviadas ao reconectar."
        : "Sem conexão. Usando catálogo em cache local.";
  } else if (syncStatus === "error") {
    icon = <AlertCircle className="h-3.5 w-3.5 text-destructive" />;
    label = "Tentar sincronizar";
    title = lastError
      ? `Erro ao sincronizar: ${lastError}. Clique para tentar novamente.`
      : "Erro ao sincronizar. Clique para tentar novamente.";
    toneClass = "text-destructive";
  } else if (pendingCount > 0 || syncStatus === "pending") {
    icon = <CloudUpload className="h-3.5 w-3.5 text-amber-500" />;
    label =
      pendingCount === 1
        ? "1 alteração local"
        : `${pendingCount} alterações locais`;
    title =
      "Alterações salvas localmente. Sincronização automática em breve — clique para sincronizar agora.";
    toneClass = "text-amber-600 dark:text-amber-400";
  } else if (syncStatus === "synced") {
    icon = <Check className="h-3.5 w-3.5 text-emerald-600" />;
    label = "Salvo na nuvem";
    title = `${formatSyncTime(lastSyncedAt)}. Clique para atualizar agora.`;
    toneClass = "text-emerald-700 dark:text-emerald-400";
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      title={title}
      disabled={isSyncing}
      onClick={() => void syncNow({ forcePull: true })}
      className={cn(
        "h-8 gap-1.5 px-2.5 text-xs font-normal border border-transparent hover:border-border",
        toneClass,
        className,
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
