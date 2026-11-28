"use client";

import { signInWithCustomToken } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { getFirebaseAuth } from "@/lib/firebase/client";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function finishDiscordLogin() {
      const auth = getFirebaseAuth();
      if (!auth) {
        toast.error(
          "Firebase não configurado. Verifique o arquivo .env.local.",
        );
        router.replace("/construtor-aventureiro");
        return;
      }

      try {
        const tokenResponse = await fetch("/api/auth/discord/token", {
          cache: "no-store",
        });
        const payload = (await tokenResponse.json()) as {
          customToken?: string;
          error?: string;
        };

        if (!tokenResponse.ok || !payload.customToken) {
          throw new Error(
            payload.error || "Não foi possível concluir o login com Discord.",
          );
        }

        const credential = await signInWithCustomToken(
          auth,
          payload.customToken,
        );
        const idToken = await credential.user.getIdToken();

        await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });

        if (!cancelled) {
          toast.success("Login com Discord realizado com sucesso!");
          router.replace("/construtor-aventureiro");
        }
      } catch (error) {
        console.error("[Auth Callback] Erro ao concluir login Discord:", error);
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Erro ao concluir login com Discord.",
          );
          router.replace("/construtor-aventureiro");
        }
      }
    }

    void finishDiscordLogin();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">Concluindo autenticação...</p>
    </div>
  );
}
