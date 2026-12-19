"use client";

import { Filter, Plus, Search, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CompendiumSyncBadge } from "./compendium-sync-badge";

interface HeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  onOpenFilters: () => void;
  onOpenImportMonsters?: () => void;
  onCreate: () => void;
  canCreate: boolean;
}

export function Header({
  search,
  onSearchChange,
  onOpenFilters,
  onOpenImportMonsters,
  onCreate,
  canCreate,
}: HeaderProps) {
  const [localSearch, setLocalSearch] = useState(search);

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

  return (
    <header className="sticky top-2 left-0 right-0 bg-secondary py-2 px-2 border rounded-lg flex flex-col gap-2 z-10">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 md:gap-4 flex-1">
          <SidebarTrigger variant="outline" size="lg" className="p-4" />

          <div className="relative w-full lg:max-w-md">
            <Search
              className="absolute top-2.5 left-2 pointer-events-none text-muted-foreground"
              size={18}
            />
            <Input
              name="search"
              className="w-full pl-8 bg-white dark:bg-background"
              placeholder="Buscar por nome, subtítulo ou tag"
              value={localSearch}
              onChange={(event) => setLocalSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CompendiumSyncBadge />
          <Button variant="outline" onClick={onOpenFilters}>
            <Filter className="mr-2 h-4 w-4" />
            Filtros
          </Button>
          {canCreate && onOpenImportMonsters && (
            <Button
              variant="outline"
              onClick={onOpenImportMonsters}
              className="cursor-pointer"
              title="Importar registros em lote via JSON (Monstros e Feitiços)"
            >
              <Upload className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Importar JSON</span>
            </Button>
          )}
          {canCreate && (
            <Button onClick={onCreate} className="cursor-pointer">
              <Plus className="mr-2 h-4 w-4" />
              Novo
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
