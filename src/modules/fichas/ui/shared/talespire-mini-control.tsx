"use client";

import {
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Settings2,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfig } from "@/hooks/use-config";
import {
  buildManualTaleSpireMini,
  captureSelectedTaleSpireMini,
  invokeTaleSpireMini,
  useTaleSpireRuntimeStore,
} from "@/modules/talespire";
import { saveCharacter, useCharacterStore } from "../../stores/character";

interface TaleSpireMiniControlProps {
  variant: "portrait" | "inline";
}

function TaleSpireMiniEditorBody({
  onActionComplete,
}: {
  onActionComplete?: () => void;
}) {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const hasCreaturesApi = useTaleSpireRuntimeStore(
    (state) => state.hasCreaturesApi,
  );

  const mini = character.taleSpireMini;
  const [manualUrl, setManualUrl] = useState(mini?.blueprintUrl ?? "");
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    setManualUrl(mini?.blueprintUrl ?? "");
  }, [mini?.blueprintUrl]);

  const handleCaptureSelected = async () => {
    setIsBusy(true);
    try {
      const current = useCharacterStore.getState();
      const result = await captureSelectedTaleSpireMini({
        name: current.name,
        hp: current.hp,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      const capturedInfo = result.mini.creatureInfo;

      // Só preenche Nome/PV se a ficha ainda estiver com valores padrão/vazios
      const shouldFillName =
        !current.name.trim() && Boolean(capturedInfo?.name?.trim());
      const capturedMaxHp = Number(capturedInfo?.hp?.max) || 0;
      const capturedCurHp = Number(capturedInfo?.hp?.value) || 0;
      const shouldFillHp =
        current.hp.max <= 1 &&
        current.hp.current <= 1 &&
        (capturedMaxHp > 1 || capturedCurHp > 1);

      updateCharacter({
        taleSpireMini: result.mini,
        ...(shouldFillName && capturedInfo?.name
          ? { name: capturedInfo.name.trim() }
          : {}),
        ...(shouldFillHp
          ? {
              hp: {
                ...current.hp,
                current: capturedCurHp > 0 ? capturedCurHp : capturedMaxHp,
                max: capturedMaxHp > 0 ? capturedMaxHp : capturedCurHp,
              },
            }
          : {}),
      });
      saveCharacter();

      const extraNote =
        result.selectedCount > 1
          ? ` (${result.selectedCount} selecionadas — usada a primeira)`
          : "";
      toast.success(
        `Miniatura "${result.mini.originalName || "TaleSpire"}" salva na ficha!${extraNote}`,
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveManualUrl = () => {
    const built = buildManualTaleSpireMini(manualUrl, {
      isUnique: mini?.isUnique ?? true,
      originalName: mini?.originalName,
    });
    if (!built.ok) {
      toast.error(built.error);
      return;
    }

    // Se a URL for a mesma já vinculada com creatureInfo, preserva creatureInfo
    const preserveInfo =
      mini?.blueprintUrl === built.mini.blueprintUrl
        ? mini.creatureInfo
        : undefined;

    updateCharacter({
      taleSpireMini: {
        ...built.mini,
        creatureInfo: preserveInfo,
      },
    });
    saveCharacter();
    toast.success("Blueprint do TaleSpire salva na ficha!");
  };

  const handleToggleUnique = (checked: boolean) => {
    if (!mini) return;
    updateCharacter({
      taleSpireMini: {
        ...mini,
        isUnique: checked,
      },
    });
    saveCharacter();
  };

  const handleInvoke = async () => {
    if (!mini) return;
    setIsBusy(true);
    try {
      const current = useCharacterStore.getState();
      const result = await invokeTaleSpireMini(mini, {
        name: current.name,
        hp: current.hp,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (result.syncedWithSheet && result.blueprintUrl !== mini.blueprintUrl) {
        updateCharacter({
          taleSpireMini: {
            ...mini,
            blueprintUrl: result.blueprintUrl,
          },
        });
        saveCharacter();
      }

      if (result.syncError) {
        toast.warning(
          "Miniatura enviada, mas não foi possível atualizar Nome/PV",
          {
            description: result.syncError,
          },
        );
      } else {
        toast.success("Miniatura enviada ao TaleSpire!", {
          description: result.syncedWithSheet
            ? `Sincronizada com ${current.name || "ficha"} (PV ${current.hp.current}/${current.hp.max})`
            : "Clique no tabuleiro do TaleSpire para posicionar.",
        });
      }
      onActionComplete?.();
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyBlueprint = async () => {
    if (!mini?.blueprintUrl) return;
    try {
      await navigator.clipboard.writeText(mini.blueprintUrl);
      toast.success("URL da blueprint copiada!");
    } catch {
      toast.error("Não foi possível copiar a blueprint.");
    }
  };

  const handleRemove = () => {
    updateCharacter({ taleSpireMini: undefined });
    saveCharacter();
    setManualUrl("");
    toast.success("Miniatura desvinculada da ficha.");
  };

  return (
    <div className="space-y-3.5">
      {/* Status da miniatura */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/35 p-2.5 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          {mini ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              <span className="font-medium truncate">
                {mini.originalName || "Miniatura vinculada"}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">
                Nenhuma miniatura vinculada
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {mini?.creatureInfo && (
            <Badge variant="secondary" className="text-[10px]">
              Nome/PV dinâmicos
            </Badge>
          )}
          <Badge variant="outline" className="text-[10px]">
            {hasCreaturesApi ? "TS API ativa" : "Deeplink"}
          </Badge>
        </div>
      </div>

      {/* Captura via API do Symbiote */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={mini ? "outline" : "default"}
          size="sm"
          disabled={isBusy || !hasCreaturesApi}
          onClick={() => void handleCaptureSelected()}
          className="flex-1 gap-1.5 cursor-pointer"
          title={
            hasCreaturesApi
              ? "Captura a miniatura selecionada atualmente no TaleSpire"
              : "Abra o app como Symbiote dentro do TaleSpire para capturar miniaturas selecionadas"
          }
        >
          <Download className="h-3.5 w-3.5" />
          <span>Copiar mini selecionada</span>
        </Button>

        {mini && (
          <Button
            type="button"
            size="sm"
            disabled={isBusy}
            onClick={() => void handleInvoke()}
            className="flex-1 gap-1.5 cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Invocar no TaleSpire</span>
          </Button>
        )}
      </div>

      {!hasCreaturesApi && (
        <p className="text-[11px] text-muted-foreground">
          Para capturar diretamente uma figura selecionada no tabuleiro, abra o
          app como Symbiote dentro do TaleSpire. Fora do jogo você pode colar ou
          invocar uma URL <code className="font-mono">talespire://</code>{" "}
          abaixo.
        </p>
      )}

      {/* Opção Criatura única */}
      {mini && (
        <div className="flex items-start gap-2.5 rounded-md border bg-muted/25 p-2.5">
          <Checkbox
            id="talespire-mini-unique"
            checked={mini.isUnique}
            onCheckedChange={(checked) => handleToggleUnique(checked === true)}
            className="mt-0.5"
          />
          <div className="space-y-0.5">
            <Label
              htmlFor="talespire-mini-unique"
              className="text-xs font-medium cursor-pointer"
            >
              Criatura única
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Desmarque para poder invocar múltiplos clones da mesma miniatura
              (útil para monstros e capangas).
            </p>
          </div>
        </div>
      )}

      {/* URL manual da blueprint talespire:// */}
      <div className="space-y-1.5">
        <Label
          htmlFor="talespire-blueprint-url"
          className="text-xs text-muted-foreground flex items-center gap-1"
        >
          <Link2 className="h-3 w-3" />
          URL da Blueprint (talespire://)
        </Label>
        <div className="flex items-center gap-1.5">
          <Input
            id="talespire-blueprint-url"
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="talespire://..."
            className="h-8 font-mono text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSaveManualUrl}
            className="h-8 px-2.5 text-xs cursor-pointer shrink-0"
          >
            Salvar
          </Button>
          {mini?.blueprintUrl && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void handleCopyBlueprint()}
              className="h-8 w-8 cursor-pointer shrink-0"
              title="Copiar URL da blueprint"
              aria-label="Copiar URL da blueprint"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Desvincular */}
      {mini && (
        <div className="flex justify-end pt-1 border-t">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRemove}
            className="h-7 gap-1 text-xs text-destructive hover:text-destructive cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Desvincular miniatura
          </Button>
        </div>
      )}
    </div>
  );
}

export function TaleSpireMiniControl({ variant }: TaleSpireMiniControlProps) {
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const hasCreaturesApi = useTaleSpireRuntimeStore(
    (state) => state.hasCreaturesApi,
  );

  const [mounted, setMounted] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isInvoking, setIsInvoking] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !enableTaleSpireSymbiote) {
    return null;
  }

  const mini = character.taleSpireMini;

  if (variant === "inline") {
    return (
      <div className="space-y-2 border-t pt-3">
        <div className="flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-primary" />
          <span>Miniatura TaleSpire</span>
        </div>
        <TaleSpireMiniEditorBody />
      </div>
    );
  }

  const handleQuickInvoke = async () => {
    if (!mini) return;
    setIsInvoking(true);
    try {
      const current = useCharacterStore.getState();
      const result = await invokeTaleSpireMini(mini, {
        name: current.name,
        hp: current.hp,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (result.syncedWithSheet && result.blueprintUrl !== mini.blueprintUrl) {
        updateCharacter({
          taleSpireMini: {
            ...mini,
            blueprintUrl: result.blueprintUrl,
          },
        });
        saveCharacter();
      }

      if (result.syncError) {
        toast.warning(
          "Miniatura enviada, mas não foi possível atualizar Nome/PV",
          {
            description: result.syncError,
          },
        );
      } else {
        toast.success("Miniatura enviada ao TaleSpire!", {
          description: result.syncedWithSheet
            ? `${current.name || "Personagem"} · PV ${current.hp.current}/${current.hp.max}`
            : "Clique no tabuleiro para posicionar.",
        });
      }
    } finally {
      setIsInvoking(false);
    }
  };

  const handleQuickCaptureOrOpen = async () => {
    if (!hasCreaturesApi) {
      setIsDialogOpen(true);
      return;
    }

    setIsInvoking(true);
    try {
      const current = useCharacterStore.getState();
      const result = await captureSelectedTaleSpireMini({
        name: current.name,
        hp: current.hp,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      const capturedInfo = result.mini.creatureInfo;
      const shouldFillName =
        !current.name.trim() && Boolean(capturedInfo?.name?.trim());
      const capturedMaxHp = Number(capturedInfo?.hp?.max) || 0;
      const capturedCurHp = Number(capturedInfo?.hp?.value) || 0;
      const shouldFillHp =
        current.hp.max <= 1 &&
        current.hp.current <= 1 &&
        (capturedMaxHp > 1 || capturedCurHp > 1);

      updateCharacter({
        taleSpireMini: result.mini,
        ...(shouldFillName && capturedInfo?.name
          ? { name: capturedInfo.name.trim() }
          : {}),
        ...(shouldFillHp
          ? {
              hp: {
                ...current.hp,
                current: capturedCurHp > 0 ? capturedCurHp : capturedMaxHp,
                max: capturedMaxHp > 0 ? capturedMaxHp : capturedCurHp,
              },
            }
          : {}),
      });
      saveCharacter();
      toast.success(
        `Miniatura "${result.mini.originalName || "TaleSpire"}" salva na ficha!`,
      );
    } finally {
      setIsInvoking(false);
    }
  };

  return (
    <>
      <div className="mt-2 rounded-xl border bg-card p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-muted-foreground">
          <span className="flex items-center gap-1 truncate">
            <Sparkles className="h-3 w-3 text-primary shrink-0" />
            <span className="truncate">
              {mini ? mini.originalName || "Mini TaleSpire" : "Mini TaleSpire"}
            </span>
          </span>
          {mini && (
            <Badge
              variant="outline"
              className="h-4 px-1 text-[9px] shrink-0"
              title={
                mini.isUnique
                  ? "Invocada como criatura única"
                  : "Pode ser invocada em múltiplos clones"
              }
            >
              {mini.isUnique ? "Única" : "Clone"}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1">
          {mini ? (
            <Button
              type="button"
              size="sm"
              disabled={isInvoking}
              onClick={() => void handleQuickInvoke()}
              className="h-7 flex-1 gap-1 px-2 text-xs cursor-pointer"
              title="Invocar miniatura no TaleSpire com Nome e PV da ficha"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Invocar</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isInvoking}
              onClick={() => void handleQuickCaptureOrOpen()}
              className="h-7 flex-1 gap-1 px-2 text-xs cursor-pointer"
              title={
                hasCreaturesApi
                  ? "Copiar miniatura selecionada no TaleSpire"
                  : "Vincular blueprint talespire:// à ficha"
              }
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {hasCreaturesApi ? "Copiar mini" : "Vincular mini"}
              </span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setIsDialogOpen(true)}
            className="h-7 w-7 shrink-0 cursor-pointer"
            title="Configurar miniatura TaleSpire"
            aria-label="Configurar miniatura TaleSpire"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Miniatura do TaleSpire
            </DialogTitle>
            <DialogDescription>
              Copie a figura selecionada no tabuleiro ou cole a URL da blueprint
              para invocar este personagem com Nome e PV sincronizados.
            </DialogDescription>
          </DialogHeader>
          <TaleSpireMiniEditorBody
            onActionComplete={() => setIsDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
