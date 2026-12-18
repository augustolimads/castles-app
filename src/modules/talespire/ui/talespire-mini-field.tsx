"use client";

import {
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  buildManualTaleSpireMini,
  captureSelectedTaleSpireMini,
  invokeTaleSpireMini,
  type SheetSyncSnapshot,
  type TaleSpireMiniData,
  useTaleSpireRuntimeStore,
} from "@/modules/talespire";

interface TaleSpireMiniFieldProps {
  value: TaleSpireMiniData | undefined;
  onChange: (next: TaleSpireMiniData | undefined) => void;
  /** Snapshot atual de Nome e PV para sincronizar ao capturar/invocar */
  snapshot: SheetSyncSnapshot;
  /** Valor padrão de isUnique para novas capturas/links (false para monstros, true para personagens) */
  defaultIsUnique?: boolean;
  /** Callback disparado após uma invocação bem-sucedida */
  onInvoked?: () => void;
}

/**
 * Editor controlado e reutilizável de miniatura do TaleSpire (usado no Compêndio de Monstros e em Fichas).
 */
export function TaleSpireMiniField({
  value,
  onChange,
  snapshot,
  defaultIsUnique = false,
  onInvoked,
}: TaleSpireMiniFieldProps) {
  const hasCreaturesApi = useTaleSpireRuntimeStore(
    (state) => state.hasCreaturesApi,
  );

  const [manualUrl, setManualUrl] = useState(value?.blueprintUrl ?? "");
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    setManualUrl(value?.blueprintUrl ?? "");
  }, [value?.blueprintUrl]);

  const handleCaptureSelected = async () => {
    setIsBusy(true);
    try {
      const result = await captureSelectedTaleSpireMini(snapshot);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      const nextMini: TaleSpireMiniData = {
        ...result.mini,
        isUnique: defaultIsUnique,
      };
      onChange(nextMini);

      const extraNote =
        result.selectedCount > 1
          ? ` (${result.selectedCount} selecionadas — usada a primeira)`
          : "";
      toast.success(
        `Miniatura "${nextMini.originalName || "TaleSpire"}" vinculada!${extraNote}`,
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveManualUrl = () => {
    const built = buildManualTaleSpireMini(manualUrl, {
      isUnique: value?.isUnique ?? defaultIsUnique,
      originalName: value?.originalName,
    });
    if (!built.ok) {
      toast.error(built.error);
      return;
    }

    const preserveInfo =
      value?.blueprintUrl === built.mini.blueprintUrl
        ? value.creatureInfo
        : undefined;

    onChange({
      ...built.mini,
      creatureInfo: preserveInfo,
    });
    toast.success("Blueprint do TaleSpire vinculada!");
  };

  const handleToggleUnique = (checked: boolean) => {
    if (!value) return;
    onChange({
      ...value,
      isUnique: checked,
    });
  };

  const handleInvoke = async () => {
    if (!value) return;
    setIsBusy(true);
    try {
      const result = await invokeTaleSpireMini(value, snapshot);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (
        result.syncedWithSheet &&
        result.blueprintUrl !== value.blueprintUrl
      ) {
        onChange({
          ...value,
          blueprintUrl: result.blueprintUrl,
        });
      }

      if (result.syncError) {
        toast.warning(
          "Miniatura enviada, mas não foi possível atualizar Nome/PV",
          { description: result.syncError },
        );
      } else {
        toast.success("Miniatura enviada ao TaleSpire!", {
          description: result.syncedWithSheet
            ? `${snapshot.name || "Criatura"} · PV ${snapshot.hp.current}/${snapshot.hp.max}`
            : "Clique no tabuleiro do TaleSpire para posicionar.",
        });
      }
      onInvoked?.();
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyBlueprint = async () => {
    if (!value?.blueprintUrl) return;
    try {
      await navigator.clipboard.writeText(value.blueprintUrl);
      toast.success("URL da blueprint copiada!");
    } catch {
      toast.error("Não foi possível copiar a blueprint.");
    }
  };

  const handleRemove = () => {
    onChange(undefined);
    setManualUrl("");
    toast.success("Miniatura desvinculada.");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/35 p-2.5 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          {value ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              <span className="font-medium truncate">
                {value.originalName || "Miniatura vinculada"}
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
          {value?.creatureInfo && (
            <Badge variant="secondary" className="text-[10px]">
              Nome/PV dinâmicos
            </Badge>
          )}
          <Badge variant="outline" className="text-[10px]">
            {hasCreaturesApi ? "TS API ativa" : "Deeplink"}
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={value ? "outline" : "default"}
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

        {value && (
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

      {value && (
        <div className="flex items-start gap-2.5 rounded-md border bg-muted/25 p-2.5">
          <Checkbox
            id="talespire-mini-field-unique"
            checked={value.isUnique}
            onCheckedChange={(checked) => handleToggleUnique(checked === true)}
            className="mt-0.5"
          />
          <div className="space-y-0.5">
            <Label
              htmlFor="talespire-mini-field-unique"
              className="text-xs font-medium cursor-pointer"
            >
              Criatura única
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Desmarcado por padrão em monstros para permitir invocar vários
              clones no tabuleiro.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label
          htmlFor="talespire-mini-field-url"
          className="text-xs text-muted-foreground flex items-center gap-1"
        >
          <Link2 className="h-3 w-3" />
          URL da Blueprint (talespire://)
        </Label>
        <div className="flex items-center gap-1.5">
          <Input
            id="talespire-mini-field-url"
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
            Aplicar
          </Button>
          {value?.blueprintUrl && (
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

      {value && (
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
