"use client";

import { Dices, Maximize2, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DiceRollerPanel } from "./dice-roller-panel";

export function FloatingRollerButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Não exibe o botão flutuante quando já estiver na tela dedicada /rolagens
  if (pathname === "/rolagens") {
    return null;
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Calculadora de rolagens"
          className="fixed bottom-20 right-4 sm:right-5 z-50 w-[min(calc(100vw-2rem),380px)] max-h-[min(calc(100vh-6.5rem),640px)] flex flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl"
        >
          <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-2">
            <div className="flex items-center gap-2">
              <Dices className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">Rolagens</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="h-7 w-7 cursor-pointer"
                title="Abrir tela completa de Rolagens"
              >
                <Link
                  href="/rolagens"
                  onClick={() => setOpen(false)}
                  aria-label="Abrir tela completa de Rolagens"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                className="h-7 w-7 cursor-pointer"
                aria-label="Fechar rolagens"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="overflow-y-auto">
            <DiceRollerPanel variant="floating" />
          </div>
        </div>
      )}

      <Button
        type="button"
        size="icon"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          open ? "Fechar rolagens de dados" : "Abrir rolagens de dados"
        }
        title="Rolagens de dados"
        className="fixed bottom-5 right-4 sm:right-5 z-50 h-12 w-12 rounded-full shadow-lg hover:shadow-xl transition-transform active:scale-95 cursor-pointer"
      >
        {open ? <X className="h-5 w-5" /> : <Dices className="h-5 w-5" />}
      </Button>
    </>
  );
}
