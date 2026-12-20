"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { syncedStorage } from "@/lib/sync/zustand-synced-storage";

interface ConfigStore {
  discordWebhook: string;
  setDiscordWebhook: (webhook: string) => void;
  enableSecondaryAttributes: boolean;
  setEnableSecondaryAttributes: (enabled: boolean) => void;
  enableTaleSpireSymbiote: boolean;
  setEnableTaleSpireSymbiote: (enabled: boolean) => void;
  showObsidianMarkdown: boolean;
  setShowObsidianMarkdown: (enabled: boolean) => void;
  defaultShopListTag: string;
  setDefaultShopListTag: (listTag: string) => void;
}

export const useConfig = create<ConfigStore>()(
  persist(
    (set) => ({
      discordWebhook: "",
      setDiscordWebhook: (webhook: string) => set({ discordWebhook: webhook }),
      enableSecondaryAttributes: false,
      setEnableSecondaryAttributes: (enabled: boolean) =>
        set({ enableSecondaryAttributes: enabled }),
      enableTaleSpireSymbiote: false,
      setEnableTaleSpireSymbiote: (enabled: boolean) =>
        set({ enableTaleSpireSymbiote: enabled }),
      showObsidianMarkdown: false,
      setShowObsidianMarkdown: (enabled: boolean) =>
        set({ showObsidianMarkdown: enabled }),
      defaultShopListTag: "",
      setDefaultShopListTag: (listTag: string) =>
        set({ defaultShopListTag: listTag }),
    }),
    {
      name: "app-config", // nome da chave no localStorage
      storage: syncedStorage(), // Usa storage sincronizado
    },
  ),
);

if (typeof window !== "undefined") {
  const globalWindow = window as typeof window & {
    __appConfigStorageListener?: boolean;
  };
  if (!globalWindow.__appConfigStorageListener) {
    globalWindow.__appConfigStorageListener = true;
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === "app-config") {
        void useConfig.persist.rehydrate();
      }
    });
  }
}
