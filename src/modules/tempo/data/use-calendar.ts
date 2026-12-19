"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { v4 } from "uuid";
import { syncedLocalStorage } from "@/lib/sync";
import {
  advanceDate,
  clampDateToConfig,
  getDateKey,
  getSafeMonths,
} from "../domain/calendar-math";
import {
  createCalendarFromPreset,
  createDefaultCalendarStore,
} from "../domain/presets";
import type {
  CalendarConfig,
  CalendarDate,
  CalendarNote,
  CalendarPresetId,
  CalendarStoreState,
  SavedCalendar,
} from "../domain/types";

const CALENDAR_STORAGE_KEY = "tempo_calendar";

function sanitizeConfig(
  raw: Partial<CalendarConfig> | undefined,
): CalendarConfig {
  const fallback = createDefaultCalendarStore().calendars[0].config;
  if (!raw || typeof raw !== "object") return fallback;

  const months =
    Array.isArray(raw.months) && raw.months.length > 0
      ? raw.months.map((m, i) => ({
          id: typeof m?.id === "string" && m.id ? m.id : `m-${i + 1}`,
          name:
            typeof m?.name === "string" && m.name.trim()
              ? m.name.trim()
              : `Mês ${i + 1}`,
          days: Math.max(1, Math.floor(Number(m?.days) || 30)),
          intercalary: Boolean(m?.intercalary),
        }))
      : fallback.months;

  const weekdays = Array.isArray(raw.weekdays)
    ? raw.weekdays.map((w, i) => ({
        id: typeof w?.id === "string" && w.id ? w.id : `w-${i + 1}`,
        name:
          typeof w?.name === "string" && w.name.trim()
            ? w.name.trim()
            : `Dia ${i + 1}`,
        abbreviation:
          typeof w?.abbreviation === "string" && w.abbreviation.trim()
            ? w.abbreviation.trim()
            : (w?.name || `D${i + 1}`).slice(0, 2),
      }))
    : fallback.weekdays;

  const seasons = Array.isArray(raw.seasons)
    ? raw.seasons.map((s, i) => ({
        id: typeof s?.id === "string" && s.id ? s.id : `s-${i + 1}`,
        name:
          typeof s?.name === "string" && s.name.trim()
            ? s.name.trim()
            : `Estação ${i + 1}`,
        startMonthIndex: Math.min(
          months.length - 1,
          Math.max(0, Math.floor(Number(s?.startMonthIndex) || 0)),
        ),
        startDay: Math.max(1, Math.floor(Number(s?.startDay) || 1)),
        sunrise:
          typeof s?.sunrise === "string" && s.sunrise.trim()
            ? s.sunrise.trim()
            : "06:00",
        sunset:
          typeof s?.sunset === "string" && s.sunset.trim()
            ? s.sunset.trim()
            : "18:00",
        icon: s?.icon ?? "spring",
        color:
          typeof s?.color === "string" && s.color.trim()
            ? s.color.trim()
            : "#4ade80",
      }))
    : fallback.seasons;

  const safeStartWeekday =
    weekdays.length > 0
      ? Math.min(
          weekdays.length - 1,
          Math.max(0, Math.floor(Number(raw.startingWeekdayIndex) || 0)),
        )
      : 0;

  return {
    name:
      typeof raw.name === "string" && raw.name.trim()
        ? raw.name.trim()
        : fallback.name,
    yearPrefix: typeof raw.yearPrefix === "string" ? raw.yearPrefix : "",
    yearSuffix: typeof raw.yearSuffix === "string" ? raw.yearSuffix : "",
    showWeekdayHeadings:
      typeof raw.showWeekdayHeadings === "boolean"
        ? raw.showWeekdayHeadings
        : true,
    startingWeekdayIndex: safeStartWeekday,
    months,
    weekdays,
    seasons,
  };
}

function sanitizeSavedCalendar(raw: unknown): SavedCalendar | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<SavedCalendar>;
  const config = sanitizeConfig(obj.config);
  const currentDate = clampDateToConfig(
    config,
    obj.currentDate ?? { year: 1, monthIndex: 0, day: 1 },
  );

  const notesByDate: Record<string, CalendarNote[]> = {};
  if (obj.notesByDate && typeof obj.notesByDate === "object") {
    for (const [key, list] of Object.entries(obj.notesByDate)) {
      if (!Array.isArray(list)) continue;
      const validNotes = list
        .filter((n): n is CalendarNote => Boolean(n && typeof n === "object"))
        .map((n) => ({
          id: typeof n.id === "string" && n.id ? n.id : v4(),
          title: typeof n.title === "string" ? n.title : "",
          content: typeof n.content === "string" ? n.content : "",
          createdAt: typeof n.createdAt === "number" ? n.createdAt : Date.now(),
          updatedAt: typeof n.updatedAt === "number" ? n.updatedAt : Date.now(),
        }));
      if (validNotes.length > 0) {
        notesByDate[key] = validNotes;
      }
    }
  }

  return {
    id: typeof obj.id === "string" && obj.id ? obj.id : `cal-${v4()}`,
    config,
    currentDate,
    notesByDate,
    updatedAt: typeof obj.updatedAt === "number" ? obj.updatedAt : Date.now(),
  };
}

function loadCalendarStore(): CalendarStoreState {
  const raw = syncedLocalStorage.getItem(CALENDAR_STORAGE_KEY);
  if (!raw) return createDefaultCalendarStore();

  try {
    const parsed = JSON.parse(raw) as Partial<CalendarStoreState>;
    if (Array.isArray(parsed.calendars) && parsed.calendars.length > 0) {
      const sanitized = parsed.calendars
        .map(sanitizeSavedCalendar)
        .filter((c): c is SavedCalendar => c !== null);

      if (sanitized.length > 0) {
        const activeId = sanitized.some((c) => c.id === parsed.activeCalendarId)
          ? (parsed.activeCalendarId as string)
          : sanitized[0].id;
        return { activeCalendarId: activeId, calendars: sanitized };
      }
    }
  } catch (error) {
    console.error("[useCalendar] Erro ao carregar calendários:", error);
  }

  return createDefaultCalendarStore();
}

export function useCalendar() {
  const [store, setStore] = useState<CalendarStoreState>(() =>
    createDefaultCalendarStore(),
  );
  const [isLoaded, setIsLoaded] = useState(false);
  const skipNextPersistRef = useRef(true);

  useEffect(() => {
    const hydrateFromStorage = () => {
      skipNextPersistRef.current = true;
      setStore(loadCalendarStore());
      setIsLoaded(true);
    };

    hydrateFromStorage();
    window.addEventListener("storage", hydrateFromStorage);
    window.addEventListener("tempo-calendar-updated", hydrateFromStorage);

    return () => {
      window.removeEventListener("storage", hydrateFromStorage);
      window.removeEventListener("tempo-calendar-updated", hydrateFromStorage);
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    syncedLocalStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(store));
  }, [store, isLoaded]);

  const activeCalendar = useMemo(() => {
    return (
      store.calendars.find((c) => c.id === store.activeCalendarId) ??
      store.calendars[0]
    );
  }, [store]);

  const updateActiveCalendar = useCallback(
    (updater: (cal: SavedCalendar) => SavedCalendar) => {
      setStore((prev) => {
        const targetId = prev.calendars.some(
          (c) => c.id === prev.activeCalendarId,
        )
          ? prev.activeCalendarId
          : prev.calendars[0]?.id;

        return {
          ...prev,
          calendars: prev.calendars.map((cal) =>
            cal.id === targetId
              ? { ...updater(cal), updatedAt: Date.now() }
              : cal,
          ),
        };
      });
    },
    [],
  );

  const advanceDays = useCallback(
    (deltaDays: number) => {
      if (deltaDays === 0) return;
      updateActiveCalendar((cal) => ({
        ...cal,
        currentDate: advanceDate(cal.config, cal.currentDate, deltaDays),
      }));
    },
    [updateActiveCalendar],
  );

  const setCurrentDate = useCallback(
    (nextDate: CalendarDate) => {
      updateActiveCalendar((cal) => ({
        ...cal,
        currentDate: clampDateToConfig(cal.config, nextDate),
      }));
    },
    [updateActiveCalendar],
  );

  const updateConfig = useCallback(
    (nextConfig: CalendarConfig, nextYear?: number) => {
      const sanitized = sanitizeConfig(nextConfig);
      updateActiveCalendar((cal) => {
        const baseDate =
          nextYear !== undefined && Number.isFinite(nextYear)
            ? { ...cal.currentDate, year: Math.trunc(nextYear) }
            : cal.currentDate;
        return {
          ...cal,
          config: sanitized,
          currentDate: clampDateToConfig(sanitized, baseDate),
        };
      });
    },
    [updateActiveCalendar],
  );

  const selectCalendar = useCallback((calendarId: string) => {
    setStore((prev) => {
      if (!prev.calendars.some((c) => c.id === calendarId)) return prev;
      return { ...prev, activeCalendarId: calendarId };
    });
  }, []);

  const createCalendar = useCallback(
    (presetId: CalendarPresetId, customName?: string) => {
      const newCal = createCalendarFromPreset(
        presetId,
        `cal-${v4()}`,
        customName?.trim() || undefined,
      );
      setStore((prev) => ({
        activeCalendarId: newCal.id,
        calendars: [...prev.calendars, newCal],
      }));
      return newCal;
    },
    [],
  );

  const duplicateCalendar = useCallback((calendarId: string) => {
    setStore((prev) => {
      const source = prev.calendars.find((c) => c.id === calendarId);
      if (!source) return prev;
      const cloned: SavedCalendar = {
        ...JSON.parse(JSON.stringify(source)),
        id: `cal-${v4()}`,
        config: {
          ...JSON.parse(JSON.stringify(source.config)),
          name: `${source.config.name} (cópia)`,
        },
        updatedAt: Date.now(),
      };
      return {
        activeCalendarId: cloned.id,
        calendars: [...prev.calendars, cloned],
      };
    });
  }, []);

  const deleteCalendar = useCallback((calendarId: string) => {
    setStore((prev) => {
      if (prev.calendars.length <= 1) return prev;
      const remaining = prev.calendars.filter((c) => c.id !== calendarId);
      const nextActive =
        prev.activeCalendarId === calendarId
          ? remaining[0].id
          : prev.activeCalendarId;
      return {
        activeCalendarId: nextActive,
        calendars: remaining,
      };
    });
  }, []);

  const importCalendarJson = useCallback(
    (jsonText: string): SavedCalendar | null => {
      try {
        const parsed = JSON.parse(jsonText);
        const candidate = sanitizeSavedCalendar({
          ...parsed,
          id: `cal-${v4()}`,
        });
        if (!candidate) return null;

        setStore((prev) => ({
          activeCalendarId: candidate.id,
          calendars: [...prev.calendars, candidate],
        }));
        return candidate;
      } catch {
        return null;
      }
    },
    [],
  );

  const exportActiveCalendarJson = useCallback((): string => {
    return JSON.stringify(activeCalendar, null, 2);
  }, [activeCalendar]);

  const addNote = useCallback(
    (date: CalendarDate, title: string, content: string) => {
      const trimmedTitle = title.trim();
      const trimmedContent = content.trim();
      if (!trimmedTitle && !trimmedContent) return;

      const now = Date.now();
      const note: CalendarNote = {
        id: v4(),
        title: trimmedTitle || "Nota",
        content: trimmedContent,
        createdAt: now,
        updatedAt: now,
      };

      updateActiveCalendar((cal) => {
        const clamped = clampDateToConfig(cal.config, date);
        const key = getDateKey(clamped);
        const existing = cal.notesByDate[key] ?? [];
        return {
          ...cal,
          notesByDate: {
            ...cal.notesByDate,
            [key]: [...existing, note],
          },
        };
      });
    },
    [updateActiveCalendar],
  );

  const updateNote = useCallback(
    (date: CalendarDate, noteId: string, title: string, content: string) => {
      updateActiveCalendar((cal) => {
        const clamped = clampDateToConfig(cal.config, date);
        const key = getDateKey(clamped);
        const existing = cal.notesByDate[key] ?? [];
        return {
          ...cal,
          notesByDate: {
            ...cal.notesByDate,
            [key]: existing.map((n) =>
              n.id === noteId
                ? {
                    ...n,
                    title: title.trim() || "Nota",
                    content: content.trim(),
                    updatedAt: Date.now(),
                  }
                : n,
            ),
          },
        };
      });
    },
    [updateActiveCalendar],
  );

  const deleteNote = useCallback(
    (date: CalendarDate, noteId: string) => {
      updateActiveCalendar((cal) => {
        const clamped = clampDateToConfig(cal.config, date);
        const key = getDateKey(clamped);
        const nextList = (cal.notesByDate[key] ?? []).filter(
          (n) => n.id !== noteId,
        );
        const nextNotesByDate = { ...cal.notesByDate };
        if (nextList.length === 0) {
          delete nextNotesByDate[key];
        } else {
          nextNotesByDate[key] = nextList;
        }
        return {
          ...cal,
          notesByDate: nextNotesByDate,
        };
      });
    },
    [updateActiveCalendar],
  );

  const months = useMemo(
    () => getSafeMonths(activeCalendar.config),
    [activeCalendar.config],
  );

  return {
    isLoaded,
    calendars: store.calendars,
    activeCalendar,
    config: activeCalendar.config,
    months,
    currentDate: activeCalendar.currentDate,
    notesByDate: activeCalendar.notesByDate,
    advanceDays,
    setCurrentDate,
    updateConfig,
    selectCalendar,
    createCalendar,
    duplicateCalendar,
    deleteCalendar,
    importCalendarJson,
    exportActiveCalendarJson,
    addNote,
    updateNote,
    deleteNote,
  };
}
