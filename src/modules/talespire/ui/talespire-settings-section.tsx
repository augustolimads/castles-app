"use client";

import {
  CheckCircle2,
  Copy,
  Dices,
  Download,
  ExternalLink,
  Link2,
  Send,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConfig } from "@/hooks/use-config";
import {
  buildTaleSpireDeeplink,
  buildTaleSpireManifest,
  sendRollToTaleSpire,
  submitTaleSpireDeeplink,
  type TaleSpireDeeplinkKind,
  useTaleSpireRuntimeStore,
} from "@/modules/talespire";

const DEEPLINK_KIND_OPTIONS: Array<{
  value: TaleSpireDeeplinkKind;
  label: string;
  placeholder: string;
  helper: string;
}> = [
  {
    value: "dice",
    label: "Rolagem de dados (talespire://dice/...)",
    placeholder: "Ex: d20+8 ou 2d12+d4/3d6-2d4/d20",
    helper:
      "Use '/' para grupos separados e ':' para nomear (ex.: Ataque:1d20+5/Dano:1d8+3). Dados aceitos: d4, d6, d8, d10, d12, d20, d100.",
  },
  {
    value: "goto",
    label: "Ir para local/marcador (talespire://goto/...)",
    placeholder: "Ex: identificador ou coordenadas do destino",
    helper: "Move a câmera do TaleSpire para o destino/marcador informado.",
  },
  {
    value: "board",
    label: "Abrir tabuleiro (talespire://board/...)",
    placeholder: "Ex: id-do-board",
    helper: "Abre ou referencia um board específico da campanha.",
  },
  {
    value: "slab",
    label: "Slab / Construção (talespire://slab/...)",
    placeholder: "Ex: código ou identificador da slab",
    helper: "Envia um deeplink de slab diretamente ao TaleSpire.",
  },
  {
    value: "asset",
    label: "Asset / Miniatura (talespire://asset/...)",
    placeholder: "Ex: identificador do asset",
    helper: "Referencia um asset ou miniatura específica no TaleSpire.",
  },
  {
    value: "symbiote",
    label: "Relay de Symbiote (talespire://symbiote/...)",
    placeholder: "Ex: InteropID/payload",
    helper: "Envia dados para um Symbiote via TaleSpire URL Relay.",
  },
  {
    value: "custom",
    label: "URL personalizada (talespire://...)",
    placeholder: "Ex: talespire://dice/Sabedoria:1d20+2",
    helper: "Cole qualquer deeplink completo iniciado por talespire://.",
  },
];

const QUICK_DICE_EXAMPLES = [
  { label: "d20+5", formula: "1d20+5", rollLabel: "Teste" },
  { label: "Ataque + Dano", formula: "Ataque:1d20+4/Dano:1d8+2" },
  { label: "Múltiplos grupos", formula: "2d12+d4/3d6-2d4/d20" },
  { label: "6×3d6 (Atributos)", formula: "6#3d6", rollLabel: "Atributo" },
] as const;

export function TaleSpireSettingsSection() {
  const { enableTaleSpireSymbiote, setEnableTaleSpireSymbiote } = useConfig();
  const isInsideTaleSpire = useTaleSpireRuntimeStore(
    (state) => state.isInsideTaleSpire,
  );
  const hasDiceApi = useTaleSpireRuntimeStore((state) => state.hasDiceApi);
  const hasUrlsApi = useTaleSpireRuntimeStore((state) => state.hasUrlsApi);

  const [entryPointUrl, setEntryPointUrl] = useState("http://localhost:3000");
  const [deeplinkKind, setDeeplinkKind] =
    useState<TaleSpireDeeplinkKind>("dice");
  const [deeplinkLabel, setDeeplinkLabel] = useState("");
  const [deeplinkPayload, setDeeplinkPayload] = useState("1d20+5");

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setEntryPointUrl(window.location.origin);
    }
  }, []);

  const manifestJson = useMemo(() => {
    return JSON.stringify(buildTaleSpireManifest(entryPointUrl), null, 2);
  }, [entryPointUrl]);

  const activeKindOption = useMemo(
    () =>
      DEEPLINK_KIND_OPTIONS.find((opt) => opt.value === deeplinkKind) ??
      DEEPLINK_KIND_OPTIONS[0],
    [deeplinkKind],
  );

  const deeplinkPreview = useMemo(() => {
    if (!deeplinkPayload.trim()) return null;
    return buildTaleSpireDeeplink(
      deeplinkKind,
      deeplinkPayload,
      deeplinkKind === "dice" ? deeplinkLabel : undefined,
    );
  }, [deeplinkKind, deeplinkPayload, deeplinkLabel]);

  const handleDownloadManifest = () => {
    try {
      const blob = new Blob([manifestJson], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "manifest.json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("manifest.json do Symbiote baixado!");
    } catch (error) {
      console.error("Erro ao baixar manifest.json:", error);
      toast.error("Não foi possível baixar o manifest.json.");
    }
  };

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestJson);
      toast.success("manifest.json copiado para a área de transferência!");
    } catch {
      toast.error("Não foi possível copiar o manifest.json.");
    }
  };

  const handleTriggerDeeplink = async () => {
    const built = buildTaleSpireDeeplink(
      deeplinkKind,
      deeplinkPayload,
      deeplinkKind === "dice" ? deeplinkLabel : undefined,
    );
    if (!built.ok) {
      toast.error(built.error);
      return;
    }

    const res =
      deeplinkKind === "dice" && hasDiceApi
        ? await sendRollToTaleSpire({
            formula: deeplinkPayload,
            label: deeplinkLabel || undefined,
          })
        : await submitTaleSpireDeeplink(built.url);

    if (!res.dispatched) {
      toast.error(res.error ?? "Erro ao disparar deeplink no TaleSpire.");
      return;
    }

    toast.success("Comando enviado ao TaleSpire!", {
      description: res.deeplink ?? built.url,
    });
  };

  const handleCopyDeeplink = async () => {
    if (!deeplinkPreview || !deeplinkPreview.ok) {
      toast.error(
        deeplinkPreview && !deeplinkPreview.ok
          ? deeplinkPreview.error
          : "Informe um valor válido antes de copiar.",
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(deeplinkPreview.url);
      toast.success("Deeplink copiado!");
    } catch {
      toast.error("Não foi possível copiar o deeplink.");
    }
  };

  const handleQuickRollTest = async (formula: string, rollLabel?: string) => {
    const res = await sendRollToTaleSpire({
      formula,
      label: rollLabel,
    });
    if (!res.dispatched) {
      toast.error(res.error ?? "Não foi possível enviar a rolagem.");
      return;
    }
    toast.success("Rolagem disparada no TaleSpire!", {
      description: res.deeplink,
    });
  };

  return (
    <div className="flex flex-col gap-5 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="scroll-m-20 text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            TaleSpire Symbiote
          </h2>
          <p className="text-sm text-muted-foreground">
            Use este app diretamente dentro do TaleSpire como Symbiote ou
            dispare rolagens e deeplinks{" "}
            <code className="font-mono text-xs">talespire://</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={enableTaleSpireSymbiote ? "default" : "secondary"}>
            {enableTaleSpireSymbiote ? "Modo Symbiote Ativo" : "Desativado"}
          </Badge>
          {isInsideTaleSpire ? (
            <Badge
              variant="outline"
              className="gap-1 border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Conectado ao TaleSpire ({hasDiceApi ? "TS API" : "WebView"})
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              Navegador externo (protocolo talespire://)
            </Badge>
          )}
        </div>
      </div>

      {/* Toggle principal */}
      <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3.5">
        <Checkbox
          id="enableTaleSpireSymbiote"
          checked={enableTaleSpireSymbiote}
          onCheckedChange={(checked) =>
            setEnableTaleSpireSymbiote(checked === true)
          }
          className="mt-1"
        />
        <div className="flex flex-col gap-1">
          <Label
            htmlFor="enableTaleSpireSymbiote"
            className="cursor-pointer font-medium"
          >
            Ativar modo Symbiote do TaleSpire
          </Label>
          <p className="text-sm text-muted-foreground">
            Quando ativado, <strong>todas as rolagens</strong> da calculadora,
            fichas, tabelas e gerador disparam diretamente dentro do TaleSpire
            (via API nativa{" "}
            <code className="font-mono text-xs">TS.dice.putDiceInTray</code>{" "}
            dentro do Symbiote ou via deeplink{" "}
            <code className="font-mono text-xs">talespire://dice/...</code>).
          </p>
        </div>
      </div>

      {/* Instalação do Symbiote (manifest.json) */}
      <div className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">
            Instalar no TaleSpire (manifest.json)
          </h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <a
              href="https://symbiote-docs.talespire.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              Docs Symbiotes
              <ExternalLink className="h-3 w-3" />
            </a>
            <span className="text-muted-foreground">•</span>
            <a
              href="https://talespire.com/url-scheme"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              URL Scheme
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          Para abrir este projeto no painel de Symbiotes do TaleSpire, crie uma
          pasta (ex.: <code className="font-mono text-xs">castles-app</code>)
          dentro da pasta de Symbiotes do TaleSpire e coloque o arquivo{" "}
          <code className="font-mono text-xs">manifest.json</code> abaixo nela.
        </p>

        <div className="space-y-1.5">
          <Label htmlFor="talespire-entrypoint">
            URL do aplicativo (entryPoint)
          </Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="talespire-entrypoint"
              value={entryPointUrl}
              onChange={(e) => setEntryPointUrl(e.target.value)}
              placeholder="https://seu-app.com ou http://localhost:3000"
              className="flex-1 min-w-60 font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadManifest}
              className="cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Baixar manifest.json
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleCopyManifest()}
              className="cursor-pointer"
            >
              <Copy className="h-4 w-4" />
              Copiar JSON
            </Button>
          </div>
        </div>

        <details className="rounded-lg border bg-muted/30 p-3 text-xs">
          <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
            Visualizar conteúdo do manifest.json gerado
          </summary>
          <pre className="mt-2 overflow-x-auto rounded bg-background p-3 font-mono text-[11px] leading-relaxed">
            {manifestJson}
          </pre>
        </details>
      </div>

      {/* Interação via Deeplinks */}
      <div className="space-y-3 border-t pt-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold flex items-center gap-1.5">
            <Link2 className="h-4 w-4 text-primary" />
            Interagir via Deeplinks do TaleSpire
          </h3>
          <p className="text-sm text-muted-foreground">
            Monte e dispare comandos{" "}
            <code className="font-mono text-xs">talespire://</code> diretamente
            para o jogo
            {hasUrlsApi
              ? " usando TS.urls.submit."
              : " pelo manipulador de protocolo do sistema."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="talespire-deeplink-kind">Tipo de deeplink</Label>
            <Select
              value={deeplinkKind}
              onValueChange={(value) =>
                setDeeplinkKind(value as TaleSpireDeeplinkKind)
              }
            >
              <SelectTrigger id="talespire-deeplink-kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DEEPLINK_KIND_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {deeplinkKind === "dice" && (
            <div className="space-y-1.5">
              <Label htmlFor="talespire-deeplink-label">
                Nome da rolagem (opcional)
              </Label>
              <Input
                id="talespire-deeplink-label"
                value={deeplinkLabel}
                onChange={(e) => setDeeplinkLabel(e.target.value)}
                placeholder="Ex: Espada Longa, Sabedoria..."
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="talespire-deeplink-payload">
            {deeplinkKind === "dice" ? "Fórmula de dados" : "Destino / Payload"}
          </Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="talespire-deeplink-payload"
              value={deeplinkPayload}
              onChange={(e) => setDeeplinkPayload(e.target.value)}
              placeholder={activeKindOption.placeholder}
              className="flex-1 min-w-60 font-mono text-xs"
            />
            <Button
              type="button"
              onClick={() => void handleTriggerDeeplink()}
              className="cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Disparar no TaleSpire
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleCopyDeeplink()}
              className="cursor-pointer"
            >
              <Copy className="h-4 w-4" />
              Copiar link
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {activeKindOption.helper}
          </p>
        </div>

        {deeplinkPreview && (
          <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs">
            {deeplinkPreview.ok ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Preview:</span>
                <a
                  href={deeplinkPreview.url}
                  className="font-mono text-primary underline break-all"
                >
                  {deeplinkPreview.url}
                </a>
              </div>
            ) : (
              <span className="text-destructive">{deeplinkPreview.error}</span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs text-muted-foreground mr-1 flex items-center gap-1">
            <Dices className="h-3.5 w-3.5" />
            Testes rápidos:
          </span>
          {QUICK_DICE_EXAMPLES.map((example) => (
            <Button
              key={example.label}
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                void handleQuickRollTest(
                  example.formula,
                  "rollLabel" in example ? example.rollLabel : undefined,
                )
              }
              className="h-7 text-xs font-mono cursor-pointer"
              title={`Enviar ${example.formula} para o TaleSpire`}
            >
              {example.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
