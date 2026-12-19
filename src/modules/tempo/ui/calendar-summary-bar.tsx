"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Settings,
  StickyNote,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  formatCalendarDate,
  getDateKey,
  getSeasonForDate,
  getWeekdayForDate,
} from "../domain/calendar-math";
import type {
  CalendarConfig,
  CalendarDate,
  CalendarNote,
} from "../domain/types";
import { SeasonIcon } from "./season-icon";

interface CalendarSummaryBarProps {
  config: CalendarConfig;
  currentDate: CalendarDate;
  notesByDate: Record<string, CalendarNote[]>;
  onAdvanceDays: (delta: number) => void;
  onOpenCalendar: (options?: { focusNewNote?: boolean }) => void;
  onOpenConfig: () => void;
}

export function CalendarSummaryBar({
  config,
  currentDate,
  notesByDate,
  onAdvanceDays,
  onOpenCalendar,
  onOpenConfig,
}: CalendarSummaryBarProps) {
  const weekday = getWeekdayForDate(config, currentDate);
  const season = getSeasonForDate(config, currentDate);
  const formattedDate = formatCalendarDate(config, currentDate);
  const todayNotes = notesByDate[getDateKey(currentDate)] ?? [];

  return (
    <div className="mt-5">
      <Separator className="mb-4" />

      <div className="flex flex-col gap-3">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="truncate font-medium">{config.name}</span>
              {season && (
                <Badge
                  variant="outline"
                  className="h-5 gap-1 px-1.5 text-[11px] font-medium"
                  style={{
                    borderColor: `${season.color}55`,
                    backgroundColor: `${season.color}18`,
                  }}
                >
                  <SeasonIcon
                    icon={season.icon}
                    color={season.color}
                    className="size-3"
                  />
                  <span>{season.name}</span>
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-1.5">
              {weekday && (
                <span className="text-xs font-medium text-muted-foreground">
                  {weekday.name},
                </span>
              )}
              <button
                type="button"
                onClick={() => onOpenCalendar()}
                className="text-left text-sm sm:text-base font-semibold hover:text-primary transition-colors cursor-pointer"
                title="Abrir calendário completo"
              >
                {formattedDate}
              </button>
            </div>
          </div>

          <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end shrink-0">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 cursor-pointer"
                onClick={() => onAdvanceDays(-1)}
                title="Voltar 1 dia"
                aria-label="Voltar 1 dia"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 cursor-pointer"
                onClick={() => onAdvanceDays(1)}
                title="Avançar 1 dia"
                aria-label="Avançar 1 dia"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 cursor-pointer"
                onClick={() =>
                  onOpenCalendar({ focusNewNote: todayNotes.length === 0 })
                }
                title="Notas do dia atual"
              >
                <StickyNote className="size-3.5" />
                <span className="tabular-nums text-xs">
                  {todayNotes.length}
                </span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 gap-1.5 px-2.5 cursor-pointer"
                onClick={() => onOpenCalendar()}
                title="Abrir calendário"
              >
                <CalendarDays className="size-3.5" />
                <span className="hidden sm:inline text-xs">Calendário</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 cursor-pointer"
                onClick={onOpenConfig}
                title="Configurar calendário"
                aria-label="Configurar calendário"
              >
                <Settings className="size-4" />
              </Button>
            </div>
          </div>
        </div>

        {todayNotes.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenCalendar()}
            className="flex items-center gap-2 rounded-lg border bg-muted/40 hover:bg-muted/70 px-3 py-2 text-left text-xs transition-colors cursor-pointer"
          >
            <StickyNote className="size-3.5 shrink-0 text-amber-500" />
            <div className="min-w-0 flex-1 truncate text-muted-foreground">
              <span className="font-medium text-foreground">
                {todayNotes[0].title}
              </span>
              {todayNotes[0].content && <span> — {todayNotes[0].content}</span>}
            </div>
            {todayNotes.length > 1 && (
              <Badge variant="secondary" className="shrink-0 text-[10px]">
                +{todayNotes.length - 1}
              </Badge>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
