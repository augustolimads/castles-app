"use client";

import {
  ArrowDownAZ,
  ArrowUpAZ,
  Coins,
  Pencil,
  Scale,
  Shield,
} from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber } from "@/lib/utils";
import type { CompendiumListSort } from "../data/repository";
import {
  COMPENDIUM_CATEGORY_LABELS,
  type CompendiumListItem,
  resolveThumbnailSrc,
} from "../domain/types";

interface CompendiumTableProps {
  items: CompendiumListItem[];
  onOpenItem: (id: string) => void;
  onEditItem: (id: string) => void;
  canEdit: boolean;
  sort: CompendiumListSort;
  onSortChange: (sort: CompendiumListSort) => void;
}

export function CompendiumTable({
  items,
  onOpenItem,
  onEditItem,
  canEdit,
  sort,
  onSortChange,
}: CompendiumTableProps) {
  const nextNameSort: CompendiumListSort =
    sort === "name_asc" ? "name_desc" : "name_asc";
  const nextCategorySort: CompendiumListSort =
    sort === "category_asc" ? "category_desc" : "category_asc";

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-14 sm:w-16 px-2 sm:px-4">Thumb</TableHead>
            <TableHead className="px-2 sm:px-4">
              <button
                type="button"
                className="inline-flex items-center gap-1 hover:text-foreground"
                onClick={() => onSortChange(nextNameSort)}
              >
                Nome
                {sort === "name_desc" ? (
                  <ArrowDownAZ className="h-4 w-4" />
                ) : (
                  <ArrowUpAZ className="h-4 w-4" />
                )}
              </button>
            </TableHead>
            <TableHead className="w-28 sm:w-36 px-2 sm:px-4">
              <button
                type="button"
                className="inline-flex items-center gap-1 hover:text-foreground"
                onClick={() => onSortChange(nextCategorySort)}
              >
                Categoria
                {sort === "category_desc" ? (
                  <ArrowDownAZ className="h-4 w-4" />
                ) : (
                  <ArrowUpAZ className="h-4 w-4" />
                )}
              </button>
            </TableHead>
            <TableHead className="hidden md:table-cell">
              Tags / Resumo
            </TableHead>
            <TableHead className="w-12 sm:w-20 px-2 sm:px-4 text-right">
              Ações
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const thumbSrc = resolveThumbnailSrc(item.thumbnail);

            return (
              <TableRow key={item.id} className="cursor-pointer">
                <TableCell className="px-2 sm:px-4">
                  {thumbSrc ? (
                    <Image
                      src={thumbSrc}
                      alt={`Thumbnail de ${item.name}`}
                      className="h-10 w-10 rounded object-cover border"
                      width={40}
                      height={40}
                    />
                  ) : (
                    <div className="h-10 w-10 rounded border bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      -
                    </div>
                  )}
                </TableCell>
                <TableCell className="font-medium px-2 sm:px-4">
                  <button
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    className="w-full text-left space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{item.name}</span>
                      {item.isModified && (
                        <Badge variant="secondary" className="text-[11px]">
                          (modificado)
                        </Badge>
                      )}
                      {item.scope === "user" && !item.isModified && (
                        <Badge variant="outline" className="text-[11px]">
                          Pessoal
                        </Badge>
                      )}
                      {item.dmScreen && (
                        <Badge
                          variant="outline"
                          className="text-[11px] gap-1"
                          title="Exibido no Escudo do Mestre"
                        >
                          <Shield className="h-3 w-3" />
                          Escudo
                        </Badge>
                      )}
                    </div>
                    {item.shortDescription && (
                      <p className="text-xs text-muted-foreground line-clamp-1 font-normal">
                        {item.shortDescription}
                      </p>
                    )}
                  </button>
                </TableCell>
                <TableCell className="px-2 sm:px-4">
                  <button
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    className="w-full text-left"
                  >
                    <Badge variant="secondary">
                      {COMPENDIUM_CATEGORY_LABELS[item.category]}
                    </Badge>
                  </button>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    className="w-full text-left"
                  >
                    {item.category === "listas" && item.listStats ? (
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Scale className="h-3.5 w-3.5 text-muted-foreground" />
                          <strong>
                            {formatNumber(item.listStats.totalEv)}
                          </strong>{" "}
                          EV
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Coins className="h-3.5 w-3.5 text-yellow-600" />
                          <strong>
                            {formatNumber(item.listStats.totalGold)}
                          </strong>{" "}
                          PO
                        </span>
                        <span className="text-muted-foreground">
                          {item.listStats.totalItems}{" "}
                          {item.listStats.totalItems === 1 ? "item" : "itens"}
                        </span>
                      </div>
                    ) : item.category === "itens" ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{item.gold} PO</span>
                        {item.ev !== null && <span>• EV {item.ev}</span>}
                        {item.tags.length > 0 && (
                          <span className="line-clamp-1">
                            • {item.tags.join(", ")}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="line-clamp-1 text-xs text-muted-foreground">
                        {item.tags.join(", ") || "-"}
                      </div>
                    )}
                  </button>
                </TableCell>
                <TableCell className="px-2 sm:px-4 text-right">
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ${item.name}`}
                      title={
                        item.scope === "global"
                          ? "Editar (cria cópia modificada ou edita global se Admin)"
                          : "Editar"
                      }
                      onClick={(event) => {
                        event.stopPropagation();
                        onEditItem(item.id);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
