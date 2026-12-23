"use client";

import {
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { syncBoardsToFirebase, useBoardStore } from "../data/board-store";
import type { BoardDocument, BoardSort } from "../domain/types";

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export function BoardListContent() {
  const router = useRouter();
  const boardsRecord = useBoardStore((s) => s.boards);
  const hasUnsyncedChanges = useBoardStore((s) => s.hasUnsyncedChanges);
  const createBoard = useBoardStore((s) => s.createBoard);
  const updateBoardMeta = useBoardStore((s) => s.updateBoardMeta);
  const duplicateBoard = useBoardStore((s) => s.duplicateBoard);
  const deleteBoard = useBoardStore((s) => s.deleteBoard);
  const importBoard = useBoardStore((s) => s.importBoard);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncClick = async () => {
    setIsSyncing(true);
    try {
      await syncBoardsToFirebase();
      toast.success("Quadros sincronizados com o Firebase!");
    } catch {
      toast.error("Não foi possível sincronizar agora.");
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    return () => {
      if (useBoardStore.getState().hasUnsyncedChanges) {
        void syncBoardsToFirebase();
      }
    };
  }, []);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<BoardSort>("updated_desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState<BoardDocument | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");

  const boards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = Object.values(boardsRecord).filter((b) => {
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sort === "title_asc") return a.title.localeCompare(b.title, "pt-BR");
      if (sort === "title_desc") return b.title.localeCompare(a.title, "pt-BR");
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return list;
  }, [boardsRecord, search, sort]);

  const openCreate = () => {
    setEditingBoard(null);
    setFormTitle("");
    setFormDesc("");
    setModalOpen(true);
  };

  const openEdit = (board: BoardDocument) => {
    setEditingBoard(board);
    setFormTitle(board.title);
    setFormDesc(board.description);
    setModalOpen(true);
  };

  const handleSubmit = () => {
    const cleanTitle = formTitle.trim();
    if (!cleanTitle) {
      toast.error("Informe um nome para o quadro.");
      return;
    }

    if (editingBoard) {
      updateBoardMeta(editingBoard.id, {
        title: cleanTitle,
        description: formDesc,
      });
      toast.success("Quadro atualizado.");
      setModalOpen(false);
      return;
    }

    const created = createBoard({
      title: cleanTitle,
      description: formDesc,
    });
    setModalOpen(false);
    toast.success(`Quadro "${created.title}" criado!`);
    router.push(`/board/${created.id}`);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BoardDocument>;
      const created = importBoard(parsed);
      toast.success(`Quadro "${created.title}" importado!`);
      router.push(`/board/${created.id}`);
    } catch {
      toast.error("Arquivo JSON inválido para quadro.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 py-4 px-2 sm:px-4 md:py-6 md:px-6">
      <header className="sticky top-2 z-10 page-header-bar px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="p-4 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight flex items-center gap-2 truncate">
              <LayoutDashboard className="h-5 w-5 text-primary shrink-0" />
              <span className="truncate">Board (Quadros Interativos)</span>
            </h1>
            <p className="text-xs text-muted-foreground truncate">
              Desenhe, organize post-its, conecte ideias e fixe cards de Fichas,
              Compendium e Wiki.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant={hasUnsyncedChanges ? "secondary" : "outline"}
            size="sm"
            disabled={isSyncing}
            onClick={() => void handleSyncClick()}
            className="gap-1.5 cursor-pointer"
            title="Sincronizar quadros com a nuvem"
          >
            {isSyncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : hasUnsyncedChanges ? (
              <CloudUpload className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <Check className="h-4 w-4 text-emerald-500" />
            )}
            <span className="hidden sm:inline">
              {isSyncing
                ? "Sincronizando..."
                : hasUnsyncedChanges
                  ? "Sincronizar"
                  : "Sincronizado"}
            </span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Importar JSON</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openCreate}
            className="gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Novo Quadro
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-4">
        {/* Filtros */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar quadros por nome ou descrição..."
              className="pl-9 text-xs sm:text-sm"
            />
          </div>
          <Select value={sort} onValueChange={(v) => setSort(v as BoardSort)}>
            <SelectTrigger className="w-full sm:w-52 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated_desc">Mais recentes</SelectItem>
              <SelectItem value="title_asc">Nome (A–Z)</SelectItem>
              <SelectItem value="title_desc">Nome (Z–A)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Lista de Quadros */}
        {boards.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-14 text-center space-y-3">
              <LayoutDashboard className="h-10 w-10 text-muted-foreground opacity-50" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold">
                  Nenhum quadro criado ainda
                </h2>
                <p className="text-xs text-muted-foreground max-w-md">
                  Crie seu primeiro quadro infinito para mapear intrigas de
                  facções, rascunhar encontros, colar post-its e conectar Fichas
                  e itens do Compendium.
                </p>
              </div>
              <Button onClick={openCreate} className="gap-1.5 cursor-pointer">
                <Plus className="h-4 w-4" />
                Criar Primeiro Quadro
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {boards.map((board) => (
              <Card
                key={board.id}
                className="flex flex-col justify-between transition-all hover:border-amber-500/50 hover:shadow-md"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/board/${board.id}`}
                      className="min-w-0 flex-1 group"
                    >
                      <CardTitle className="text-base truncate group-hover:text-primary transition-colors">
                        {board.title}
                      </CardTitle>
                    </Link>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 cursor-pointer"
                        title="Editar nome/descrição"
                        onClick={() => openEdit(board)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 cursor-pointer"
                        title="Duplicar quadro"
                        onClick={() => {
                          const copy = duplicateBoard(board.id);
                          if (copy) toast.success(`"${copy.title}" duplicado.`);
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                        title="Excluir quadro"
                        onClick={() => {
                          deleteBoard(board.id);
                          toast.success(`Quadro "${board.title}" removido.`);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <CardDescription className="text-xs line-clamp-2 min-h-[2rem]">
                    {board.description || "Quadro de rascunhos e conexões"}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pb-3">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      variant="secondary"
                      className="text-[11px] font-mono"
                    >
                      {board.items.length}{" "}
                      {board.items.length === 1 ? "elemento" : "elementos"}
                    </Badge>
                    <Badge variant="outline" className="text-[11px] font-mono">
                      {board.connectors.length}{" "}
                      {board.connectors.length === 1 ? "conexão" : "conexões"}
                    </Badge>
                    {board.strokes.length > 0 && (
                      <Badge
                        variant="outline"
                        className="text-[11px] font-mono"
                      >
                        {board.strokes.length} traços
                      </Badge>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="pt-2 border-t flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    Atualizado em {formatShortDate(board.updatedAt)}
                  </span>
                  <Button
                    asChild
                    size="sm"
                    variant="secondary"
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Link href={`/board/${board.id}`}>
                      <ExternalLink className="h-3.5 w-3.5" />
                      Abrir Quadro
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Modal Criar / Editar Quadro */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingBoard ? "Editar Quadro" : "Novo Quadro"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Use quadros separados para campanhas, mapas mentais de facções ou
              planejamento de sessões.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Nome do Quadro</Label>
              <Input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex.: Teia de Intrigas — Cidade de Petersboro"
                className="text-xs"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSubmit();
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Descrição (opcional)</Label>
              <Textarea
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Notas sobre o propósito deste quadro..."
                className="text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              className="cursor-pointer"
            >
              {editingBoard ? "Salvar" : "Criar e Abrir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
