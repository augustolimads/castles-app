"use client";

import { GripVertical } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { v4 } from "uuid";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Item } from "@/modules/itens/use-items";
import { useItems } from "@/modules/itens/use-items";
import { handleInputChange } from "../../appChanges";
import {
  calculateInventoryEncumbranceTotal,
  inferEquipSlot,
} from "../../inventory-utils";
import {
  extractACFromEffect,
  extractDamageFromEffect,
  resolveSheetEntryIcon,
} from "../../item-icon";
import { getItemQualityCardVisuals } from "../../item-quality";
import { saveCharacter, useCharacterStore } from "../../stores/character";
import {
  setDeleteEquipments,
  setDeleteWeapons,
  useEquipmentsStore,
  useInventoryStore,
  useWeaponsStore,
} from "../../stores/inventory";
import { buildD20Formula, setRollDice } from "../../stores/rollDice";
import type { IEquipment, IItem, IWeapon } from "../../types";
import {
  ItemQualityBadge,
  ItemQualityThumbnail,
} from "../shared/item-quality-visuals";
import Equipment from "./equipment";
import { ItemSearchModal } from "./item-search-modal";
import {
  type SheetDetailTarget,
  SheetEntryDetailModal,
} from "./sheet-entry-detail-modal";
import Title from "./title";
import Weapon from "./weapon";

function formatBth(raw: string | number | undefined): string {
  if (raw === undefined || raw === null) return "-";
  const str = String(raw).trim();
  if (!str) return "-";
  if (str.startsWith("+") || str.startsWith("-")) return str;
  const num = Number(str);
  if (!Number.isNaN(num) && num > 0) return `+${num}`;
  return str;
}

function formatAc(raw: number | undefined): string {
  if (raw === undefined || raw === null) return "-";
  if (raw > 0) return `+${raw}`;
  return String(raw);
}

function Combat() {
  const character = useCharacterStore();
  const isMonster = character.sheetType === "monstro";
  const inventory = useInventoryStore();
  const weapons = useWeaponsStore();
  const equipments = useEquipmentsStore();
  const { items } = useItems();

  const [isEquipmentSearchOpen, setIsEquipmentSearchOpen] = useState(false);
  const [isWeaponSearchOpen, setIsWeaponSearchOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<SheetDetailTarget | null>(
    null,
  );
  const [draggedEquipmentId, setDraggedEquipmentId] = useState<string | null>(
    null,
  );
  const [draggedWeaponId, setDraggedWeaponId] = useState<string | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const equippedEquipments = useMemo(
    () =>
      inventory.items.filter(
        (entry) => entry.equipped && inferEquipSlot(entry) === "equipment",
      ),
    [inventory.items],
  );

  const equippedWeapons = useMemo(
    () =>
      inventory.items.filter(
        (entry) => entry.equipped && inferEquipSlot(entry) === "weapon",
      ),
    [inventory.items],
  );

  function handleSelectEquipment(item: Item) {
    handleInputChange();
    const created: IEquipment = {
      id: v4(),
      name: item.name,
      ac: extractACFromEffect(item.effect),
      ev: item.ev ?? 0,
      icon: item.image || item.icon || "",
      description: item.obs || item.effect || "",
    };
    useInventoryStore.getState().updateInventory({
      equipments: [...(inventory.equipments || []), created],
    });
    saveCharacter();
  }

  function handleSelectWeapon(item: Item) {
    handleInputChange();
    const created: IWeapon = {
      id: v4(),
      name: item.name,
      bth: "",
      dmg: extractDamageFromEffect(item.effect),
      ev: item.ev ?? 0,
      icon: item.image || item.icon || "",
      description: item.obs || item.effect || "",
    };
    useInventoryStore.getState().updateInventory({
      weapons: [...(inventory.weapons || []), created],
    });
    saveCharacter();
  }

  function openNewEquipmentModal() {
    setDetailTarget({
      kind: "equipment",
      isNew: true,
      entry: {
        id: v4(),
        name: "",
        ac: 0,
        ev: 0,
        icon: "",
        description: "",
      },
    });
  }

  function openNewWeaponModal() {
    setDetailTarget({
      kind: "weapon",
      isNew: true,
      entry: {
        id: v4(),
        name: "",
        bth: "",
        dmg: "",
        ev: 0,
        icon: "",
        description: "",
      },
    });
  }

  function handleSaveEquipment(updated: IEquipment, isNew?: boolean) {
    handleInputChange();
    const current = useInventoryStore.getState().equipments;
    useInventoryStore.getState().updateInventory({
      equipments: isNew
        ? [...current, updated]
        : current.map((e) => (e.id === updated.id ? updated : e)),
    });
    saveCharacter();
  }

  function handleSaveWeapon(updated: IWeapon, isNew?: boolean) {
    handleInputChange();
    const current = useInventoryStore.getState().weapons;
    useInventoryStore.getState().updateInventory({
      weapons: isNew
        ? [...current, updated]
        : current.map((w) => (w.id === updated.id ? updated : w)),
    });
    saveCharacter();
  }

  function syncEncumbranceWithItems(nextItems: IItem[]) {
    const activeChar = useCharacterStore.getState();
    const activeInv = useInventoryStore.getState();
    const nextTotal = calculateInventoryEncumbranceTotal(
      {
        weapons: activeInv.weapons,
        equipments: activeInv.equipments,
        items: nextItems,
      },
      activeChar.treasure,
    );
    if (activeChar.encumbrance.total !== nextTotal) {
      useCharacterStore.getState().updateCharacter({
        encumbrance: {
          ...activeChar.encumbrance,
          total: nextTotal,
        },
      });
    }
  }

  function handleSaveItem(updated: IItem, isNew?: boolean) {
    handleInputChange();
    const current = useInventoryStore.getState().items;
    const nextItems = isNew
      ? [...current, updated]
      : current.map((entry) => (entry.id === updated.id ? updated : entry));
    useInventoryStore.getState().updateInventory({
      items: nextItems,
    });
    syncEncumbranceWithItems(nextItems);
    saveCharacter();
  }

  function handleToggleEquip(updated: IItem) {
    handleInputChange();
    const current = useInventoryStore.getState().items;
    useInventoryStore.getState().updateInventory({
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

  function deleteEquipment(id: string) {
    handleInputChange();
    const newEquipments = useInventoryStore
      .getState()
      .equipments.filter((e) => e.id !== id);
    useInventoryStore.getState().updateInventory({
      equipments: newEquipments,
    });
    saveCharacter();
  }

  function deleteItem(id: string) {
    handleInputChange();
    const nextItems = useInventoryStore
      .getState()
      .items.filter((entry) => entry.id !== id);
    useInventoryStore.getState().updateInventory({
      items: nextItems,
    });
    syncEncumbranceWithItems(nextItems);
    saveCharacter();
  }

  function modeToggleDeleteEquipment() {
    setDeleteEquipments(!equipments.isDeleteMode);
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

  function handleEquippedItemDrop(targetId: string) {
    if (!draggedItemId || draggedItemId === targetId) return;

    const nextItems = reorderById(inventory.items, draggedItemId, targetId);
    if (nextItems === inventory.items) return;

    handleInputChange();
    useInventoryStore.getState().updateInventory({ items: nextItems });
    saveCharacter();
    setDraggedItemId(null);
  }

  function handleEquipmentDragStart(id: string) {
    setDraggedEquipmentId(id);
  }

  function handleEquipmentDrop(targetId: string) {
    if (!draggedEquipmentId || draggedEquipmentId === targetId) {
      return;
    }

    const nextEquipments = reorderById(
      inventory.equipments,
      draggedEquipmentId,
      targetId,
    );
    if (nextEquipments === inventory.equipments) {
      return;
    }

    handleInputChange();
    useInventoryStore.getState().updateInventory({
      equipments: nextEquipments,
    });
    saveCharacter();
    setDraggedEquipmentId(null);
  }

  function handleEquipmentDragEnd() {
    setDraggedEquipmentId(null);
  }

  function deleteWeapon(id: string) {
    handleInputChange();
    const newWeapons = useInventoryStore
      .getState()
      .weapons.filter((w) => w.id !== id);
    useInventoryStore.getState().updateInventory({
      weapons: newWeapons,
    });
    saveCharacter();
  }

  function modeToggleDeleteWeapon() {
    setDeleteWeapons(!weapons.isDeleteMode);
  }

  function handleWeaponDragStart(id: string) {
    setDraggedWeaponId(id);
  }

  function handleWeaponDrop(targetId: string) {
    if (!draggedWeaponId || draggedWeaponId === targetId) {
      return;
    }

    const nextWeapons = reorderById(
      inventory.weapons,
      draggedWeaponId,
      targetId,
    );
    if (nextWeapons === inventory.weapons) {
      return;
    }

    handleInputChange();
    useInventoryStore.getState().updateInventory({
      weapons: nextWeapons,
    });
    saveCharacter();
    setDraggedWeaponId(null);
  }

  function handleWeaponDragEnd() {
    setDraggedWeaponId(null);
  }

  function handleDeleteFromModal(
    kind: SheetDetailTarget["kind"],
    entryId: string,
  ) {
    if (kind === "equipment") {
      deleteEquipment(entryId);
    } else if (kind === "weapon") {
      deleteWeapon(entryId);
    } else if (kind === "item") {
      deleteItem(entryId);
    }
  }

  // Modo ficha de Personagem / NPC: Combate exibe itens equipados a partir do Inventário
  if (!isMonster) {
    return (
      <div className="overflow-hidden flex flex-col gap-2">
        <Title name="Equipamentos" />
        <div className="overflow-y-auto h-48 pt-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-left pl-9 pr-3 text-xs text-muted-foreground">
            <span className="flex-1">Nome</span>
            <span>CA</span>
          </div>
          {equippedEquipments.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6 px-3">
              Nenhum equipamento equipado. Abra um item na aba{" "}
              <strong>Inventário</strong> e clique em <strong>Equipar</strong>.
            </p>
          ) : (
            equippedEquipments.map((entry) => {
              const iconSrc = resolveSheetEntryIcon(entry, items, "equipment");
              const qualityCard = getItemQualityCardVisuals(
                entry.classification,
              );
              return (
                <div key={entry.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Mover equipamento"
                    draggable
                    onDragStart={() => setDraggedItemId(entry.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleEquippedItemDrop(entry.id);
                    }}
                    onDragEnd={() => setDraggedItemId(null)}
                    className="w-6 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/70 hover:text-foreground"
                  >
                    <GripVertical size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailTarget({ kind: "item", entry })}
                    title={
                      entry.name || "Clique para ver detalhes ou desequipar"
                    }
                    style={qualityCard.style}
                    className={cn(
                      "flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition cursor-pointer",
                      qualityCard.className,
                    )}
                  >
                    <ItemQualityThumbnail
                      src={iconSrc}
                      alt={entry.name || "Equipamento"}
                      classification={entry.classification}
                    />
                    <div className="flex-1 min-w-0 flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {entry.name || "Sem nome"}
                      </span>
                      <ItemQualityBadge classification={entry.classification} />
                    </div>
                    <Badge
                      variant="secondary"
                      className="shrink-0 text-xs font-semibold tabular-nums"
                    >
                      {formatAc(entry.customArmorClass)}
                    </Badge>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <hr />

        <Title name="Armas" />
        <div className="overflow-y-auto h-48 pt-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-left pl-9 pr-3 text-xs text-muted-foreground">
            <span className="flex-1">Nome</span>
            <span className="min-w-9 text-center">BA</span>
            <span className="min-w-11 text-center">Dano</span>
          </div>
          {equippedWeapons.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6 px-3">
              Nenhuma arma equipada. Abra uma arma na aba{" "}
              <strong>Inventário</strong> e clique em <strong>Equipar</strong>.
            </p>
          ) : (
            equippedWeapons.map((entry) => {
              const iconSrc = resolveSheetEntryIcon(entry, items, "weapon");
              const qualityCard = getItemQualityCardVisuals(
                entry.classification,
              );
              const baStr =
                entry.attackBonus !== undefined && entry.attackBonus !== null
                  ? String(entry.attackBonus)
                  : "";
              const dmgStr = entry.customDamage?.trim() ?? "";

              return (
                <div key={entry.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Mover arma"
                    draggable
                    onDragStart={() => setDraggedItemId(entry.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleEquippedItemDrop(entry.id);
                    }}
                    onDragEnd={() => setDraggedItemId(null)}
                    className="w-6 h-7 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing text-muted-foreground/70 hover:text-foreground"
                  >
                    <GripVertical size={14} />
                  </button>

                  <div
                    style={qualityCard.style}
                    className={cn(
                      "flex-1 min-w-0 flex items-center gap-2 rounded-md border bg-background/60 hover:bg-accent/60 px-2 py-1.5 text-left transition",
                      qualityCard.className,
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setDetailTarget({ kind: "item", entry })}
                      title={
                        entry.name || "Clique para ver detalhes ou desequipar"
                      }
                      className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <ItemQualityThumbnail
                        src={iconSrc}
                        alt={entry.name || "Arma"}
                        classification={entry.classification}
                      />
                      <div className="flex-1 min-w-0 flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">
                          {entry.name || "Sem nome"}
                        </span>
                        <ItemQualityBadge
                          classification={entry.classification}
                        />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setRollDice(
                          buildD20Formula(baStr),
                          `${entry.name || "Arma"} (Ataque)`,
                        )
                      }
                      title={`Rolar ataque (${buildD20Formula(baStr)})`}
                      className="cursor-pointer shrink-0"
                    >
                      <Badge
                        variant="outline"
                        className="text-xs tabular-nums min-w-9 justify-center hover:bg-primary hover:text-primary-foreground transition"
                      >
                        {formatBth(entry.attackBonus)}
                      </Badge>
                    </button>

                    <button
                      type="button"
                      disabled={!dmgStr}
                      onClick={() => {
                        if (dmgStr) {
                          setRollDice(dmgStr, `${entry.name || "Arma"} (Dano)`);
                        }
                      }}
                      title={
                        dmgStr
                          ? `Rolar dano (${dmgStr})`
                          : "Sem fórmula de dano"
                      }
                      className="cursor-pointer shrink-0 disabled:cursor-default"
                    >
                      <Badge
                        variant="secondary"
                        className="text-xs font-semibold tabular-nums whitespace-nowrap min-w-11 justify-center hover:bg-primary hover:text-primary-foreground transition"
                      >
                        {dmgStr || "-"}
                      </Badge>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <SheetEntryDetailModal
          target={detailTarget}
          catalogItems={items}
          onOpenChange={(open) => {
            if (!open) setDetailTarget(null);
          }}
          onSaveItem={handleSaveItem}
          onToggleEquip={handleToggleEquip}
          onDelete={handleDeleteFromModal}
          transferSource={
            character.id ? { kind: "sheet", sheetId: character.id } : undefined
          }
        />
      </div>
    );
  }

  // Modo ficha de Monstro: mantém adição/busca/exclusão direta de ataques e defesas
  return (
    <div className="overflow-hidden flex flex-col gap-2">
      <Title
        name="Equipamentos"
        primary={{
          title: "Novo Equipamento",
          action: openNewEquipmentModal,
        }}
        secondary={{
          title: equipments.isDeleteMode ? "voltar" : "deletar",
          action: modeToggleDeleteEquipment,
        }}
        search={{
          title: "Buscar Equipamento",
          action: () => setIsEquipmentSearchOpen(true),
        }}
      />
      <div className="overflow-y-auto h-48 pt-1 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-left pl-9 pr-3 text-xs text-muted-foreground">
          <span className="flex-1">Nome</span>
          <span>CA</span>
        </div>
        {inventory.equipments.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">
            Nenhum equipamento cadastrado.
          </p>
        ) : (
          inventory.equipments.map((data) => (
            <Equipment
              key={data.id}
              data={data}
              iconSrc={resolveSheetEntryIcon(data, items, "equipment")}
              onSelect={(entry) =>
                setDetailTarget({ kind: "equipment", entry })
              }
              deleteEquipment={deleteEquipment}
              onDragStart={handleEquipmentDragStart}
              onDrop={handleEquipmentDrop}
              onDragEnd={handleEquipmentDragEnd}
            />
          ))
        )}
      </div>
      <hr />
      <Title
        name="Armas"
        primary={{
          title: "Nova Arma",
          action: openNewWeaponModal,
        }}
        secondary={{
          title: weapons.isDeleteMode ? "voltar" : "deletar",
          action: modeToggleDeleteWeapon,
        }}
        search={{
          title: "Buscar Arma",
          action: () => setIsWeaponSearchOpen(true),
        }}
      />
      <div className="overflow-y-auto h-48 pt-1 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-left pl-9 pr-3 text-xs text-muted-foreground">
          <span className="flex-1">Nome</span>
          <span className="min-w-9 text-center">BA</span>
          <span className="min-w-11 text-center">Dano</span>
        </div>
        {inventory.weapons.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">
            Nenhuma arma cadastrada.
          </p>
        ) : (
          inventory.weapons.map((data) => (
            <Weapon
              key={data.id}
              data={data}
              iconSrc={resolveSheetEntryIcon(data, items, "weapon")}
              onSelect={(entry) => setDetailTarget({ kind: "weapon", entry })}
              deleteWeapon={deleteWeapon}
              onDragStart={handleWeaponDragStart}
              onDrop={handleWeaponDrop}
              onDragEnd={handleWeaponDragEnd}
            />
          ))
        )}
      </div>

      <ItemSearchModal
        open={isEquipmentSearchOpen}
        onOpenChange={setIsEquipmentSearchOpen}
        onSelectItem={handleSelectEquipment}
        items={items}
        typeFilter={["armadura", "elmo", "escudo"]}
        title="Buscar Equipamento"
      />

      <ItemSearchModal
        open={isWeaponSearchOpen}
        onOpenChange={setIsWeaponSearchOpen}
        onSelectItem={handleSelectWeapon}
        items={items}
        typeFilter={["arma", "distancia"]}
        title="Buscar Arma"
      />

      <SheetEntryDetailModal
        target={detailTarget}
        catalogItems={items}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        onSaveEquipment={handleSaveEquipment}
        onSaveWeapon={handleSaveWeapon}
        onDelete={handleDeleteFromModal}
      />
    </div>
  );
}

export default Combat;
