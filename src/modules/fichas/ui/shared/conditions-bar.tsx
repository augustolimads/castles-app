"use client";

import { AlertTriangle, Info, Plus, Shield, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { handleInputChange } from "../../appChanges";
import { saveCharacter, useCharacterStore } from "../../stores/character";

interface ConditionPreset {
  name: string;
  savingThrow?: string;
  effect: string;
}

const CONDITION_PRESETS: readonly ConditionPreset[] = [
  {
    name: "Envenenado",
    savingThrow: "Constituição",
    effect:
      "Sofre os efeitos do veneno ativo (dano contínuo, penalidades, fraqueza ou incapacitação conforme o tipo de veneno). Normalmente resistido por JP de Constituição.",
  },
  {
    name: "Paralisado",
    savingThrow: "Força",
    effect:
      "Incapaz de se mover, falar ou agir. Perde o bônus de Destreza na CA e é considerado indefeso (atacantes recebem até +10 para acertar se caído e indefeso).",
  },
  {
    name: "Atordoado",
    savingThrow: "Constituição",
    effect:
      "Não pode se mover nem tentar se defender; perde o bônus de Destreza na CA; derruba qualquer item que esteja segurando nas mãos; atacantes recebem +2 para acertar (LJ p. 242 e 246).",
  },
  {
    name: "Cego",
    savingThrow: "Sabedoria",
    effect:
      "Incapaz de enxergar. Atacantes contra um alvo cego recebem +5 para acertar; ao atacar enquanto cego, o personagem sofre penalidade de -10 para acertar (LJ p. 246).",
  },
  {
    name: "Surdo",
    effect:
      "Incapaz de ouvir sons, alertas ou comandos verbais; falha automaticamente em testes baseados em audição (Ouvir).",
  },
  {
    name: "Amedrontado",
    savingThrow: "Carisma",
    effect:
      "Dominado pelo medo: tende a fugir da fonte do pavor ou sofrer penalidades severas em combate e testes conforme o efeito ou decisão do GC.",
  },
  {
    name: "Caído",
    effect:
      "Derrubado no chão. Atacantes recebem +5 para acertar (+10 se caído e indefeso). Levantar-se custa meio movimento (atacar após levantar impõe -2 para acertar; com um inimigo de pé sobre você, levantar consome toda a rodada — LJ p. 246 e 249).",
  },
  {
    name: "Agarrado",
    savingThrow: "Força / Destreza",
    effect:
      "Preso por um oponente em luta livre ou constrição. Perde o bônus de Destreza na CA, não pode conjurar feitiços nem agir livremente, exceto tentar se libertar (LJ p. 245 e 247).",
  },
  {
    name: "Imobilizado",
    savingThrow: "Força",
    effect:
      "Sem deslocamento e restrito fisicamente. Perde o bônus de Destreza na CA e só pode tentar quebrar a imobilização ou ações permitidas pelo GC (LJ p. 245 e 247).",
  },
  {
    name: "Confuso",
    savingThrow: "Sabedoria",
    effect:
      "Mente perturbada: age de forma errática, hesitante ou imprevisível a cada rodada conforme o feitiço ou efeito ativo.",
  },
  {
    name: "Inconsciente",
    effect:
      "Desacordado e completamente indefeso. Perde o bônus de Destreza na CA e atacantes recebem +10 para acertar (defensor caído e indefeso — LJ p. 246).",
  },
  {
    name: "Exausto",
    savingThrow: "Constituição",
    effect:
      "Fadiga física intensa (marcha forçada, privação ou dormir de armadura pesada). Impõe penalidades em ataques, dano e testes físicos (-1 a -3 ou conforme o GC).",
  },
  {
    name: "Doente",
    savingThrow: "Constituição",
    effect:
      "Acometido por enfermidade ou praga. Pode sofrer redução de atributos, perda de PV ou penalidades em testes até receber cura mágica ou repouso prolongado.",
  },
  {
    name: "Enfeitiçado",
    savingThrow: "Carisma",
    effect:
      "Sob encantamento ou controle mental. Trata o conjurador como aliado de confiança ou obedece a sugestões conforme a descrição do feitiço.",
  },
  {
    name: "Petrificado",
    savingThrow: "Sabedoria",
    effect:
      "Transformado em pedra sólida (junto com o equipamento carregado). Incapaz de agir, sentir ou se mover até que o efeito seja revertido.",
  },
  {
    name: "Invisível",
    effect:
      "Invisível a olho nu. Atacantes contra um defensor invisível sofrem penalidade de -10 para acertar (LJ p. 246).",
  },
] as const;

function findConditionPreset(name: string): ConditionPreset | undefined {
  const key = name.trim().toLowerCase();
  return CONDITION_PRESETS.find((p) => p.name.toLowerCase() === key);
}

export function parseConditionsList(raw?: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function serializeConditionsList(list: string[]): string {
  return list
    .map((c) => c.trim())
    .filter(Boolean)
    .join(", ");
}

export function ConditionsBar() {
  const tracking = useCharacterStore((state) => state.tracking);
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const [modalOpen, setModalOpen] = useState(false);
  const [inspectedCondition, setInspectedCondition] = useState<string | null>(
    null,
  );
  const [customInput, setCustomInput] = useState("");

  const activeConditions = useMemo(
    () => parseConditionsList(tracking?.conditions),
    [tracking?.conditions],
  );

  const activeLowerSet = useMemo(
    () => new Set(activeConditions.map((c) => c.toLowerCase())),
    [activeConditions],
  );

  const inspectedPreset = useMemo(
    () => (inspectedCondition ? findConditionPreset(inspectedCondition) : null),
    [inspectedCondition],
  );

  const commitConditions = (nextList: string[]) => {
    handleInputChange();
    const currentTracking = useCharacterStore.getState().tracking;
    updateCharacter({
      tracking: {
        ...currentTracking,
        conditions: serializeConditionsList(nextList),
      },
    });
    saveCharacter();
  };

  const toggleCondition = (name: string) => {
    const key = name.trim().toLowerCase();
    if (!key) return;
    if (activeLowerSet.has(key)) {
      commitConditions(
        activeConditions.filter((item) => item.toLowerCase() !== key),
      );
      if (inspectedCondition?.toLowerCase() === key) {
        setInspectedCondition(null);
      }
    } else {
      commitConditions([...activeConditions, name.trim()]);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (!activeLowerSet.has(trimmed.toLowerCase())) {
      commitConditions([...activeConditions, trimmed]);
    }
    setCustomInput("");
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border/70 bg-muted/25 px-2 py-1 min-h-8">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          title="Adicionar ou editar condições do personagem"
          className={cn(
            "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer shrink-0",
            activeConditions.length > 0
              ? "border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25"
              : "border-border bg-background/80 text-muted-foreground hover:text-foreground hover:border-primary/50",
          )}
        >
          {activeConditions.length > 0 ? (
            <AlertTriangle className="h-3 w-3 shrink-0" />
          ) : (
            <Plus className="h-3 w-3 shrink-0" />
          )}
          <span>Condições</span>
        </button>

        {activeConditions.length === 0 ? (
          <span className="text-[11px] text-muted-foreground/80">
            Nenhuma condição ativa
          </span>
        ) : (
          activeConditions.map((condition) => (
            <Badge
              key={condition}
              variant="outline"
              className="gap-0.5 py-0 h-5 px-1.5 text-[11px] font-medium border-destructive/40 bg-destructive/10 text-destructive dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-200"
            >
              <button
                type="button"
                onClick={() => setInspectedCondition(condition)}
                title={`Ver efeito da condição "${condition}"`}
                className="hover:underline cursor-pointer pr-0.5"
              >
                {condition}
              </button>
              <button
                type="button"
                onClick={() => toggleCondition(condition)}
                title={`Remover condição "${condition}"`}
                aria-label={`Remover condição ${condition}`}
                className="rounded-full hover:bg-black/10 dark:hover:bg-white/15 p-0.5 cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </Badge>
          ))
        )}
      </div>

      {/* Modal pequeno de efeito da condição selecionada */}
      <Dialog
        open={Boolean(inspectedCondition)}
        onOpenChange={(open) => {
          if (!open) setInspectedCondition(null);
        }}
      >
        {inspectedCondition && (
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 pr-6">
                <Info className="h-4 w-4 text-amber-500 shrink-0" />
                <span>{inspectedCondition}</span>
              </DialogTitle>
              <DialogDescription>
                {inspectedPreset
                  ? "Efeito da condição em Castles & Crusades."
                  : "Condição personalizada registrada na ficha."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              {inspectedPreset?.savingThrow && (
                <div className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 py-1 text-xs">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  <span className="text-muted-foreground">JP típica:</span>
                  <strong className="text-foreground">
                    {inspectedPreset.savingThrow}
                  </strong>
                </div>
              )}

              <p className="text-sm leading-relaxed text-foreground/95 rounded-lg border bg-muted/20 p-3">
                {inspectedPreset
                  ? inspectedPreset.effect
                  : "Condição personalizada sem descrição padrão. Aplique os modificadores acordados com o Guardião do Castelo."}
              </p>
            </div>

            <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => toggleCondition(inspectedCondition)}
                className="text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setInspectedCondition(null)}
                className="cursor-pointer"
              >
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Modal de gerenciamento de condições */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Condições & Ferimentos
            </DialogTitle>
            <DialogDescription>
              Toque nas condições para ativar ou desativar, ou adicione uma
              condição personalizada.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustom();
                  }
                }}
                placeholder="Condição personalizada (ex.: Maldição -2, Fúria)..."
                className="h-9 text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={handleAddCustom}
                disabled={!customInput.trim()}
                className="shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Adicionar
              </Button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Condições comuns
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CONDITION_PRESETS.map((preset) => {
                  const isActive = activeLowerSet.has(
                    preset.name.toLowerCase(),
                  );
                  return (
                    <div
                      key={preset.name}
                      className={cn(
                        "inline-flex items-center rounded-full border text-xs font-medium transition-colors overflow-hidden",
                        isActive
                          ? "border-destructive/60 bg-destructive/15 text-destructive dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-200"
                          : "border-border bg-card text-foreground",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCondition(preset.name)}
                        className="pl-2.5 pr-1.5 py-1 hover:bg-accent/50 transition-colors cursor-pointer"
                      >
                        {isActive ? "✓ " : "+ "}
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedCondition(preset.name)}
                        title={`Ver efeito de ${preset.name}`}
                        aria-label={`Ver efeito de ${preset.name}`}
                        className="pr-2 pl-1 py-1 opacity-70 hover:opacity-100 hover:bg-accent/50 transition-opacity cursor-pointer"
                      >
                        <Info className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {activeConditions.length > 0 && (
              <div className="rounded-lg border bg-muted/20 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    Ativas ({activeConditions.length})
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => commitConditions([])}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Limpar todas
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeConditions.map((condition) => (
                    <Badge
                      key={condition}
                      variant="secondary"
                      className="gap-1 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectedCondition(condition)}
                        className="hover:underline cursor-pointer"
                      >
                        {condition}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCondition(condition)}
                        className="hover:text-destructive cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={() => setModalOpen(false)}
              className="cursor-pointer"
            >
              Concluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
