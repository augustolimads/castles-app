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

export function AuthLoginDialog({ open, onOpenChange }: AuthLoginDialogProps) {
  const [loading, setLoading] = useState(false);
  const { signInWithGoogle } = useAuth();
  const cloudSyncEnabled = isCloudSyncEnabled();

  const handleGoogleLogin = async () => {
    setLoading(true);
    const result = await signInWithGoogle();
    setLoading(false);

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

  const handleOpenChange = (newOpen: boolean) => {
    if (loading) return;
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Entrar no Castles App</DialogTitle>
          <DialogDescription>
            Entre com sua conta Google para acessar seu compêndio e recursos na
            nuvem.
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
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GoogleIcon className="h-4 w-4" />
            )}
            Continuar com Google
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
