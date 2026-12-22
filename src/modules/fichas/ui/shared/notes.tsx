"use client";

import { Edit3, Eye, Languages, NotebookText, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { RichMarkdown } from "@/components/rich-markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MarkdownEditor } from "@/modules/compendium-v2/ui/markdown-editor";
import { handleInputChange } from "../../appChanges";
import { saveCharacter, useCharacterStore } from "../../stores/character";

const LEGACY_GENERATED_NOTE_LABEL_RE =
  /^(Idade|Altura|Peso|Gênero|Traço marcante|Linhagem Humana \(Meio-Elfo\)|Magias Divinas):\s*(.+)$/;

/**
 * Converte automaticamente notas antigas geradas sem Markdown
 * (`Idade: ...\nAltura: ...`) para o formato `**Chave**: Valor`
 * com linha em branco entre os itens, preservando o restante das notas.
 */
function formatLegacyGeneratedNotes(raw: string): string {
  if (!raw) return raw;
  const lines = raw.split(/\r?\n/);
  let changed = false;

  const formattedLines = lines.map((line) => {
    const match = line.match(LEGACY_GENERATED_NOTE_LABEL_RE);
    if (!match) return line;
    changed = true;
    return `**${match[1]}**: ${match[2]}`;
  });

  if (!changed) return raw;

  const out: string[] = [];
  for (let i = 0; i < formattedLines.length; i += 1) {
    const current = formattedLines[i];
    out.push(current);
    const next = formattedLines[i + 1];
    const currentIsBoldMeta = /^\*\*[^*]+\*\*:/.test(current);
    if (currentIsBoldMeta && next !== undefined && next.trim() !== "") {
      out.push("");
    }
  }
  return out.join("\n");
}

function Notes() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const [isEditingNotes, setIsEditingNotes] = useState(
    () => !(character.notes?.trim().length > 0),
  );

  // Migra notas legadas geradas sem formatação Markdown na 1ª abertura da aba
  useEffect(() => {
    if (!character.id || !character.notes) return;
    const formatted = formatLegacyGeneratedNotes(character.notes);
    if (formatted !== character.notes) {
      updateCharacter({ notes: formatted });
      saveCharacter();
    }
  }, [character.id, character.notes, updateCharacter]);

  const languageList = useMemo(
    () =>
      (character.info.languages || "")
        .split(",")
        .map((lang) => lang.trim())
        .filter(Boolean),
    [character.info.languages],
  );

  function updateInfoField(field: "deity" | "languages", value: string) {
    handleInputChange();
    updateCharacter({
      info: {
        ...character.info,
        [field]: value,
      },
    });
    saveCharacter();
  }

  function updateNotes(nextNotes: string) {
    handleInputChange();
    updateCharacter({
      notes: nextNotes,
    });
    saveCharacter();
  }

  return (
    <div className="space-y-4 px-2 pb-4">
      {/* Card compacto de Divindade & Idiomas */}
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Divindade & Idiomas
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="sheet-deity"
                className="text-xs flex items-center gap-1.5 text-muted-foreground"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Divindade / Patrono
              </Label>
              <Input
                id="sheet-deity"
                value={character.info.deity ?? ""}
                onChange={(e) => updateInfoField("deity", e.target.value)}
                placeholder="Ex.: São Lutero, Corthain, Nenhum..."
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="sheet-languages"
                className="text-xs flex items-center gap-1.5 text-muted-foreground"
              >
                <Languages className="h-3.5 w-3.5" />
                Idiomas conhecidos (separados por vírgula)
              </Label>
              <Input
                id="sheet-languages"
                value={character.info.languages ?? ""}
                onChange={(e) => updateInfoField("languages", e.target.value)}
                placeholder="Ex.: Comum, Anão, Élfico, Goblinóide..."
                className="h-9 text-xs"
              />
            </div>
          </div>

          {languageList.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {languageList.map((lang) => (
                <Badge
                  key={lang}
                  variant="secondary"
                  className="text-[11px] font-normal"
                >
                  {lang}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card de Anotações em Markdown */}
      <Card className="border-border/70">
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <NotebookText className="h-4 w-4 text-primary" />
            Anotações
          </CardTitle>
          <div className="flex items-center gap-1 rounded-lg border bg-muted/30 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={isEditingNotes ? "default" : "ghost"}
              onClick={() => setIsEditingNotes(true)}
              className="h-7 px-2.5 text-xs gap-1.5 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Escrever
            </Button>
            <Button
              type="button"
              size="sm"
              variant={!isEditingNotes ? "default" : "ghost"}
              onClick={() => setIsEditingNotes(false)}
              className="h-7 px-2.5 text-xs gap-1.5 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              Visualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isEditingNotes ? (
            <MarkdownEditor
              value={character.notes || ""}
              onChange={updateNotes}
            />
          ) : character.notes?.trim() ? (
            <div className="rounded-lg border bg-muted/15 p-4 min-h-48">
              <RichMarkdown content={character.notes} />
            </div>
          ) : (
            <div className="rounded-lg border border-dashed p-8 text-center space-y-2">
              <p className="text-xs text-muted-foreground">
                Nenhuma anotação registrada ainda.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditingNotes(true)}
                className="gap-1.5 text-xs cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Começar a escrever
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default Notes;
