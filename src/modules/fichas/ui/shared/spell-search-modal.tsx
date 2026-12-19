"use client";

import { Check, Plus, Search, Sparkles } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getSpellClasses,
  normalizeSpellType,
  SPELL_TYPE_LABELS,
  SPELL_TYPES,
  type SpellEntity,
  type SpellType,
  slugify,
} from "@/modules/compendium-v2/domain/types";
import { resolveSpellIcon } from "../../item-icon";

const SPELL_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface SpellSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetLevel: number;
  defaultClassName?: string;
  catalogSpells: SpellEntity[];
  existingSpellNamesInLevel: Set<string>;
  onSelectSpell: (spell: SpellEntity) => void;
  onCreateCustomSpell?: (initialName?: string) => void;
}

export function SpellSearchModal({
  open,
  onOpenChange,
  targetLevel,
  defaultClassName,
  catalogSpells,
  existingSpellNamesInLevel,
  onSelectSpell,
  onCreateCustomSpell,
}: SpellSearchModalProps) {
  const detectedClass = useMemo(
    () => normalizeSpellType(defaultClassName ?? ""),
    [defaultClassName],
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState<SpellType | "all">(
    detectedClass ?? "all",
  );
  const [levelFilter, setLevelFilter] = useState<string>(String(targetLevel));

  useEffect(() => {
    if (open) {
      setClassFilter(detectedClass ?? "all");
      setLevelFilter(String(targetLevel));
      setSearchTerm("");
    }
  }, [open, detectedClass, targetLevel]);

  const filteredSpells = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const termSlug = term ? slugify(term) : "";
    const parsedLevel =
      levelFilter === "all" ? null : Number.parseInt(levelFilter, 10);

    return catalogSpells
      .filter((spell) => {
        const spellClasses = getSpellClasses(spell);

        if (classFilter !== "all" && parsedLevel !== null) {
          const matchesPair = spellClasses.some(
            (c) => c.type === classFilter && c.level === parsedLevel,
          );
          if (!matchesPair) return false;
        } else if (classFilter !== "all") {
          if (!spellClasses.some((c) => c.type === classFilter)) return false;
        } else if (parsedLevel !== null) {
          if (!spellClasses.some((c) => c.level === parsedLevel)) return false;
        }

        if (term) {
          const inName =
            spell.name.toLowerCase().includes(term) ||
            (termSlug && slugify(spell.name).includes(termSlug));
          const inShort = spell.shortDescription.toLowerCase().includes(term);
          const inTags = spell.tags.some((t) => t.toLowerCase().includes(term));
          if (!inName && !inShort && !inTags) return false;
        }

        return true;
      })
      .slice(0, 60);
  }, [catalogSpells, classFilter, levelFilter, searchTerm]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Buscar Feitiços — Nv. {targetLevel}
          </DialogTitle>
          <DialogDescription>
            Busque no Compendium e clique para adicionar feitiços ao Nv.{" "}
            {targetLevel} da ficha. O modal permanece aberto para adicionar
            vários em sequência.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 flex-1 min-h-0 flex flex-col">
          {/* Busca + filtros */}
          <div className="grid gap-2 sm:grid-cols-[1fr_140px_125px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, resumo ou tag..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                autoFocus
              />
            </div>

            <Select
              value={classFilter}
              onValueChange={(v) => setClassFilter(v as SpellType | "all")}
            >
              <SelectTrigger aria-label="Filtrar por classe">
                <SelectValue placeholder="Classe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas classes</SelectItem>
                {SPELL_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {SPELL_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={levelFilter} onValueChange={setLevelFilter}>
              <SelectTrigger aria-label="Filtrar por nível">
                <SelectValue placeholder="Nv." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos níveis</SelectItem>
                {SPELL_LEVELS.map((lvl) => (
                  <SelectItem key={lvl} value={String(lvl)}>
                    Nv. {lvl}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {filteredSpells.length}{" "}
              {filteredSpells.length === 1
                ? "feitiço encontrado"
                : "feitiços encontrados"}
              {filteredSpells.length === 60 ? " (exibindo primeiros 60)" : ""}
            </span>
            {(classFilter !== "all" || levelFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setClassFilter("all");
                  setLevelFilter("all");
                }}
                className="text-primary hover:underline cursor-pointer"
              >
                Ver todos os feitiços
              </button>
            )}
          </div>

          {/* Lista de resultados */}
          <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border divide-y max-h-[55vh]">
            {filteredSpells.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8 px-4">
                Nenhum feitiço encontrado com os filtros atuais.
              </p>
            ) : (
              filteredSpells.map((spell) => {
                const iconSrc = resolveSpellIcon(
                  { name: spell.name, icon: spell.thumbnail },
                  catalogSpells,
                );
                const classes = getSpellClasses(spell);
                const isInSheet = existingSpellNamesInLevel.has(
                  slugify(spell.name),
                );

                return (
                  <div
                    key={spell.id}
                    className="p-2.5 hover:bg-accent/60 transition flex items-center gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSpell(spell)}
                      className="flex-1 min-w-0 flex items-start gap-2.5 text-left cursor-pointer"
                    >
                      <Image
                        src={iconSrc}
                        alt={spell.name}
                        width={32}
                        height={32}
                        unoptimized={iconSrc.startsWith("http://")}
                        className="h-8 w-8 shrink-0 rounded border object-cover bg-accent/40 mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-sm">
                            {spell.name}
                          </span>
                          {isInSheet && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px] gap-0.5 text-emerald-700 dark:text-emerald-300"
                            >
                              <Check className="h-2.5 w-2.5" />
                              Na ficha
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {classes.map((c) => (
                            <Badge
                              key={`${c.type}-${c.level}`}
                              variant="outline"
                              className="h-4 px-1.5 text-[10px] font-normal"
                            >
                              {SPELL_TYPE_LABELS[c.type]} {c.level}º
                            </Badge>
                          ))}
                        </div>
                        {spell.shortDescription && (
                          <p className="text-xs text-muted-foreground line-clamp-2 pt-0.5">
                            {spell.shortDescription}
                          </p>
                        )}
                      </div>
                    </button>

                    <Button
                      type="button"
                      size="sm"
                      variant={isInSheet ? "outline" : "secondary"}
                      onClick={() => onSelectSpell(spell)}
                      className="shrink-0 h-8 gap-1 cursor-pointer"
                      title={`Adicionar "${spell.name}" ao Nv. ${targetLevel}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Adicionar</span>
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {onCreateCustomSpell && (
          <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-2 border-t sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => onCreateCustomSpell(searchTerm)}
              className="gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Adicionar feitiço vazio
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Fechar
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
