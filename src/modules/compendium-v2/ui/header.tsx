"use client";

import {
  AlertCircle,
  Check,
  CloudOff,
  CloudUpload,
  Filter,
  Loader2,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useCompendiumStore } from "../data/compendium-store";

interface HeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  onOpenFilters: () => void;
  onOpenImportMonsters?: () => void;
  onCreate: () => void;
  canCreate: boolean;
  activeFilterCount?: number;
}

export function Header({
  search,
  onSearchChange,
  onOpenFilters,
  onOpenImportMonsters,
  onCreate,
  canCreate,
  activeFilterCount = 0,
}: HeaderProps) {
  const [localSearch, setLocalSearch] = useState(search);

  const syncStatus = useCompendiumStore((state) => state.syncStatus);
  const pendingCount = useCompendiumStore((state) => state.pendingOps.length);
  const syncNow = useCompendiumStore((state) => state.syncNow);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (localSearch !== search) {
        onSearchChange(localSearch);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [localSearch, onSearchChange, search]);

  const isSyncing = syncStatus === "syncing";

  let syncIcon = <RefreshCw className="h-4 w-4 text-muted-foreground" />;
  let syncLabel = "Sincronizar";
  let statusDotClass: string | null = null;

  if (syncStatus === "syncing") {
    syncIcon = <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
    syncLabel =
      pendingCount > 0 ? `Salvando (${pendingCount})...` : "Sincronizando...";
    statusDotClass = "bg-blue-500";
  } else if (syncStatus === "offline") {
    syncIcon = <CloudOff className="h-4 w-4 text-muted-foreground" />;
    syncLabel =
      pendingCount > 0 ? `Offline (${pendingCount} local)` : "Offline (local)";
    statusDotClass = "bg-muted-foreground";
  } else if (syncStatus === "error") {
    syncIcon = <AlertCircle className="h-4 w-4 text-destructive" />;
    syncLabel = "Tentar sincronizar";
    statusDotClass = "bg-destructive";
  } else if (pendingCount > 0 || syncStatus === "pending") {
    syncIcon = <CloudUpload className="h-4 w-4 text-amber-500" />;
    syncLabel =
      pendingCount === 1
        ? "Sincronizar (1 pendente)"
        : `Sincronizar (${pendingCount} pendentes)`;
    statusDotClass = "bg-amber-500";
  } else if (syncStatus === "synced") {
    syncIcon = <Check className="h-4 w-4 text-emerald-600" />;
    syncLabel = "Salvo na nuvem • Atualizar";
  }

  return (
    <header className="sticky top-2 left-0 right-0 bg-secondary py-2 px-2 border rounded-lg flex flex-col gap-2 z-10 min-w-0">
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4 flex-1 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="p-4 shrink-0"
          />

          <div className="relative flex-1 min-w-0 lg:max-w-md">
            <Search
              className="absolute top-2.5 left-2 pointer-events-none text-muted-foreground"
              size={18}
            />
            <Input
              name="search"
              className="w-full pl-8 bg-white dark:bg-background"
              placeholder="Buscar no compendium..."
              value={localSearch}
              onChange={(event) => setLocalSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={onOpenFilters}
            className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
            title="Filtros"
            aria-label="Filtros"
          >
            <Filter className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Filtros</span>
            {activeFilterCount > 0 && (
              <Badge
                variant="secondary"
                className="h-5 min-w-5 px-1 text-[11px] tabular-nums"
              >
                {activeFilterCount}
              </Badge>
            )}
          </Button>

          {canCreate && (
            <Button
              type="button"
              onClick={onCreate}
              className="cursor-pointer px-2.5 sm:px-3 gap-1.5"
              title="Novo registro"
              aria-label="Novo registro"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Novo</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="relative cursor-pointer"
                title="Mais ações"
                aria-label="Mais ações"
              >
                <MoreVertical className="h-4 w-4" />
                {statusDotClass && (
                  <span
                    className={cn(
                      "absolute top-1.5 right-1.5 h-2 w-2 rounded-full",
                      statusDotClass,
                    )}
                  />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem
                disabled={isSyncing}
                onSelect={() => {
                  void syncNow({ forcePull: true });
                }}
                className="cursor-pointer gap-2"
              >
                {syncIcon}
                <span>{syncLabel}</span>
              </DropdownMenuItem>
              {canCreate && onOpenImportMonsters && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={onOpenImportMonsters}
                    className="cursor-pointer gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Importar JSON</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
