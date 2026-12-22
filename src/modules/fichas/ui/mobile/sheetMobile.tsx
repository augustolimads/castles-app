"use client";

import { useState } from "react";
import Inventory from "../desktop/inventory";
import Abilities from "../shared/abilities";
import { ConditionsBar } from "../shared/conditions-bar";
import Notes from "../shared/notes";
import Spells from "../shared/spells";
import Attributes from "./attributes";
import Derivated from "./derivated";
import { GroupNavigationFooter } from "./group-navigation-footer";
import Header from "./header";
import Hp from "./hp";
import TabsMobile from "./tabs-mobile";

interface SheetMobileProps {
  currentSheetId: string;
}

function SheetMobile({ currentSheetId }: SheetMobileProps) {
  const [selectedTab, setSelectedTab] = useState("inventory");

  return (
    <div className="flex flex-col gap-2 min-w-0 w-full">
      <div
        id="sheet-fixed"
        className="flex flex-col gap-2 sticky top-0 z-10 -mx-4 md:-mx-10 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/90 py-1.5 px-2 sm:px-4 border-b border-border/50"
      >
        <Header />
        <Attributes />
        <Derivated />
        <Hp />
        <ConditionsBar />
        <TabsMobile selectedTab={selectedTab} setSelectedTab={setSelectedTab} />
      </div>
      <div
        id="sheet-scrollable"
        className="flex flex-col gap-2 pt-1 min-w-0 w-full"
        style={{ paddingBottom: "calc(11rem + env(safe-area-inset-bottom))" }}
      >
        {selectedTab === "inventory" && (
          <section id="inventory" className="min-w-0 w-full">
            <Inventory />
          </section>
        )}
        {selectedTab === "abilities" && (
          <section id="abilities" className="min-w-0 w-full">
            <Abilities />
          </section>
        )}
        {selectedTab === "spells" && (
          <section id="spells" className="px-2 min-w-0 w-full">
            <Spells />
          </section>
        )}
        {selectedTab === "notes" && (
          <section id="notes" className="min-w-0 w-full">
            <Notes />
          </section>
        )}
      </div>

      <GroupNavigationFooter currentSheetId={currentSheetId} />
    </div>
  );
}

export default SheetMobile;
