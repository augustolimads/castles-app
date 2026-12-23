"use client";

import { BookOpen, Shield, Swords, UserCheck, Users } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WorkshopDestination } from "@/modules/oficina/data/workshop-apply";
import { useHirelings } from "../data/use-hirelings";
import type { HirelingsTabId } from "../domain/hireling-rules";
import { AdeptsSagesTab } from "./tabs/adepts-sages-tab";
import { HenchmenTab } from "./tabs/henchmen-tab";
import { MercenariesTab } from "./tabs/mercenaries-tab";
import { RosterTab } from "./tabs/roster-tab";

export function HirelingsContent() {
  const [activeTab, setActiveTab] = useState<HirelingsTabId>("adeptos");
  const [groupId, setGroupId] = useState<string>("");
  const [payer, setPayer] = useState<WorkshopDestination | null>(null);
  const [deductGold, setDeductGold] = useState<boolean>(false);
  const { hirelings } = useHirelings();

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
              <UserCheck className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0" />
              <span className="truncate">Contratados</span>
            </h1>
            <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
              Adeptos, sábios, capangas e mercenários (GGC Cap. 4).
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl min-w-0 space-y-4 [&_button[data-slot=select-trigger]_[data-slot=select-value]]:block [&_button[data-slot=select-trigger]_[data-slot=select-value]]:truncate [&_button[data-slot=select-trigger]_[data-slot=select-value]]:text-left">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as HirelingsTabId)}
          className="space-y-4 min-w-0"
        >
          <TabsList className="flex w-full justify-start overflow-x-auto sm:grid sm:grid-cols-4 h-auto gap-1 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <TabsTrigger
              value="adeptos"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Adeptos & Sábios
            </TabsTrigger>
            <TabsTrigger
              value="capangas"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5" />
              Capangas
            </TabsTrigger>
            <TabsTrigger
              value="mercenarios"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5" />
              Mercenários
            </TabsTrigger>
            <TabsTrigger
              value="contratados"
              className="gap-1.5 py-2 px-3 sm:px-2 text-xs shrink-0 flex-none sm:flex-1 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              Meus Contratados
              {hirelings.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-0.5 h-4 min-w-4 px-1 text-[10px] font-mono"
                >
                  {hirelings.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="adeptos" className="mt-0">
            <AdeptsSagesTab
              groupId={groupId}
              onGroupIdChange={setGroupId}
              payer={payer}
              onPayerChange={setPayer}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="capangas" className="mt-0">
            <HenchmenTab
              groupId={groupId}
              onGroupIdChange={setGroupId}
              payer={payer}
              onPayerChange={setPayer}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="mercenarios" className="mt-0">
            <MercenariesTab
              groupId={groupId}
              onGroupIdChange={setGroupId}
              payer={payer}
              onPayerChange={setPayer}
              deductGold={deductGold}
              onDeductGoldChange={setDeductGold}
            />
          </TabsContent>

          <TabsContent value="contratados" className="mt-0">
            <RosterTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
