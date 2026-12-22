"use client";

import { useEffect } from "react";
import { isMigrationNeeded, migrateCharacterStorageFormat } from "./migration";

/**
 * Component that handles automatic migration of localStorage format on app boot
 * Migrates from old fragmented format to new unified format
 */
export function StorageMigration() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const needsMigration = isMigrationNeeded();
    if (!needsMigration) {
      return;
    }

    try {
      const result = migrateCharacterStorageFormat();

      if (!result.success) {
        console.error(
          "[StorageMigration] Migration completed with errors:",
          result.errors,
        );
      }
    } catch (error) {
      console.error("[StorageMigration] Migration failed:", error);
    }
  }, []);

  return null;
}
