"use client";

import {
  BookPlus,
  FlaskConical,
  Hammer,
  ScrollText,
  WandSparkles,
} from "lucide-react";
import { useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WorkshopDestination } from "../data/workshop-apply";
import type { WorkshopTabId } from "../domain/workshop-rules";
import { ForgeTab } from "./tabs/forge-tab";
import { MagicItemsTab } from "./tabs/magic-items-tab";
import { PotionsTab } from "./tabs/potions-tab";
import { ScrollsTab } from "./tabs/scrolls-tab";
import { SpellsTab } from "./tabs/spells-tab";

export function WorkshopContent() {
  const [activeTab, setActiveTab] = useState<WorkshopTabId>("forja");
  const [destination, setDestination] = useState<WorkshopDestination | null>(
    null,
  );
  const [deductGold, setDeductGold] = useState<boolean>(false);

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 sm:gap-5 py-2 px-0 sm:px-2 md:py-6 md:px-6 overflow-x-hidden">
      <header className="sticky top-2 z-10 page-header-bar px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="h-9 w-9 p-0 sm:h-10 sm:w-auto sm:p-4 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-base sm:text-2xl font-bold tracking-tight flex items-center gap-2 truncate">
              <Hammer className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0" />
              <span className="truncate">Oficina & Criação de Itens</span>
            </h1>
            <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
              Regras oficiais do GGC, Livro do Jogador e Monstros & Tesouros.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl min-w-0 space-y-4 [&_button[data-slot=select-trigger]_[data-slot=select-value]]:block [&_button[data-slot=select-trigger]_[data-slot=select-value]]:truncate [&_button[data-slot=select-trigger]_[data-slot=select-value]]:text-left">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as WorkshopTabId)}
          className="space-y-4 min-w-0"
        >
          <TabsList className="flex w-full justify-start overflow-x-auto sm:grid sm:grid-cols-5 h-auto gap-1 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <TabsTrigger
              value="forja"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <Hammer className="h-3.5 w-3.5" />
              Forja & Melhorias
            </TabsTrigger>
            <TabsTrigger
              value="pocoes"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Poções & Água
            </TabsTrigger>
            <TabsTrigger
              value="pergaminhos"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Pergaminhos
            </TabsTrigger>
            <TabsTrigger
              value="magicos"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <WandSparkles className="h-3.5 w-3.5" />
              Itens Mágicos
            </TabsTrigger>
            <TabsTrigger
              value="feiticos"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <BookPlus className="h-3.5 w-3.5" />
              Novos Feitiços
            </TabsTrigger>
          </TabsList>

          <TabsContent value="forja" className="mt-0">
            <ForgeTab
              destination={destination}
              onDestinationChange={setDestination}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="pocoes" className="mt-0">
            <PotionsTab
              destination={destination}
              onDestinationChange={setDestination}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="pergaminhos" className="mt-0">
            <ScrollsTab
              destination={destination}
              onDestinationChange={setDestination}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="magicos" className="mt-0">
            <MagicItemsTab
              destination={destination}
              onDestinationChange={setDestination}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="feiticos" className="mt-0">
            <SpellsTab
              destination={destination}
              onDestinationChange={setDestination}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
