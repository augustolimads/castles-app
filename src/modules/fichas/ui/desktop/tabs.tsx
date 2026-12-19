import { Backpack, NotebookText, Sprout, Wand } from "lucide-react";

interface Tab {
  id: string;
  name: string;
}

interface TabsProps {
  tabs: Tab[];
  selectedId: string | null;
  handleSelected: (id: string) => void;
}

const tabIcons: Record<string, typeof Backpack> = {
  inventory: Backpack,
  abilities: Sprout,
  spells: Wand,
  notes: NotebookText,
};

function Tabs({ tabs, selectedId, handleSelected }: TabsProps) {
  return (
    <div className="flex justify-between -mt-1 -mx-3 mb-2 border-b border-border/60">
      {tabs.map((tab) => {
        const Icon = tabIcons[tab.id] ?? Backpack;

        return (
          <button
            key={tab.id}
            type="button"
            className={`flex flex-1 items-center justify-center gap-1.5 py-2 px-2 text-sm transition-colors cursor-pointer ${selectedId === tab.id ? "tab-selected" : "text-muted-foreground hover:text-foreground hover:bg-accent/40"}`}
            onClick={() => handleSelected(tab.id)}
            aria-label={tab.name}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">{tab.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
