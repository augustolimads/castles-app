import { Dices } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { DiceRollerPanel } from "@/modules/rolagens/ui/dice-roller-panel";

export default function RolagensPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 pt-4 md:pt-6">
      <header className="page-header-bar flex items-start gap-3 px-4 py-3">
        <SidebarTrigger
          variant="outline"
          size="lg"
          className="mt-0.5 p-4 shrink-0"
        />
        <div className="space-y-1 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Dices className="h-6 w-6 text-primary shrink-0" />
            Rolagens
          </h1>
          <p className="text-sm text-muted-foreground">
            Monte fórmulas de dados com a calculadora ou digite diretamente
            (ex.: <code className="font-mono text-xs">d20+5</code>,{" "}
            <code className="font-mono text-xs">4d4+10</code>,{" "}
            <code className="font-mono text-xs">6#3d6</code>). O histórico fica
            salvo apenas na sessão atual.
          </p>
        </div>
      </header>

      <DiceRollerPanel variant="page" />
    </div>
  );
}
