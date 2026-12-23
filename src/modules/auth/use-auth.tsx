"use client";

import {
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  getRedirectResult,
  onIdTokenChanged,
  signInWithPopup,
  type User,
} from "firebase/auth";
import { arrayUnion, doc, getDoc, setDoc } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import {
  getFirebaseAuth,
  getFirebaseDb,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import { fullSync } from "@/lib/sync";
import { setIsAuthenticatedForSync } from "@/lib/sync/auth-state";
import { needsCloudMigration } from "@/lib/sync/cloud-migration";
import { isCloudSyncEnabled } from "@/lib/sync/feature-flags";
import { useSyncStatusStore } from "@/lib/sync/sync-status-store";

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
}

interface AuthActions {
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  signInWithGoogle: () => Promise<{
    success: boolean;
    redirected?: boolean;
    error?: string;
  }>;
  signInWithDiscord: () => void;
  signOut: () => Promise<void>;
}

let lastSyncedIdToken: string | null = null;
let lastEnsuredProfileUid: string | null = null;

async function syncServerSession(user: User | null): Promise<void> {
  try {
    if (!user) {
      lastSyncedIdToken = null;
      lastEnsuredProfileUid = null;
      await fetch("/api/auth/session", { method: "DELETE" });
      return;
    }

    const idToken = await user.getIdToken();
    if (idToken === lastSyncedIdToken) {
      return;
    }

    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (response.ok) {
      lastSyncedIdToken = idToken;
    }
  } catch (error) {
    console.error("[Auth] Erro ao sincronizar cookie de sessão:", error);
  }
}

async function ensureUserProfile(user: User): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  if (lastEnsuredProfileUid === user.uid) return;

  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);
    const nowIso = new Date().toISOString();
    const providerIds = user.providerData
      .map((p) => p.providerId)
      .filter(Boolean);

    await setDoc(
      userRef,
      {
        email: user.email ?? "",
        displayName: user.displayName ?? null,
        photoURL: user.photoURL ?? null,
        ...(providerIds.length > 0
          ? { providers: arrayUnion(...providerIds) }
          : {}),
        ...(snap.exists() ? {} : { createdAt: nowIso }),
        updatedAt: nowIso,
      },
      { merge: true },
    );
    lastEnsuredProfileUid = user.uid;
  } catch (error) {
    console.error(
      "[Auth] Erro ao salvar perfil do usuário no Firestore:",
      error,
    );
  }
}

function getFirebaseAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Login cancelado.";
    case "auth/account-exists-with-different-credential":
      return "Já existe uma conta com este e-mail usando outro provedor.";
    case "auth/network-request-failed":
      return "Erro de rede. Verifique sua conexão e tente novamente.";
    case "auth/unauthorized-domain":
      return "Domínio não autorizado no Firebase Auth. Adicione-o em Authentication → Settings → Authorized domains.";
    default:
      return error instanceof Error
        ? error.message
        : "Erro inesperado ao autenticar. Tente novamente.";
  }
}

export const useAuthStore = create<AuthState & AuthActions>((set) => ({
  user: null,
  loading: true,
  initialized: false,

  setUser: (user) => set({ user }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (initialized) => set({ initialized }),

  signInWithGoogle: async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return {
        success: false,
        error: "Firebase não configurado. Verifique o arquivo .env.local.",
      };
    }

    try {
      set({ loading: true });
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      const credential = await signInWithPopup(auth, provider);
      await Promise.all([
        syncServerSession(credential.user),
        ensureUserProfile(credential.user),
      ]);

      return { success: true };
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code?: unknown }).code)
          : "";

      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment" ||
        code === "auth/web-storage-unsupported"
      ) {
        // Navegadores embutidos (ex.: Symbiote do TaleSpire) bloqueiam popups e particionam o
        // sessionStorage, quebrando o signInWithRedirect ("missing initial state").
        // Em vez de redirecionar, orientamos a usar o login com Discord (sem sessionStorage).
        return {
          success: false,
          error:
            'Este navegador não permite o login com Google (popup/redirect bloqueado). Use "Continuar com Discord" ou abra o app em um navegador comum.',
        };
      }

      console.error("[Auth] Erro no login com Google:", error);
      return {
        success: false,
        error: getFirebaseAuthErrorMessage(error),
      };
    } finally {
      set({ loading: false });
    }
  },

  signInWithDiscord: () => {
    if (!isFirebaseConfigured()) {
      toast.error("Firebase não configurado. Verifique o arquivo .env.local.");
      return;
    }
    window.location.assign("/api/auth/discord");
  },

  signOut: async () => {
    const auth = getFirebaseAuth();
    try {
      set({ loading: true });
      if (auth) {
        await firebaseSignOut(auth);
      }
      await syncServerSession(null);
      setIsAuthenticatedForSync(false);
      set({ user: null });
    } catch (error) {
      console.error("[Auth] Erro ao fazer logout:", error);
    } finally {
      set({ loading: false });
    }
  },
}));

export const useAuth = () => {
  const store = useAuthStore();
  return store;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setLoading, setInitialized } = useAuthStore();
  const [showMigrationDialog, setShowMigrationDialog] = useState(false);
  const previousUidRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  type MigrationDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  };

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setIsAuthenticatedForSync(false);
      setUser(null);
      setLoading(false);
      setInitialized(true);
      return;
    }

    // Conclui eventual fluxo de fallback signInWithRedirect do Google
    getRedirectResult(auth).catch((error) => {
      console.error("[Auth Provider] Erro ao processar redirect:", error);
    });

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const previousUid = previousUidRef.current;
      const wasInitialized = initializedRef.current;

      previousUidRef.current = user?.uid ?? null;
      initializedRef.current = true;

      setIsAuthenticatedForSync(!!user);
      setUser(user);
      setLoading(false);
      setInitialized(true);

      if (user) {
        await syncServerSession(user);

        const justSignedIn = wasInitialized && previousUid !== user.uid;
        const restoredInitialSession = !wasInitialized;

        if (justSignedIn) {
          void ensureUserProfile(user);

          if (isCloudSyncEnabled()) {
            try {
              const needsMigration = await needsCloudMigration();
              if (needsMigration) {
                setShowMigrationDialog(true);
              } else {
                void fullySync();
              }
            } catch (error) {
              console.error("[Auth] Erro ao checar migração:", error);
              void fullySync();
            }
          } else {
            toast.info(
              "Nesta v1, dados locais e nuvem ficam separados (sem migração automática).",
            );
          }
        } else if (restoredInitialSession && isCloudSyncEnabled()) {
          // Sessão já autenticada ao abrir o app (ex.: outro dispositivo): puxa atualizações em background
          void fullSync().catch((error) => {
            console.error("[Auth] Erro no fullSync inicial:", error);
          });
        }
      } else if (previousUid) {
        await syncServerSession(null);
        useSyncStatusStore.getState().setStatus("offline");
      }
    });

    return () => {
      unsubscribe();
    };
  }, [setUser, setLoading, setInitialized]);

  const [MigrationDialog, setMigrationDialog] =
    useState<React.ComponentType<MigrationDialogProps> | null>(null);

  useEffect(() => {
    if (showMigrationDialog && !MigrationDialog) {
      import("@/modules/auth/cloud-migration-dialog").then((mod) => {
        setMigrationDialog(() => mod.CloudMigrationDialog);
      });
    }
  }, [showMigrationDialog, MigrationDialog]);

  return (
    <>
      {children}
      {showMigrationDialog && MigrationDialog && (
        <MigrationDialog
          open={showMigrationDialog}
          onOpenChange={setShowMigrationDialog}
        />
      )}
    </>
  );
}

async function fullySync(): Promise<void> {
  const toastId = toast.loading("Sincronizando dados...");
  try {
    const result = await fullSync();
    if (result.success) {
      toast.success("Sincronização concluída!", { id: toastId });
    } else {
      toast.error(result.errors[0] ?? "Erro ao sincronizar dados.", {
        id: toastId,
      });
    }
  } catch (error) {
    console.error("[Auth] Erro na sync após login:", error);
    toast.error("Erro ao sincronizar dados.", { id: toastId });
  }
}
