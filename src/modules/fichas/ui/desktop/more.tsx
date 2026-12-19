import { useMemo, useState } from "react";
import Abilities from "../shared/abilities";
import Notes from "../shared/notes";
import Spells from "../shared/spells";
import Inventory from "./inventory";
import Tabs from "./tabs";

function More() {
  const [selectedId, setSelectedId] = useState<string | null>("inventory");

  const tabs = useMemo(
    () => [
      {
        id: "inventory",
        name: "Inventário",
      },
      {
        id: "abilities",
        name: "Habilidades",
      },
      {
        id: "spells",
        name: "Feitiços",
      },
      {
        id: "notes",
        name: "Notas",
      },
    ],
    [],
  );

  function handleSelected(id: string) {
    setSelectedId(id);
  }

  return (
    <div id="More" className="card overflow-hidden h-full flex flex-col pb-3!">
      <Tabs
        tabs={tabs}
        selectedId={selectedId}
        handleSelected={handleSelected}
      />
      <div className="flex-1 min-h-0">
        {selectedId === "inventory" && <Inventory />}
        {selectedId === "abilities" && <Abilities />}
        {selectedId === "spells" && <Spells />}
        {selectedId === "notes" && <Notes />}
      </div>
    </div>
  );
}

export default More;
