"use client";

import { Info, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isCloudSyncEnabled } from "@/lib/sync/feature-flags";
import { useAuth } from "@/modules/auth/use-auth";

interface AuthLoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.71-4.94H1.29v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.29A7.19 7.19 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.6H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.4l4-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.11C6.24 6.88 8.88 4.77 12 4.77z"
      />
    </svg>
  );
}

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export function AuthLoginDialog({ open, onOpenChange }: AuthLoginDialogProps) {
  const [loadingProvider, setLoadingProvider] = useState<
    "google" | "discord" | null
  >(null);
  const { signInWithGoogle, signInWithDiscord } = useAuth();
  const cloudSyncEnabled = isCloudSyncEnabled();

  const handleGoogleLogin = async () => {
    setLoadingProvider("google");
    const result = await signInWithGoogle();
    setLoadingProvider(null);

    if (result.success) {
      if (!result.redirected) {
        toast.success("Login com Google realizado com sucesso!");
        onOpenChange(false);
      }
    } else if (result.error && result.error !== "Login cancelado.") {
      toast.error("Erro ao entrar com Google", {
        description: result.error,
      });
    }
  };

  const handleDiscordLogin = () => {
    setLoadingProvider("discord");
    signInWithDiscord();
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (loadingProvider !== null) return;
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Entrar no Castles App</DialogTitle>
          <DialogDescription>
            Escolha sua conta Google ou Discord para acessar seu compêndio e
            recursos na nuvem.
          </DialogDescription>
        </DialogHeader>

        {!cloudSyncEnabled && (
          <div className="flex gap-2 rounded-md border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong className="text-foreground">Nesta versão (v1)</strong>,
              seus dados locais não são migrados automaticamente para a nuvem
              após o login. Dados locais e da nuvem ficam separados.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            className="w-full justify-center gap-2"
            onClick={handleGoogleLogin}
            disabled={loadingProvider !== null}
          >
            {loadingProvider === "google" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GoogleIcon className="h-4 w-4" />
            )}
            Continuar com Google
          </Button>

          <Button
            type="button"
            className="w-full justify-center gap-2 bg-[#5865F2] text-white hover:bg-[#4752C4]"
            onClick={handleDiscordLogin}
            disabled={loadingProvider !== null}
          >
            {loadingProvider === "discord" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <DiscordIcon className="h-4 w-4" />
            )}
            Continuar com Discord
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
