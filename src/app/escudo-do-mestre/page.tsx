"use client";

import { ExternalLink, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/modules/auth/use-auth";
import { useCompendiumStore } from "@/modules/compendium-v2/data/compendium-store";
import { COMPENDIUM_CATEGORY_LABELS } from "@/modules/compendium-v2/domain/types";
import {
  isTaleSpireDeeplink,
  taleSpireMarkdownSanitizeSchema,
} from "@/modules/talespire";

function DmScreenContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { user, initialized } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");

  const allEntities = useCompendiumStore((state) => state.entities);
  const isInitialLoading = useCompendiumStore(
    (state) => state.isInitialLoading,
  );
  const hasLoadedRemote = useCompendiumStore((state) => state.hasLoadedRemote);
  const lastError = useCompendiumStore((state) => state.lastError);
  const ensureSyncedForUser = useCompendiumStore(
    (state) => state.ensureSyncedForUser,
  );

  useEffect(() => {
    if (!initialized) return;
    ensureSyncedForUser(user?.uid ?? null);
  }, [initialized, user?.uid, ensureSyncedForUser]);

  const entries = useMemo(
    () =>
      allEntities
        .filter((entity) => entity.dmScreen)
        .sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
        ),
    [allEntities],
  );

  const loading =
    allEntities.length === 0 &&
    (isInitialLoading || (!hasLoadedRemote && !lastError));
  const error = allEntities.length === 0 ? lastError : null;

  const selectedTopicId = searchParams.get("tema");

  const selectedTopic = useMemo(() => {
    if (!selectedTopicId) return undefined;
    return entries.find(
      (topic) =>
        topic.id === selectedTopicId || topic.originId === selectedTopicId,
    );
  }, [entries, selectedTopicId]);

  const filteredTopics = useMemo(() => {
    const normalizedTerm = searchTerm.trim().toLowerCase();

    if (!normalizedTerm) {
      return entries;
    }

    return entries.filter((topic) => {
      const tagsText = topic.tags.join(" ").toLowerCase();
      return (
        topic.name.toLowerCase().includes(normalizedTerm) ||
        topic.shortDescription.toLowerCase().includes(normalizedTerm) ||
        tagsText.includes(normalizedTerm) ||
        topic.completeDescription.toLowerCase().includes(normalizedTerm) ||
        COMPENDIUM_CATEGORY_LABELS[topic.category]
          .toLowerCase()
          .includes(normalizedTerm)
      );
    });
  }, [entries, searchTerm]);

  const updateTopicParam = useCallback(
    (topicId?: string) => {
      const params = new URLSearchParams(searchParams.toString());

      if (!topicId) {
        params.delete("tema");
      } else {
        params.set("tema", topicId);
      }

      const query = params.toString();
      const url = query ? `${pathname}?${query}` : pathname;
      router.push(url, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const closeDetails = useCallback(() => {
    updateTopicParam(undefined);
  }, [updateTopicParam]);

  useEffect(() => {
    if (!selectedTopic) {
      return;
    }

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDetails();
      }
    };

    window.addEventListener("keydown", handleEsc);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "";
    };
  }, [closeDetails, selectedTopic]);

  return (
    <div className="flex w-full flex-col gap-8 py-4 md:py-6 md:px-6">
      <header className="relative overflow-hidden rounded-3xl border bg-muted/20 shadow-sm">
        <div className="relative h-44 w-full sm:h-56 lg:h-64">
          <Image
            src="/banner-00.jpg"
            alt="Capa do Escudo do Mestre"
            fill
            priority
            className="object-cover brightness-[1]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.2),transparent_35%),linear-gradient(120deg,rgba(30,27,24,0.5),rgba(120,53,15,0.75))]" />
        </div>

        <div className="absolute left-5 top-5 z-30">
          <SidebarTrigger className="text-white" />
        </div>

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-start sm:p-6">
          <div className="flex items-end gap-3">
            <div className="hidden lg:block relative size-20 overflow-hidden rounded-2xl border-2 border-white/60 bg-black/30 shadow-lg sm:size-24">
              <Image
                src="/icons/shield.webp"
                alt="Ícone do escudo"
                fill
                className="object-cover"
              />
            </div>
            <div className="space-y-1 text-white self-center w-full pointer-events-none">
              <p className="hidden md:block text-xs uppercase tracking-[0.25em] text-white/75">
                Dm Screen
              </p>
              <h1 className="text-2xl font-semibold sm:text-3xl text-center sm:text-left">
                Escudo do Mestre
              </h1>
              <p className="text-sm text-white/80 text-center sm:text-left">
                Atalhos do Compendium marcados para consulta rápida.
              </p>
            </div>
          </div>

          <div className="w-full sm:w-80">
            <div className="relative">
              <Input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar tema, regra ou palavra-chave"
                className="border-white/40 bg-black/40 pr-9 text-white placeholder:text-white/70"
                aria-label="Buscar temas no escudo do mestre"
              />

              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-white/80 transition hover:bg-white/15 hover:text-white"
                  aria-label="Limpar busca"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main>
        {loading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {["s1", "s2", "s3", "s4"].map((k) => (
              <div
                key={k}
                className="h-48 rounded-xl border bg-muted animate-pulse"
              />
            ))}
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}

        {!loading && !error && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6">
            {filteredTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                className="cursor-pointer text-left"
                onClick={() => updateTopicParam(topic.id)}
              >
                <Card className="group border-border/70 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md min-h-56">
                  <CardHeader className="gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {COMPENDIUM_CATEGORY_LABELS[topic.category]}
                      </Badge>
                      {topic.isModified && (
                        <Badge variant="outline" className="text-[10px]">
                          (modificado)
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="flex items-center justify-between text-lg">
                      <span>{topic.name}</span>
                      <span className="text-muted-foreground transition group-hover:text-primary">
                        +
                      </span>
                    </CardTitle>
                    {topic.shortDescription && (
                      <CardDescription>
                        {topic.shortDescription}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-1.5">
                    {topic.tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="font-normal text-xs"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </CardContent>
                </Card>
              </button>
            ))}
          </div>
        )}

        {!loading && !error && filteredTopics.length === 0 && (
          <Card className="mt-4 border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Nenhum item marcado para o Escudo do Mestre foi encontrado.
            </CardContent>
          </Card>
        )}
      </main>

      {selectedTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          aria-modal="true"
          role="dialog"
        >
          <button
            type="button"
            aria-label="Fechar detalhes"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeDetails}
          />
          <Card className="relative max-h-[85vh] w-full max-w-2xl gap-4 overflow-auto border-border/80">
            <CardHeader className="pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {COMPENDIUM_CATEGORY_LABELS[selectedTopic.category]}
                    </Badge>
                    {selectedTopic.isModified && (
                      <Badge variant="outline">(modificado)</Badge>
                    )}
                  </div>
                  <CardTitle className="text-2xl">
                    {selectedTopic.name}
                  </CardTitle>
                  {selectedTopic.shortDescription && (
                    <CardDescription className="text-base">
                      {selectedTopic.shortDescription}
                    </CardDescription>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={closeDetails}
                  aria-label="Fechar detalhes"
                >
                  <X />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pb-6">
              {selectedTopic.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTopic.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              )}

              {selectedTopic.category === "itens" && (
                <div className="flex flex-wrap gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
                  <span>
                    <strong>Valor:</strong> {selectedTopic.gold} PO
                  </span>
                  {selectedTopic.ev !== null && (
                    <span>
                      <strong>EV:</strong> {selectedTopic.ev}
                    </span>
                  )}
                  {selectedTopic.effect && (
                    <span>
                      <strong>Efeito:</strong> {selectedTopic.effect}
                    </span>
                  )}
                </div>
              )}

              {selectedTopic.category === "monstros" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg border bg-muted/40 p-3 text-xs">
                  <div>
                    <strong>DV:</strong> {selectedTopic.level}
                  </div>
                  <div>
                    <strong>CA:</strong> {selectedTopic.ac}
                  </div>
                  <div>
                    <strong>PV:</strong> {selectedTopic.hp}
                  </div>
                  <div>
                    <strong>RM:</strong> {selectedTopic.mr}
                  </div>
                  <div>
                    <strong>JP:</strong> {selectedTopic.savingThrow}
                  </div>
                  <div>
                    <strong>Mov:</strong> {selectedTopic.movement || "-"}
                  </div>
                  <div>
                    <strong>XP:</strong> {selectedTopic.xp || "-"}
                  </div>
                  <div>
                    <strong>Qtd:</strong> {selectedTopic.quantity || "-"}
                  </div>
                </div>
              )}

              {selectedTopic.completeDescription ? (
                <div className="rounded-lg border bg-muted/20 px-4 py-3 text-sm leading-relaxed">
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
                      h2: ({ ...props }) => (
                        <h2
                          {...props}
                          className="text-lg font-bold mt-4 mb-2"
                        />
                      ),
                      p: ({ ...props }) => <p {...props} className="mb-3" />,
                      ul: ({ ...props }) => (
                        <ul
                          {...props}
                          className="list-disc pl-5 mb-3 space-y-1"
                        />
                      ),
                      table: ({ ...props }) => (
                        <div className="overflow-x-auto mb-3 rounded border">
                          <table
                            {...props}
                            className="w-full border-collapse text-left text-xs"
                          />
                        </div>
                      ),
                      th: ({ ...props }) => (
                        <th
                          {...props}
                          className="border-b bg-muted px-2 py-1 font-semibold"
                        />
                      ),
                      td: ({ ...props }) => (
                        <td {...props} className="border-b px-2 py-1" />
                      ),
                    }}
                  >
                    {selectedTopic.completeDescription}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Sem descrição detalhada cadastrada.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button className="cursor-pointer" onClick={closeDetails}>
                  Fechar e voltar ao escudo
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/compendium/${selectedTopic.id}`}>
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Abrir no Compendium
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function DmScreenFallback() {
  return (
    <div className="flex w-full flex-col gap-8 px-4 py-6 md:px-6">
      <div className="h-56 rounded-3xl border bg-muted animate-pulse" />
    </div>
  );
}

export default function DmScreen() {
  return (
    <Suspense fallback={<DmScreenFallback />}>
      <DmScreenContent />
    </Suspense>
  );
}
