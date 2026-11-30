"use client";

import { useState } from "react";
import { v4 } from "uuid";
import type { Item } from "@/modules/itens/use-items";
import { useItems } from "@/modules/itens/use-items";
import { handleInputChange } from "../../appChanges";
import {
  extractACFromEffect,
  extractDamageFromEffect,
  resolveSheetEntryIcon,
} from "../../item-icon";
import { saveCharacter } from "../../stores/character";
import {
  setDeleteEquipments,
  setDeleteWeapons,
  useEquipmentsStore,
  useInventoryStore,
  useWeaponsStore,
} from "../../stores/inventory";
import type { IEquipment, IWeapon } from "../../types";
import Equipment from "./equipment";
import { ItemSearchModal } from "./item-search-modal";
import {
  type SheetDetailTarget,
  SheetEntryDetailModal,
} from "./sheet-entry-detail-modal";
import Title from "./title";
import Weapon from "./weapon";

function Combat() {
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
    }
  }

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
