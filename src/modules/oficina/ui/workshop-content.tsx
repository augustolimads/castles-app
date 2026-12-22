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
    <div className="flex w-full flex-col gap-5 py-4 px-2 sm:px-4 md:py-6 md:px-6">
      <header className="sticky top-2 z-10 page-header-bar px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <SidebarTrigger
            variant="outline"
            size="lg"
            className="p-4 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2 truncate">
              <Hammer className="h-5 w-5 text-primary shrink-0" />
              Oficina & Criação de Itens
            </h1>
            <p className="text-xs text-muted-foreground truncate">
              Regras oficiais do Guia do Guardião do Castelo, Livro do Jogador e
              Monstros & Tesouros.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-4">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as WorkshopTabId)}
          className="space-y-4"
        >
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto gap-1 p-1">
            <TabsTrigger
              value="forja"
              className="gap-1.5 py-2 text-xs cursor-pointer"
            >
              <Hammer className="h-3.5 w-3.5" />
              Forja & Melhorias
            </TabsTrigger>
            <TabsTrigger
              value="pocoes"
              className="gap-1.5 py-2 text-xs cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Poções & Água
            </TabsTrigger>
            <TabsTrigger
              value="pergaminhos"
              className="gap-1.5 py-2 text-xs cursor-pointer"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Pergaminhos
            </TabsTrigger>
            <TabsTrigger
              value="magicos"
              className="gap-1.5 py-2 text-xs cursor-pointer"
            >
              <WandSparkles className="h-3.5 w-3.5" />
              Itens Mágicos
            </TabsTrigger>
            <TabsTrigger
              value="feiticos"
              className="gap-1.5 py-2 text-xs cursor-pointer col-span-2 sm:col-span-1"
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
