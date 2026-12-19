"use client";

import {
  Coins,
  FilePlus2,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Shield,
  Tag,
  UserPlus,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useConfig } from "@/hooks/use-config";
import { formatNumber } from "@/lib/utils";
import { useAuth } from "@/modules/auth/use-auth";
import { createMonsterSheetFromCompendium } from "@/modules/fichas/monster-factory";
import { TaleSpireMiniThumbnail } from "@/modules/fichas/ui/shared/talespire-mini-thumbnail";
import {
  getActiveMiniBoardAssetId,
  invokeTaleSpireMini,
  isTaleSpireDeeplink,
  taleSpireMarkdownSanitizeSchema,
} from "@/modules/talespire";
import {
  getLocalEntryDetail,
  useCompendiumStore,
} from "../data/compendium-store";
import { useIsAdmin } from "../data/use-compendium-catalog";
import {
  COMPENDIUM_CATEGORY_LABELS,
  type CompendiumUpsertInput,
  getSpellClasses,
  ITEM_TYPE_LABELS,
  type ItemType,
  resolveThumbnailSrc,
  SPELL_TYPE_LABELS,
} from "../domain/types";
import { CompendiumForm } from "./compendium-form";
import { CompendiumSyncBadge } from "./compendium-sync-badge";

interface CompendiumDetailContentProps {
  id: string;
}

export function CompendiumDetailContent({ id }: CompendiumDetailContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, initialized } = useAuth();
  const { isAdmin } = useIsAdmin();

  const entities = useCompendiumStore((state) => state.entities);
  const isInitialLoading = useCompendiumStore(
    (state) => state.isInitialLoading,
  );
  const hasLoadedRemote = useCompendiumStore((state) => state.hasLoadedRemote);
  const lastError = useCompendiumStore((state) => state.lastError);
  const ensureSyncedForUser = useCompendiumStore(
    (state) => state.ensureSyncedForUser,
  );
  const updateEntry = useCompendiumStore((state) => state.updateEntry);
  const deleteOrRestoreEntry = useCompendiumStore(
    (state) => state.deleteOrRestoreEntry,
  );
  const toggleListTag = useCompendiumStore((state) => state.toggleListTag);

  const [error, setError] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [mounted, setMounted] = useState(false);
  const [isInvokingMini, setIsInvokingMini] = useState(false);

  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const isEditing = searchParams.get("edit") === "1" && Boolean(user);

  useEffect(() => {
    if (!initialized) return;
    ensureSyncedForUser(user?.uid ?? null);
  }, [initialized, user?.uid, ensureSyncedForUser]);

  const detail = useMemo(
    () => getLocalEntryDetail(entities, id),
    [entities, id],
  );

  const entry = detail?.entry ?? null;
  const resolvedTraits = detail?.resolvedTraits ?? [];
  const listMembers = detail?.listMembers ?? [];
  const listStats = detail?.listStats ?? null;

  // Busca instantânea (0ms) no catálogo local para adicionar itens à Lista
  const searchCandidates = useMemo(() => {
    if (!entry || entry.category !== "listas") return [];
    const term = memberSearch.trim().toLowerCase();
    if (!term) return [];

    return entities
      .filter(
        (candidate) =>
          candidate.category !== "listas" &&
          !candidate.tags.includes(entry.listTag) &&
          (candidate.name.toLowerCase().includes(term) ||
            candidate.shortDescription.toLowerCase().includes(term) ||
            candidate.tags.some((tag) => tag.includes(term))),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
      )
      .slice(0, 20);
  }, [entities, entry, memberSearch]);

  const toggleEdit = (next: boolean) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("edit", "1");
    else params.delete("edit");

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };

  const handleSave = async (value: CompendiumUpsertInput) => {
    setError(null);
    const updated = updateEntry(id, value, { isAdmin });
    if (!updated) {
      setError("Não foi possível atualizar o registro.");
      return;
    }

    toast.success(
      updated.isModified
        ? "Cópia modificada salva localmente!"
        : "Alterações salvas localmente!",
    );

    if (updated.id !== id) {
      router.replace(`/compendium/${updated.id}`);
    } else {
      toggleEdit(false);
    }
  };

  const handleDeleteOrRestore = async () => {
    if (!entry) return;
    const isRestore = Boolean(entry.isModified);
    const confirmed = window.confirm(
      isRestore
        ? "Deseja restaurar a versão original do Admin e remover sua cópia modificada?"
        : "Deseja deletar este item do compendium?",
    );
    if (!confirmed) return;

    setError(null);
    const result = deleteOrRestoreEntry(entry.id, { isAdmin });
    if (!result.deleted) {
      setError("Sem permissão para remover este item.");
      return;
    }

    if (result.restoredOriginal) {
      toast.success("Item restaurado para o original do Admin.");
      if (result.targetId && result.targetId !== id) {
        router.replace(`/compendium/${result.targetId}`);
      } else {
        toggleEdit(false);
      }
    } else {
      toast.success("Item removido.");
      router.push("/compendium");
    }
  };

  const handleToggleListMember = (targetEntityId: string, include: boolean) => {
    if (!entry || entry.category !== "listas") return;
    const updated = toggleListTag(targetEntityId, entry.listTag, include, {
      isAdmin,
    });
    if (!updated) {
      toast.error("Não foi possível atualizar a lista.");
    }
  };

  const loading =
    !entry &&
    entities.length === 0 &&
    (isInitialLoading || (!hasLoadedRemote && !lastError));

  if (loading) {
    return (
      <div className="text-sm text-muted-foreground">Carregando item...</div>
    );
  }

  if (!entry) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">
          {error ?? lastError ?? "Item não encontrado."}
        </p>
        <Button variant="outline" onClick={() => router.push("/compendium")}>
          Voltar
        </Button>
      </div>
    );
  }

  const thumbSrc = resolveThumbnailSrc(entry.thumbnail);
  const monsterMini =
    entry.category === "monstros" ? entry.taleSpireMini : undefined;
  const monsterMiniAssetId = getActiveMiniBoardAssetId(monsterMini);
  const canInvokeMonsterMini =
    mounted && enableTaleSpireSymbiote && Boolean(monsterMini?.blueprintUrl);

  const handleInvokeMonsterMini = async () => {
    if (entry.category !== "monstros" || !monsterMini) return;
    setIsInvokingMini(true);
    try {
      const result = await invokeTaleSpireMini(monsterMini, {
        name: entry.name,
        hp: { current: entry.hp, max: entry.hp },
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.syncError) {
        toast.warning(
          "Miniatura enviada, mas não foi possível atualizar Nome/PV",
          { description: result.syncError },
        );
      } else {
        toast.success(`Miniatura de ${entry.name} enviada ao TaleSpire!`, {
          description: result.syncedWithSheet
            ? `PV ${entry.hp}/${entry.hp}`
            : undefined,
        });
      }
    } finally {
      setIsInvokingMini(false);
    }
  };

  const handleCreateMonsterSheet = () => {
    if (entry.category !== "monstros") return;
    const newId = createMonsterSheetFromCompendium({
      monster: entry,
      resolvedTraits,
    });
    toast.success(`Ficha criada para "${entry.name}"!`);
    router.push(`/fichas/${newId}`);
  };

  const canDelete =
    Boolean(user) &&
    (entry.scope === "user" || (entry.scope === "global" && isAdmin));

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-destructive">{error}</p>}

      {!isEditing && (
        <>
          <header className="rounded-lg border bg-secondary p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <SidebarTrigger variant="outline" size="lg" className="p-4" />
                {entry.category === "monstros" ? (
                  <TaleSpireMiniThumbnail
                    portrait={thumbSrc}
                    boardAssetId={monsterMiniAssetId}
                    size={56}
                    className="h-14 w-14 rounded-lg border bg-background shrink-0"
                    fallback={
                      thumbSrc ? (
                        <Image
                          src={thumbSrc}
                          alt={entry.name}
                          width={56}
                          height={56}
                          className="h-14 w-14 rounded-lg border object-cover bg-background"
                        />
                      ) : null
                    }
                  />
                ) : (
                  thumbSrc && (
                    <Image
                      src={thumbSrc}
                      alt={entry.name}
                      width={56}
                      height={56}
                      className="h-14 w-14 rounded-lg border object-cover bg-background"
                    />
                  )
                )}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold">{entry.name}</h1>
                    {entry.isModified && (
                      <Badge variant="default">(modificado)</Badge>
                    )}
                    {entry.scope === "global" && (
                      <Badge variant="outline">Global</Badge>
                    )}
                    {entry.dmScreen && (
                      <Badge variant="outline" className="gap-1">
                        <Shield className="h-3.5 w-3.5" />
                        Escudo do Mestre
                      </Badge>
                    )}
                  </div>
                  {entry.shortDescription && (
                    <p className="text-sm text-muted-foreground">
                      {entry.shortDescription}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge variant="secondary">
                      {COMPENDIUM_CATEGORY_LABELS[entry.category]}
                    </Badge>
                    {entry.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CompendiumSyncBadge />
                {entry.category === "monstros" && canInvokeMonsterMini && (
                  <Button
                    type="button"
                    variant="default"
                    disabled={isInvokingMini}
                    onClick={() => void handleInvokeMonsterMini()}
                    className="gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="h-4 w-4" />
                    Invocar no TaleSpire
                  </Button>
                )}
                {entry.category === "monstros" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCreateMonsterSheet}
                    className="gap-1.5 cursor-pointer"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    Criar ficha
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => router.push("/compendium")}
                >
                  Voltar
                </Button>
                {entry.isModified && user && (
                  <Button
                    variant="outline"
                    onClick={() => void handleDeleteOrRestore()}
                  >
                    <RotateCcw className="h-4 w-4 mr-1" />
                    Restaurar original
                  </Button>
                )}
                {user && (
                  <Button onClick={() => toggleEdit(true)}>
                    {entry.scope === "global" && !isAdmin
                      ? "Modificar cópia"
                      : "Editar"}
                  </Button>
                )}
              </div>
            </div>
          </header>

          {/* Resumo específico por categoria */}
          {entry.category === "itens" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Detalhes do Item</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Tipo
                  </span>
                  <strong>
                    {ITEM_TYPE_LABELS[entry.type as ItemType] ?? entry.type}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Valor
                  </span>
                  <strong>{formatNumber(entry.gold)} PO</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    EV
                  </span>
                  <strong>
                    {entry.ev !== null ? formatNumber(entry.ev) : "-"}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Efeito
                  </span>
                  <strong>{entry.effect || "-"}</strong>
                </div>
              </CardContent>
            </Card>
          )}

          {entry.category === "feitiços" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Detalhes do Feitiço</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <span className="text-muted-foreground block text-xs">
                  {getSpellClasses(entry).length > 1
                    ? "Classes Conjuradoras e Níveis"
                    : "Classe Conjuradora e Nível"}
                </span>
                <div className="flex flex-wrap gap-2">
                  {getSpellClasses(entry).map((cls) => (
                    <Badge
                      key={`${cls.type}-${cls.level}`}
                      variant="secondary"
                      className="text-xs px-2.5 py-1 font-medium"
                    >
                      {SPELL_TYPE_LABELS[cls.type] ?? cls.type} —{" "}
                      {cls.level === 0
                        ? "Nível 0 (Truque)"
                        : `Nível ${cls.level}`}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {entry.category === "habilidades" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Origem / Tipo</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <Badge variant="outline">{entry.type || "Geral"}</Badge>
              </CardContent>
            </Card>
          )}

          {entry.category === "raças" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Características da Raça
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Atributos: </span>
                  <strong>{entry.attributes || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Tamanho: </span>
                  <strong>{entry.size || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Movimento: </span>
                  <strong>{entry.movement || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Visão: </span>
                  <strong>{entry.vision || "-"}</strong>
                </div>
                <div className="md:col-span-2">
                  <span className="text-muted-foreground">Idiomas: </span>
                  <strong>{entry.languages.join(", ") || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Classes Típicas:{" "}
                  </span>
                  <strong>{entry.typicalClasses || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Modificador de Classe:{" "}
                  </span>
                  <strong>{entry.classMod || "-"}</strong>
                </div>
              </CardContent>
            </Card>
          )}

          {entry.category === "monstros" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Bloco de Estatísticas
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Nível (DV)
                  </span>
                  <strong>{entry.level}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    CA
                  </span>
                  <strong>{entry.ac}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    PV
                  </span>
                  <strong>{entry.hp}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    RM
                  </span>
                  <strong>{entry.mr}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Jogada de Proteção
                  </span>
                  <strong className="capitalize">{entry.savingThrow}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Inteligência
                  </span>
                  <strong>{entry.inteligencia || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Movimento
                  </span>
                  <strong>{entry.movement || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Disposição
                  </span>
                  <strong>{entry.disposition || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Sanidade
                  </span>
                  <strong>{entry.sanity || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Clima
                  </span>
                  <strong>{entry.weather || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Bioma
                  </span>
                  <strong>{entry.biome || "-"}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">
                    Quantidade
                  </span>
                  <strong>{entry.quantity || "-"}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground block text-xs">
                    XP
                  </span>
                  <strong>{entry.xp || "-"}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground block text-xs">
                    Tesouro
                  </span>
                  <strong>{entry.treasure || "-"}</strong>
                </div>
              </CardContent>
            </Card>
          )}

          {entry.category === "classes" && (
            <>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Dados da Classe</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-muted-foreground">
                      Dado de Vida:{" "}
                    </span>
                    <strong>{entry.hitDice || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Atributo Primário:{" "}
                    </span>
                    <strong>{entry.primaryAttribute || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Disposição: </span>
                    <strong>{entry.disposition || "-"}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Armas: </span>
                    <strong>{entry.weapons || "-"}</strong>
                  </div>
                  <div className="md:col-span-2">
                    <span className="text-muted-foreground">Armaduras: </span>
                    <strong>{entry.armor || "-"}</strong>
                  </div>
                </CardContent>
              </Card>

              {entry.levels.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Evolução por Nível
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nível</TableHead>
                          <TableHead>Novo PV</TableHead>
                          <TableHead>Bônus de Ataque</TableHead>
                          <TableHead>Experiência (XP)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entry.levels.map((lvl) => (
                          <TableRow key={lvl.level}>
                            <TableCell className="font-semibold">
                              {lvl.level}
                            </TableCell>
                            <TableCell>{lvl.newHP}</TableCell>
                            <TableCell>
                              {lvl.attackBonus >= 0
                                ? `+${lvl.attackBonus}`
                                : lvl.attackBonus}
                            </TableCell>
                            <TableCell>
                              {lvl.experience.toLocaleString("pt-BR")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* Habilidades vinculadas (Raça / Classe / Monstro) */}
          {resolvedTraits.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Habilidades ({resolvedTraits.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {resolvedTraits.map((trait) => (
                  <div
                    key={trait.id}
                    className="rounded-lg border p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/compendium/${trait.id}`}
                        className="font-semibold hover:underline"
                      >
                        {trait.name}
                      </Link>
                      {trait.type && (
                        <Badge variant="outline" className="text-xs">
                          {trait.type}
                        </Badge>
                      )}
                    </div>
                    {trait.shortDescription && (
                      <p className="text-xs text-muted-foreground">
                        {trait.shortDescription}
                      </p>
                    )}
                    {trait.completeDescription && (
                      <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                        {trait.completeDescription}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Lista (Container-style summary + membros) */}
          {entry.category === "listas" && (
            <Card>
              <CardHeader className="bg-accent/40 border-b">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">
                      Itens agrupados pela tag
                    </CardTitle>
                    <Badge variant="outline" className="gap-1">
                      <Tag className="h-3 w-3" />
                      {entry.listTag}
                    </Badge>
                  </div>
                  {listStats && (
                    <div className="flex flex-wrap gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <Scale className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold">
                          {formatNumber(listStats.totalEv)}
                        </span>
                        <span className="text-muted-foreground">EV</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Coins className="w-4 h-4 text-yellow-600" />
                        <span className="font-semibold">
                          {formatNumber(listStats.totalGold)}
                        </span>
                        <span className="text-muted-foreground">PO</span>
                      </div>
                      <div className="text-muted-foreground">
                        <strong className="text-foreground">
                          {listStats.totalItems}
                        </strong>{" "}
                        {listStats.totalItems === 1 ? "item" : "itens"}
                      </div>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-4">
                {user && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
                      <Input
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Buscar qualquer entidade do compendium para adicionar a esta lista..."
                        className="pl-9 pr-9"
                      />
                      {memberSearch && (
                        <button
                          type="button"
                          onClick={() => setMemberSearch("")}
                          aria-label="Limpar busca"
                          className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {searchCandidates.length > 0 && (
                      <div className="rounded-md border divide-y max-h-52 overflow-y-auto">
                        {searchCandidates.map((candidate) => (
                          <div
                            key={candidate.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                          >
                            <div className="min-w-0">
                              <span className="font-medium">
                                {candidate.name}
                              </span>{" "}
                              <Badge
                                variant="secondary"
                                className="text-[10px] ml-1"
                              >
                                {COMPENDIUM_CATEGORY_LABELS[candidate.category]}
                              </Badge>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleToggleListMember(candidate.id, true)
                              }
                            >
                              <Plus className="h-3.5 w-3.5 mr-1" />
                              Adicionar
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    {memberSearch.trim() && searchCandidates.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        Nenhum item disponível encontrado para &ldquo;
                        {memberSearch.trim()}&rdquo;.
                      </p>
                    )}
                  </div>
                )}

                {listMembers.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center border border-dashed rounded-lg">
                    Nenhum item possui a tag <code>{entry.listTag}</code> ainda.
                  </p>
                ) : (
                  <div className="divide-y rounded-md border">
                    {listMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/compendium/${member.id}`}
                              className="font-medium hover:underline"
                            >
                              {member.name}
                            </Link>
                            <Badge variant="secondary" className="text-[11px]">
                              {COMPENDIUM_CATEGORY_LABELS[member.category]}
                            </Badge>
                            {member.isModified && (
                              <Badge variant="outline" className="text-[11px]">
                                (modificado)
                              </Badge>
                            )}
                          </div>
                          {member.category === "itens" && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {formatNumber(member.gold)} PO
                              {member.ev !== null
                                ? ` • EV ${formatNumber(member.ev)}`
                                : ""}
                              {member.effect ? ` • ${member.effect}` : ""}
                            </p>
                          )}
                        </div>
                        {user && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Remover da lista"
                            onClick={() =>
                              handleToggleListMember(member.id, false)
                            }
                          >
                            <X className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Descrição completa em Markdown */}
          {entry.completeDescription && (
            <article className="rounded-lg border bg-card p-4">
              <div className="max-w-none text-sm leading-7 text-foreground sm:text-base">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[
                    [rehypeSanitize, taleSpireMarkdownSanitizeSchema],
                  ]}
                  components={{
                    a: ({ href, children, ...props }) => {
                      const isTs = isTaleSpireDeeplink(href);
                      return (
                        <a
                          {...props}
                          href={href}
                          target={isTs ? undefined : "_blank"}
                          rel={isTs ? undefined : "noreferrer"}
                          className={
                            isTs
                              ? "inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-primary underline decoration-primary/50 hover:bg-primary/20"
                              : "text-primary underline hover:opacity-80"
                          }
                        >
                          {children}
                        </a>
                      );
                    },
                    h1: ({ ...props }) => (
                      <h1
                        {...props}
                        className="mb-4 border-b pb-2 text-3xl font-extrabold tracking-tight"
                      />
                    ),
                    h2: ({ ...props }) => (
                      <h2 {...props} className="mb-3 mt-6 text-2xl font-bold" />
                    ),
                    h3: ({ ...props }) => (
                      <h3
                        {...props}
                        className="mb-2 mt-4 text-xl font-semibold"
                      />
                    ),
                    p: ({ ...props }) => (
                      <p
                        {...props}
                        className="mb-4 leading-7 text-foreground/95"
                      />
                    ),
                    ul: ({ ...props }) => (
                      <ul
                        {...props}
                        className="mb-4 list-disc space-y-1 pl-6"
                      />
                    ),
                    ol: ({ ...props }) => (
                      <ol
                        {...props}
                        className="mb-4 list-decimal space-y-1 pl-6"
                      />
                    ),
                    table: ({ ...props }) => (
                      <div className="mb-4 overflow-x-auto rounded border">
                        <table
                          {...props}
                          className="w-full border-collapse text-left"
                        />
                      </div>
                    ),
                    th: ({ ...props }) => (
                      <th
                        {...props}
                        className="border-b bg-muted/40 px-3 py-2 font-semibold"
                      />
                    ),
                    td: ({ ...props }) => (
                      <td {...props} className="border-b px-3 py-2 align-top" />
                    ),
                  }}
                >
                  {entry.completeDescription}
                </ReactMarkdown>
              </div>
            </article>
          )}
        </>
      )}

      {isEditing && (
        <>
          <header className="rounded-lg border bg-secondary p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <SidebarTrigger variant="outline" size="lg" className="p-4" />
                <div>
                  <h1 className="text-xl font-semibold">
                    {entry.scope === "global" && !isAdmin
                      ? "Modificar cópia do item"
                      : "Editar item do compendium"}
                  </h1>
                  <p className="text-sm text-muted-foreground">{entry.name}</p>
                </div>
              </div>
              <CompendiumSyncBadge />
            </div>
          </header>

          <div className="rounded-lg border bg-card p-4">
            <CompendiumForm
              initialValue={entry}
              isAdmin={isAdmin}
              submitLabel="Salvar"
              onSubmit={handleSave}
              onDelete={canDelete ? handleDeleteOrRestore : undefined}
              deleteLabel={entry.isModified ? "Restaurar original" : "Deletar"}
              onCancel={() => toggleEdit(false)}
            />
          </div>
        </>
      )}
    </div>
  );
}
