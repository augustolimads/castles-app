"use client";

import { CloudOff, Download, Info, Trash2, Upload } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useConfig } from "@/hooks/use-config";
import {
  getAllSyncableKeys,
  isSyncableKey,
  processSyncQueue,
  syncedLocalStorage,
} from "@/lib/sync";
import { isCloudSyncEnabled } from "@/lib/sync/feature-flags";
import { useAuth } from "@/modules/auth/use-auth";
import * as CharGen from "@/modules/char-gen/ui";
import { Config } from "@/modules/config/ui";
import { TaleSpireSettingsSection } from "@/modules/talespire/ui/talespire-settings-section";

function Configuracoes() {
  const {
    discordWebhook,
    setDiscordWebhook,
    enableSecondaryAttributes,
    setEnableSecondaryAttributes,
    showObsidianMarkdown,
    setShowObsidianMarkdown,
  } = useConfig();
  const { user } = useAuth();
  const cloudSyncEnabled = isCloudSyncEnabled();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportBackup = () => {
    try {
      const data: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          data[key] = localStorage.getItem(key) || "";
        }
      }

      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `castles-backup-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Backup exportado com sucesso!");
    } catch (error) {
      console.error("Erro ao exportar backup:", error);
      toast.error("Erro ao exportar backup");
    }
  };

  const handleImportBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content);

        // Validar se é um objeto válido
        if (typeof data !== "object" || data === null || Array.isArray(data)) {
          toast.error("Arquivo inválido: formato não reconhecido");
          return;
        }

        const previousSyncableKeys = getAllSyncableKeys();
        const restoredSyncableKeys = new Set<string>();

        // Limpar localStorage atual
        localStorage.clear();

        // Importar dados (chaves sincronizáveis passam pelo syncedLocalStorage)
        let importedCount = 0;
        for (const [key, value] of Object.entries(data)) {
          if (typeof value !== "string") continue;
          if (key === "sync-queue" || key === "sync-key-timestamps") {
            continue;
          }

          if (isSyncableKey(key)) {
            syncedLocalStorage.setItem(key, value);
            restoredSyncableKeys.add(key);
          } else {
            localStorage.setItem(key, value);
          }
          importedCount++;
        }

        // Marcar remoção na nuvem para chaves sincronizáveis que não existem no backup
        for (const oldKey of previousSyncableKeys) {
          if (!restoredSyncableKeys.has(oldKey)) {
            syncedLocalStorage.removeItem(oldKey);
          }
        }

        if (importedCount > 0) {
          if (cloudSyncEnabled && user && navigator.onLine) {
            await processSyncQueue();
          }
          toast.success(
            `Backup importado com sucesso! ${importedCount} itens restaurados.`,
          );
          // Recarregar a página para refletir as mudanças
          setTimeout(() => window.location.reload(), 1000);
        } else {
          toast.warning("Nenhum dado válido encontrado no arquivo");
        }
      } catch (error) {
        console.error("Erro ao importar backup:", error);
        toast.error("Erro ao importar backup: arquivo inválido ou corrompido");
      }
    };
    reader.readAsText(file);

    // Limpar input para permitir reimportar o mesmo arquivo
    event.target.value = "";
  };

  const handleClearAllData = () => {
    if (
      window.confirm(
        "⚠️ ATENÇÃO: Esta ação irá apagar TODOS os dados salvos da aplicação. Tem certeza que deseja continuar?",
      )
    ) {
      try {
        localStorage.clear();
        toast.success("Todos os dados foram apagados");
        setTimeout(() => window.location.reload(), 1000);
      } catch (error) {
        console.error("Erro ao limpar dados:", error);
        toast.error("Erro ao limpar dados");
      }
    }
  };

  return (
    <div className="flex flex-col gap-8 pt-8 max-w-4xl mx-auto">
      <header className="page-header-bar flex items-center gap-3 px-4 py-3">
        <SidebarTrigger variant="outline" size="lg" className="p-4 shrink-0" />
        <div className="min-w-0">
          <h1 className="scroll-m-20 text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
            Configurações
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Conta, integrações, backups e preferências do aplicativo.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <h2 className="scroll-m-20 text-2xl font-semibold tracking-tight">
          Conta
        </h2>
        <div className="flex items-center gap-3">
          <Config.AuthMenu />
          {user ? (
            <p className="text-sm text-muted-foreground">
              Logado como{" "}
              <strong className="text-foreground">
                {user.displayName
                  ? user.email
                    ? `${user.displayName} (${user.email})`
                    : user.displayName
                  : user.email || user.uid}
              </strong>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Você não está logado.
            </p>
          )}
        </div>
        {!cloudSyncEnabled && (
          <div className="flex gap-2 rounded-md border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p>
                <strong className="text-foreground flex items-center gap-1">
                  <CloudOff className="h-3.5 w-3.5" />
                  Sincronização na nuvem desativada (v1)
                </strong>
              </p>
              <p>
                Nesta versão, todos os dados ficam salvos apenas neste
                dispositivo. Fazer login <strong>não</strong> sincroniza nem
                migra dados locais automaticamente — dados locais e da nuvem
                ficam separados.
              </p>
              <p>
                Para fazer backup manual, use a seção <em>Gerenciar Backups</em>{" "}
                abaixo.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="scroll-m-20 text-2xl font-semibold tracking-tight">
          Atributos
        </h2>
        <div className="flex items-start gap-3">
          <Checkbox
            id="enableSecondaryAttributes"
            checked={enableSecondaryAttributes}
            onCheckedChange={(checked) =>
              setEnableSecondaryAttributes(checked === true)
            }
            className="mt-1"
          />
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="enableSecondaryAttributes"
              className="cursor-pointer font-medium"
            >
              Habilitar atributo secundário
            </Label>
            <p className="text-sm text-muted-foreground">
              Exibe a opção de marcar atributos secundários além dos primários
              em Gerar Personagem e nas Fichas. Por padrão, apenas atributos
              primários ficam disponíveis.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Checkbox
            id="showObsidianMarkdown"
            checked={showObsidianMarkdown}
            onCheckedChange={(checked) =>
              setShowObsidianMarkdown(checked === true)
            }
            className="mt-1"
          />
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="showObsidianMarkdown"
              className="cursor-pointer font-medium"
            >
              Exibir Markdown para Obsidian
            </Label>
            <p className="text-sm text-muted-foreground">
              Mostra o bloco de resumo em Markdown pronto para Obsidian na
              última etapa do Construtor de Aventureiros. Fica oculto por
              padrão.
            </p>
          </div>
        </div>
      </div>

      <TaleSpireSettingsSection />

      <div className="flex flex-col gap-4">
        <h2 className="scroll-m-20 text-2xl font-semibold tracking-tight">
          Integração Discord
        </h2>
        <CharGen.TextInput
          label="Webhook do Discord"
          id="discordWebhook"
          value={discordWebhook}
          onChange={setDiscordWebhook}
        />
        <p className="text-sm text-muted-foreground">
          Configure o webhook do Discord para enviar automaticamente os
          personagens gerados.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="scroll-m-20 text-2xl font-semibold tracking-tight">
          Alterar tema
        </h2>
        <Config.ThemeSelector />
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="scroll-m-20 text-2xl font-semibold tracking-tight">
          Gerenciar Backups
        </h2>
        <p className="text-sm text-muted-foreground">
          Faça backup dos seus dados ou restaure de um arquivo salvo
          anteriormente.
        </p>

        <div className="flex flex-wrap gap-3">
          <Button onClick={handleExportBackup} variant="outline">
            <Download className="size-4" />
            Exportar Backup
          </Button>

          <Button
            onClick={() => fileInputRef.current?.click()}
            variant="outline"
          >
            <Upload className="size-4" />
            Importar Backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportBackup}
            className="hidden"
          />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button onClick={handleClearAllData} variant="destructive">
                <Trash2 className="size-4" />
                Limpar Todos os Dados
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>⚠️ Cuidado! Esta ação é irreversível.</p>
              <p>Todos os dados da aplicação serão apagados.</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

export default Configuracoes;
