"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { v4 } from "uuid";
import type { Item as ItemType } from "@/modules/itens/use-items";
import { useItems } from "@/modules/itens/use-items";
import { handleInputChange } from "../../appChanges";
import {
  buildItemFromCatalogData,
  calculateInventoryEncumbranceTotal,
  inferEquipSlot,
} from "../../inventory-utils";
import { resolveSheetEntryIcon } from "../../item-icon";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import { useInventoryStore } from "../../stores/inventory";
import type { IItem } from "../../types";
import Item from "./item";
import { ItemSearchModal } from "./item-search-modal";
import {
  type SheetDetailTarget,
  SheetEntryDetailModal,
} from "./sheet-entry-detail-modal";
import TextInput from "./text-input";
import Title from "./title";
import ValueInput from "./value-input";

function Inventory() {
  const character = useCharacterStore();
  const updateCharacter = useCharacterStore((state) => state.updateCharacter);
  const inventory = useInventoryStore();
  const updateInventory = useInventoryStore((state) => state.updateInventory);
  const { items } = useItems();
  const router = useRouter();
  const [isItemSearchOpen, setIsItemSearchOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<SheetDetailTarget | null>(
    null,
  );
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  function handleSelectItem(item: ItemType) {
    handleInputChange();
    const created = buildItemFromCatalogData({
      name: item.name,
      type: item.type,
      effect: item.effect,
      obs: item.obs,
      ev: item.ev ?? 0,
      gold: item.gold,
      image: item.image,
      icon: item.icon,
      quantity: 1,
    });
    updateInventory({
      ...inventory,
      items: [...inventory.items, created],
    });
    saveCharacter();
  }

  // Calcular automaticamente o total de carga baseado nos itens e moedas
  // biome-ignore lint/correctness/useExhaustiveDependencies: Evitar loop infinito - não incluir character.encumbrance nas dependências
  useEffect(() => {
    if (!character.id) return;

    const total = calculateInventoryEncumbranceTotal(
      inventory,
      character.treasure,
    );

    if (character.encumbrance.total !== total) {
      updateCharacter({
        encumbrance: {
          ...character.encumbrance,
          total,
        },
      });
    }
  }, [
    inventory.items,
    inventory.equipments,
    inventory.weapons,
    character.treasure.platinum,
    character.treasure.gold,
    character.treasure.silver,
    character.treasure.copper,
    character.id,
    updateCharacter,
  ]);

  function updateTreasure(id: string, value: number) {
    if (
      id === "platinum" ||
      id === "gold" ||
      id === "silver" ||
      id === "copper"
    ) {
      updateCharacter({
        ...character,
        treasure: {
          ...character.treasure,
          [id]: value,
        },
      });
      saveCharacter();
    }
  }

  function openNewItemModal(initialName = "") {
    setDetailTarget({
      kind: "item",
      isNew: true,
      entry: {
        id: v4(),
        name: initialName.trim(),
        qtd: 1,
        description: "",
        ev: 0,
        icon: "",
        equipped: false,
        equipSlot: "equipment",
      },
    });
  }

  function handleSaveItem(updated: IItem, isNew?: boolean) {
    handleInputChange();
    const current = useInventoryStore.getState().items;
    updateInventory({
      items: isNew
        ? [...current, updated]
        : current.map((entry) => (entry.id === updated.id ? updated : entry)),
    });
    saveCharacter();
  }

  function handleToggleEquip(updated: IItem) {
    handleInputChange();
    const current = useInventoryStore.getState().items;
    updateInventory({
      items: current.map((entry) =>
        entry.id === updated.id ? updated : entry,
      ),
    });
    saveCharacter();

    const sectionLabel =
      inferEquipSlot(updated) === "weapon" ? "Armas" : "Equipamentos";
    toast.success(
      updated.equipped
        ? `"${updated.name || "Item"}" equipado em ${sectionLabel}.`
        : `"${updated.name || "Item"}" desequipado.`,
    );
  }

  function deleteItem(id: string) {
    handleInputChange();
    const nextItems = useInventoryStore
      .getState()
      .items.filter((item) => item.id !== id);
    updateInventory({
      items: nextItems,
    });
    saveCharacter();
  }

  function reorderById<T extends { id: string }>(
    list: T[],
    sourceId: string,
    targetId: string,
  ) {
    const sourceIndex = list.findIndex((item) => item.id === sourceId);
    const targetIndex = list.findIndex((item) => item.id === targetId);

    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
      return list;
    }

    const nextList = [...list];
    const [movedItem] = nextList.splice(sourceIndex, 1);
    nextList.splice(targetIndex, 0, movedItem);
    return nextList;
  }

  function handleItemDragStart(id: string) {
    setDraggedItemId(id);
  }

  function handleItemDrop(targetId: string) {
    if (!draggedItemId || draggedItemId === targetId) {
      return;
    }

    const nextItems = reorderById(inventory.items, draggedItemId, targetId);
    if (nextItems === inventory.items) {
      return;
    }

    handleInputChange();
    updateInventory({
      ...inventory,
      items: nextItems,
    });
    saveCharacter();
    setDraggedItemId(null);
  }

  function handleItemDragEnd() {
    setDraggedItemId(null);
  }

  return (
    <div
      id="Inventory"
      className="flex flex-col gap-4 h-full pb-12 justify-between"
    >
      <div className="flex flex-col gap-2 flex-1">
        <Title
          name="Itens"
          cart={
            character.id
              ? {
                  title: "Comprar para este personagem",
                  action: () =>
                    router.push(`/itens?characterId=${character.id}`),
                }
              : undefined
          }
          search={{
            title: "Buscar ou criar item",
            action: () => setIsItemSearchOpen(true),
          }}
        />
        <div className="flex flex-col gap-1.5 overflow-y-auto h-88 pt-1">
          <div className="flex items-center gap-2 text-left pl-16 pr-3 text-xs text-muted-foreground">
            <span className="min-w-8 text-center">Qtd</span>
            <span className="flex-1">Nome</span>
          </div>

          {inventory.items.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">
              Nenhum item cadastrado. Use a busca para adicionar itens ou criar
              um item personalizado.
            </p>
          ) : (
            inventory.items.map((data) => (
              <Item
                key={data.id}
                data={data}
                iconSrc={resolveSheetEntryIcon(
                  data,
                  items,
                  inferEquipSlot(data),
                )}
                onSelect={(entry) => setDetailTarget({ kind: "item", entry })}
                onDragStart={handleItemDragStart}
                onDrop={handleItemDrop}
                onDragEnd={handleItemDragEnd}
              />
            ))
          )}
        </div>
      </div>
      <hr />
      <div className="grid grid-cols-2 gap-4">
        <div id="treasure">
          <Title name="Tesouro" />
          <div className="flex flex-col gap-2">
            <ValueInput
              id="platinum"
              label="Platina"
              placeholder="Platina"
              value={character.treasure.platinum}
              updateValue={updateTreasure}
            />
            <ValueInput
              id="gold"
              label="Ouro"
              placeholder="Ouro"
              value={character.treasure.gold}
              updateValue={updateTreasure}
            />
            <ValueInput
              id="silver"
              label="Prata"
              placeholder="Prata"
              value={character.treasure.silver}
              updateValue={updateTreasure}
            />
            <ValueInput
              id="copper"
              label="Cobre"
              placeholder="Cobre"
              value={character.treasure.copper}
              updateValue={updateTreasure}
            />
          </div>
        </div>
        <div id="encumbrance">
          <Title name="Carga" />
          <div className="grid grid-cols-3 gap-4 mb-4">
            <TextInput
              id="total"
              name="Atual"
              isNumber
              disabled
              value={character.encumbrance.total}
              updateInput={() => {}}
            />
            <TextInput
              id="rating"
              name="Pesado"
              isNumber
              disabled
              value={character.encumbrance.rating}
              updateInput={() => {}}
            />
            <TextInput
              id="enc3x"
              name="Sobrec."
              isNumber
              disabled
              value={character.encumbrance.enc3x}
              updateInput={() => {}}
            />
          </div>
          <div className="text-left text-xs flex flex-col gap-1">
            <p>
              <span className="font-bold">Moedas:</span> 160 moedas = 1 EV
            </p>
            <p>
              <span className="font-bold">Pesado:</span> ND+2 DES, movimento
              -10ft (-3m)
            </p>
            <p>
              <span className="font-bold">Muito Sobrecarregado:</span> ND DES
              falha, CA perde DES
            </p>
          </div>
        </div>
      </div>

      <ItemSearchModal
        open={isItemSearchOpen}
        onOpenChange={setIsItemSearchOpen}
        onSelectItem={handleSelectItem}
        onCreateCustomItem={(initialName) => {
          setIsItemSearchOpen(false);
          openNewItemModal(initialName);
        }}
        items={items}
        title="Buscar Item"
      />

      <SheetEntryDetailModal
        target={detailTarget}
        catalogItems={items}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        onSaveItem={handleSaveItem}
        onToggleEquip={handleToggleEquip}
        onDelete={(_kind, entryId) => deleteItem(entryId)}
        transferSource={
          character.id ? { kind: "sheet", sheetId: character.id } : undefined
        }
      />
    </div>
  );
}

export default Inventory;
