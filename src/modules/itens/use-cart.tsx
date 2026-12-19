"use client";

import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import type { ItemClassification } from "@/modules/fichas/types";

export type CartItem = {
  id: string;
  type: string;
  name: string;
  effect: string;
  gold?: number | undefined;
  ev?: number | null | undefined;
  obs: string;
  tags: string;
  proficience: string[];
  icon: string;
  image: string;
  classification?: ItemClassification;
  quantity: number;
};

export function applyPriceMultiplier(
  gold: number | undefined,
  multiplier: number,
): number {
  const base = gold || 0;
  if (!Number.isFinite(multiplier) || multiplier < 0) return base;
  return Number((base * multiplier).toFixed(2));
}

export function formatGoldAmount(value: number | undefined): string {
  const safe = Number.isFinite(value ?? Number.NaN) ? (value ?? 0) : 0;
  const rounded = Number(safe.toFixed(2));
  return String(rounded);
}

export function splitGoldCoins(totalGold: number): {
  po: number;
  pp: number;
  pc: number;
} {
  const totalCopper = Math.round(Math.max(0, totalGold) * 100);
  const po = Math.floor(totalCopper / 100);
  const pp = Math.floor((totalCopper % 100) / 10);
  const pc = totalCopper % 10;
  return { po, pp, pc };
}

type CartContextType = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  replaceCart: (newItems: CartItem[]) => void;
  priceMultiplier: number;
  setPriceMultiplier: (multiplier: number) => void;
  baseTotalGold: number;
  totalGold: number;
  totalEV: number;
  totalItems: number;
};

const PRICE_MULTIPLIER_STORAGE_KEY = "cart_price_multiplier";

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [priceMultiplier, setPriceMultiplierState] = useState<number>(1);

  // Carregar do sessionStorage ao inicializar
  useEffect(() => {
    const savedCart = sessionStorage.getItem("cart");
    if (savedCart) {
      try {
        setItems(JSON.parse(savedCart));
      } catch (error) {
        console.error("Erro ao carregar carrinho:", error);
      }
    }

    const savedMultiplier = sessionStorage.getItem(
      PRICE_MULTIPLIER_STORAGE_KEY,
    );
    if (savedMultiplier) {
      const parsed = Number.parseFloat(savedMultiplier);
      if (Number.isFinite(parsed) && parsed >= 0) {
        setPriceMultiplierState(parsed);
      }
    }
  }, []);

  // Salvar no sessionStorage sempre que items mudar
  useEffect(() => {
    sessionStorage.setItem("cart", JSON.stringify(items));
  }, [items]);

  const setPriceMultiplier = (next: number) => {
    const safe = Number.isFinite(next) && next >= 0 ? next : 1;
    setPriceMultiplierState(safe);
    try {
      sessionStorage.setItem(PRICE_MULTIPLIER_STORAGE_KEY, String(safe));
    } catch {
      // ignore storage errors
    }
  };

  const addItem = (newItem: Omit<CartItem, "quantity">) => {
    setItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.id === newItem.id);

      if (existingItem) {
        return currentItems.map((item) =>
          item.id === newItem.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [...currentItems, { ...newItem, quantity: 1 }];
    });
  };

  const removeItem = (id: string) => {
    setItems((currentItems) => currentItems.filter((item) => item.id !== id));
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(id);
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === id ? { ...item, quantity } : item,
      ),
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const replaceCart = (newItems: CartItem[]) => {
    setItems(newItems.filter((item) => item.quantity > 0));
  };

  const baseTotalGold = Number(
    items
      .reduce((sum, item) => sum + (item.gold || 0) * item.quantity, 0)
      .toFixed(2),
  );
  const totalGold = Number(
    items
      .reduce(
        (sum, item) =>
          sum +
          applyPriceMultiplier(item.gold, priceMultiplier) * item.quantity,
        0,
      )
      .toFixed(2),
  );
  const totalEV = Number(
    items
      .reduce((sum, item) => sum + (item.ev || 0) * item.quantity, 0)
      .toFixed(2),
  );
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        replaceCart,
        priceMultiplier,
        setPriceMultiplier,
        baseTotalGold,
        totalGold,
        totalEV,
        totalItems,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
