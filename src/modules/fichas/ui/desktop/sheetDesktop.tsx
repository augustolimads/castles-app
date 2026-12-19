import AttributeList from "@/modules/fichas/ui/desktop/attribute-list";
import CharacterName from "@/modules/fichas/ui/desktop/character-name";
import Conditions from "@/modules/fichas/ui/desktop/conditions";
import Info from "@/modules/fichas/ui/desktop/info";
import More from "@/modules/fichas/ui/desktop/more";
import Portrait from "@/modules/fichas/ui/desktop/portrait";
import StatList from "@/modules/fichas/ui/desktop/stat-list";
import { GroupNavigationFooter } from "@/modules/fichas/ui/mobile/group-navigation-footer";

interface SheetDesktopProps {
  currentSheetId: string;
}

function SheetDesktop({ currentSheetId }: SheetDesktopProps) {
  return (
    <main className="pb-20">
      <div
        id="Grid"
        className="max-w-300 w-full m-auto px-2 md:px-4 pt-2 md:pt-4 space-y-4"
      >
        {/* Linha superior: Nome/Classe + Informações */}
        <div className="grid grid-cols-1 md:grid-cols-10 gap-3 items-stretch">
          <div id="characterName" className="md:col-span-5 self-center">
            <CharacterName />
          </div>
          <div className="md:col-span-5 card py-3!">
            <Info />
          </div>
        </div>

        {/* Corpo principal: Atributos | Stats + Retrato + Condições | Abas ampliadas */}
        <div className="grid grid-cols-1 md:grid-cols-10 gap-3 items-stretch">
          <div
            id="attributes"
            className="md:col-span-2 lg:col-span-1 flex flex-col justify-between"
          >
            <AttributeList />
          </div>

          <div className="md:col-span-3 lg:col-span-3 flex flex-col gap-4 min-w-0">
            <StatList />
            <Portrait />
            <div className="flex-1">
              <Conditions />
            </div>
          </div>

          <div className="md:col-span-5 lg:col-span-6 min-w-0">
            <More />
          </div>
        </div>
      </div>

      <GroupNavigationFooter currentSheetId={currentSheetId} />
    </main>
  );
}

export default SheetDesktop;
