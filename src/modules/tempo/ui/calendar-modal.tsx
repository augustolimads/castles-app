"use client";

import {
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Search,
  Settings,
  StickyNote,
  Sunrise,
  Sunset,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  clampDateToConfig,
  formatCalendarDate,
  formatMonthYearHeader,
  getDateKey,
  getMonthStartOffset,
  getSafeMonths,
  getSeasonForDate,
  getWeekdayForDate,
  isSameDate,
  parseDateKey,
  stepMonth,
} from "../domain/calendar-math";
import type {
  CalendarConfig,
  CalendarDate,
  CalendarNote,
  SavedCalendar,
} from "../domain/types";
import { SeasonIcon } from "./season-icon";

interface CalendarModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  calendars: SavedCalendar[];
  activeCalendarId: string;
  config: CalendarConfig;
  currentDate: CalendarDate;
  notesByDate: Record<string, CalendarNote[]>;
  hours: number;
  minutes: number;
  initialFocusNewNote?: boolean;
  onSelectCalendar: (calendarId: string) => void;
  onSetCurrentDate: (date: CalendarDate) => void;
  onAddNote: (date: CalendarDate, title: string, content: string) => void;
  onUpdateNote: (
    date: CalendarDate,
    noteId: string,
    title: string,
    content: string,
  ) => void;
  onDeleteNote: (date: CalendarDate, noteId: string) => void;
  onOpenConfig: () => void;
}

export function CalendarModal({
  open,
  onOpenChange,
  calendars,
  activeCalendarId,
  config,
  currentDate,
  notesByDate,
  hours,
  minutes,
  initialFocusNewNote = false,
  onSelectCalendar,
  onSetCurrentDate,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onOpenConfig,
}: CalendarModalProps) {
  const [view, setView] = useState<{ year: number; monthIndex: number }>({
    year: currentDate.year,
    monthIndex: currentDate.monthIndex,
  });
  const [selectedDate, setSelectedDate] = useState<CalendarDate>(currentDate);

  // Notas & busca
  const [panelMode, setPanelMode] = useState<"day" | "search">("day");
  const [isComposingNote, setIsComposingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Sincronizar visão quando o modal abre ou o calendário ativo muda
  useEffect(() => {
    if (!open) return;
    const safe = clampDateToConfig(config, currentDate);
    setView({ year: safe.year, monthIndex: safe.monthIndex });
    setSelectedDate(safe);
    setPanelMode("day");
    setSearchQuery("");
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
    setIsComposingNote(Boolean(initialFocusNewNote));
  }, [open, config, currentDate, initialFocusNewNote]);

  const months = useMemo(() => getSafeMonths(config), [config]);
  const safeViewMonthIndex = Math.min(
    months.length - 1,
    Math.max(0, view.monthIndex),
  );
  const viewedMonth = months[safeViewMonthIndex];
  const daysInMonth = viewedMonth.days;

  const showWeekdays =
    config.showWeekdayHeadings &&
    config.weekdays.length > 0 &&
    !viewedMonth.intercalary;
  const colCount = showWeekdays ? config.weekdays.length : 7;
  const startOffset = showWeekdays
    ? getMonthStartOffset(config, view.year, safeViewMonthIndex)
    : 0;

  const viewedSeason = useMemo(() => {
    const referenceDay =
      view.year === selectedDate.year &&
      safeViewMonthIndex === selectedDate.monthIndex
        ? selectedDate.day
        : 1;
    return getSeasonForDate(config, {
      year: view.year,
      monthIndex: safeViewMonthIndex,
      day: referenceDay,
    });
  }, [config, view.year, safeViewMonthIndex, selectedDate]);

  const selectedDateKey = getDateKey(selectedDate);
  const selectedDayNotes = notesByDate[selectedDateKey] ?? [];
  const selectedWeekday = getWeekdayForDate(config, selectedDate);
  const isSelectedCurrent = isSameDate(selectedDate, currentDate);

  const allSearchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list: { date: CalendarDate; note: CalendarNote }[] = [];

    for (const [key, notes] of Object.entries(notesByDate)) {
      const parsedDate = parseDateKey(key);
      if (!parsedDate) continue;
      for (const note of notes) {
        if (
          !query ||
          note.title.toLowerCase().includes(query) ||
          note.content.toLowerCase().includes(query) ||
          formatCalendarDate(config, parsedDate).toLowerCase().includes(query)
        ) {
          list.push({ date: parsedDate, note });
        }
      }
    }

    return list.sort((a, b) => {
      if (a.date.year !== b.date.year) return b.date.year - a.date.year;
      if (a.date.monthIndex !== b.date.monthIndex) {
        return b.date.monthIndex - a.date.monthIndex;
      }
      if (a.date.day !== b.date.day) return b.date.day - a.date.day;
      return b.note.updatedAt - a.note.updatedAt;
    });
  }, [notesByDate, searchQuery, config]);

  const handlePrevMonth = () => {
    setView((prev) => stepMonth(config, prev, -1));
  };

  const handleNextMonth = () => {
    setView((prev) => stepMonth(config, prev, 1));
  };

  const handleJumpToday = () => {
    const safe = clampDateToConfig(config, currentDate);
    setView({ year: safe.year, monthIndex: safe.monthIndex });
    setSelectedDate(safe);
    setPanelMode("day");
  };

  const handleSelectDay = (day: number) => {
    setSelectedDate({
      year: view.year,
      monthIndex: safeViewMonthIndex,
      day,
    });
    setPanelMode("day");
    setIsComposingNote(false);
    setEditingNoteId(null);
  };

  const handleStartNewNote = () => {
    setPanelMode("day");
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
    setIsComposingNote(true);
  };

  const handleStartEditNote = (note: CalendarNote) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setIsComposingNote(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) return;

    if (editingNoteId) {
      onUpdateNote(selectedDate, editingNoteId, noteTitle, noteContent);
    } else {
      onAddNote(selectedDate, noteTitle, noteContent);
    }
    setIsComposingNote(false);
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
  };

  const handleCancelNote = () => {
    setIsComposingNote(false);
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
  };

  const handleJumpToSearchResult = (date: CalendarDate) => {
    const safe = clampDateToConfig(config, date);
    setView({ year: safe.year, monthIndex: safe.monthIndex });
    setSelectedDate(safe);
    setPanelMode("day");
    setIsComposingNote(false);
    setEditingNoteId(null);
  };

  const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const emptySpacers = Array.from({ length: startOffset }, (_, i) => i);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="shrink-0 border-b px-4 sm:px-5 py-3.5 sm:py-4 pr-12">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarDays className="size-5 shrink-0 text-primary" />
              <div className="min-w-0 text-left">
                <DialogTitle className="truncate">{config.name}</DialogTitle>
                <DialogDescription className="text-balance">
                  Dia atual: {formatCalendarDate(config, currentDate)}
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {calendars.length > 1 && (
                <Select
                  value={activeCalendarId}
                  onValueChange={onSelectCalendar}
                >
                  <SelectTrigger className="h-8 flex-1 sm:w-44 text-xs">
                    <SelectValue placeholder="Trocar calendário" />
                  </SelectTrigger>
                  <SelectContent>
                    {calendars.map((cal) => (
                      <SelectItem key={cal.id} value={cal.id}>
                        {cal.config.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 cursor-pointer"
                onClick={onOpenConfig}
                title="Configurar ou gerenciar calendários"
              >
                <Settings className="size-4" />
                <span className="hidden sm:inline text-xs">Configurar</span>
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[minmax(0,1fr)_310px] md:overflow-hidden">
          {/* Esquerda: Grade do mês */}
          <div className="flex flex-col gap-4 p-4 sm:p-5 md:overflow-y-auto">
            <div className="rounded-xl border bg-card p-3 sm:p-4 shadow-xs">
              {/* Navegação de mês + estação */}
              <div className="grid grid-cols-2 items-center gap-2 pb-3 sm:grid-cols-[auto_1fr_auto]">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 justify-self-start cursor-pointer"
                  onClick={handlePrevMonth}
                  title="Mês anterior"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="size-5" />
                </Button>

                <div className="col-span-2 row-start-2 flex flex-col items-center text-center min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                  <h3 className="w-full text-lg sm:text-xl font-bold tracking-tight text-balance">
                    {formatMonthYearHeader(
                      config,
                      view.year,
                      safeViewMonthIndex,
                    )}
                  </h3>
                  <div className="mt-0.5 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                    {viewedSeason && (
                      <span
                        className="inline-flex items-center gap-1 font-medium"
                        style={{ color: viewedSeason.color }}
                      >
                        <SeasonIcon
                          icon={viewedSeason.icon}
                          color={viewedSeason.color}
                          className="size-3.5"
                        />
                        {viewedSeason.name}
                      </span>
                    )}
                    {viewedMonth.intercalary && (
                      <Badge
                        variant="outline"
                        className="h-4 px-1.5 text-[10px]"
                      >
                        Intercalar
                      </Badge>
                    )}
                  </div>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 justify-self-end cursor-pointer sm:col-start-3 sm:row-start-1"
                  onClick={handleNextMonth}
                  title="Próximo mês"
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="size-5" />
                </Button>
              </div>

              {/* Cabeçalhos da semana */}
              {showWeekdays && (
                <div
                  className="grid gap-1.5 pb-2 text-center"
                  style={{
                    gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                  }}
                >
                  {config.weekdays.map((weekday) => (
                    <div
                      key={weekday.id}
                      title={weekday.name}
                      className="truncate text-xs font-semibold text-muted-foreground py-1"
                    >
                      {weekday.abbreviation || weekday.name.slice(0, 2)}
                    </div>
                  ))}
                </div>
              )}

              {/* Grade de dias */}
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                }}
              >
                {emptySpacers.map((idx) => (
                  <div key={`empty-${idx}`} aria-hidden="true" />
                ))}

                {dayNumbers.map((day) => {
                  const cellDate: CalendarDate = {
                    year: view.year,
                    monthIndex: safeViewMonthIndex,
                    day,
                  };
                  const isToday = isSameDate(cellDate, currentDate);
                  const isSelected = isSameDate(cellDate, selectedDate);
                  const notesCount =
                    notesByDate[getDateKey(cellDate)]?.length ?? 0;

                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleSelectDay(day)}
                      title={
                        notesCount > 0
                          ? `Dia ${day} (${notesCount} ${notesCount === 1 ? "nota" : "notas"})`
                          : `Dia ${day}`
                      }
                      className={cn(
                        "relative mx-auto flex aspect-square w-full max-w-12 cursor-pointer items-center justify-center rounded-full border text-xs sm:text-sm font-medium tabular-nums transition-all",
                        isToday
                          ? "border-primary bg-primary text-primary-foreground font-bold shadow-sm ring-2 ring-primary/35"
                          : isSelected
                            ? "border-primary bg-primary/15 text-foreground font-semibold ring-2 ring-primary/25"
                            : "border-border/60 bg-background/60 hover:border-primary/50 hover:bg-accent/70",
                      )}
                    >
                      <span>{day}</span>
                      {notesCount > 0 && (
                        <span
                          className={cn(
                            "absolute right-1 bottom-1 size-2 rounded-full border border-background",
                            isToday ? "bg-amber-300" : "bg-amber-500",
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rodapé informativo do relógio + ações rápidas */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-foreground">
                  <Clock className="size-4 text-primary" />
                  {String(hours).padStart(2, "0")}:
                  {String(minutes).padStart(2, "0")}
                </span>
                {viewedSeason && (
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Sunrise className="size-3.5 text-amber-500" />
                      {viewedSeason.sunrise}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sunset className="size-3.5 text-orange-500" />
                      {viewedSeason.sunset}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!isSelectedCurrent && (
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
                    onClick={() => onSetCurrentDate(selectedDate)}
                  >
                    <Check className="size-3.5" />
                    Definir como dia atual
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2.5 text-xs cursor-pointer"
                  onClick={handleJumpToday}
                >
                  <CalendarCheck className="size-3.5" />
                  Hoje
                </Button>
              </div>
            </div>
          </div>

          {/* Direita: Painel de Notas do Dia & Busca */}
          <aside className="flex min-h-0 flex-col border-t bg-muted/20 md:border-t-0 md:border-l">
            <div className="flex items-center gap-1.5 border-b p-3 shrink-0">
              <Button
                type="button"
                size="sm"
                variant={panelMode === "day" ? "default" : "outline"}
                className="flex-1 h-8 gap-1.5 text-xs cursor-pointer"
                onClick={() => setPanelMode("day")}
              >
                <StickyNote className="size-3.5" />
                Notas ({selectedDayNotes.length})
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8 shrink-0 cursor-pointer"
                onClick={handleStartNewNote}
                title="Adicionar nota neste dia"
                aria-label="Adicionar nota neste dia"
              >
                <Plus className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant={panelMode === "search" ? "default" : "outline"}
                className="h-8 w-8 shrink-0 cursor-pointer"
                onClick={() =>
                  setPanelMode((prev) => (prev === "search" ? "day" : "search"))
                }
                title="Buscar em todas as notas"
                aria-label="Buscar em todas as notas"
              >
                <Search className="size-4" />
              </Button>
            </div>

            {panelMode === "search" ? (
              <div className="flex min-h-0 flex-1 flex-col p-3 gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar notas por título, texto ou data..."
                    className="h-8 pl-8 pr-7 text-xs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute top-2 right-2 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label="Limpar busca"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto">
                  {allSearchResults.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      Nenhuma nota encontrada neste calendário.
                    </p>
                  ) : (
                    allSearchResults.map(({ date, note }) => (
                      <button
                        key={`${getDateKey(date)}-${note.id}`}
                        type="button"
                        onClick={() => handleJumpToSearchResult(date)}
                        className="w-full rounded-lg border bg-card p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-accent/50 cursor-pointer"
                      >
                        <p className="text-[11px] font-medium text-primary">
                          {formatCalendarDate(config, date)}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold truncate">
                          {note.title}
                        </p>
                        {note.content && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                            {note.content}
                          </p>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col p-3 gap-3 overflow-y-auto">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">
                      {formatCalendarDate(config, selectedDate)}
                    </p>
                    {isSelectedCurrent && (
                      <Badge
                        variant="secondary"
                        className="h-4 px-1.5 text-[10px]"
                      >
                        Hoje
                      </Badge>
                    )}
                  </div>
                  {selectedWeekday && (
                    <p className="text-[11px] text-muted-foreground">
                      {selectedWeekday.name}
                    </p>
                  )}
                </div>

                {isComposingNote && (
                  <form
                    onSubmit={handleSaveNote}
                    className="space-y-2 rounded-lg border bg-card p-2.5 shadow-xs"
                  >
                    <Input
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Título da nota"
                      className="h-8 text-xs"
                      autoFocus
                    />
                    <Textarea
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Detalhes do acontecimento, lembrete ou evento do dia..."
                      className="min-h-20 text-xs"
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs cursor-pointer"
                        onClick={handleCancelNote}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        className="h-7 text-xs cursor-pointer"
                        disabled={!noteTitle.trim() && !noteContent.trim()}
                      >
                        {editingNoteId ? "Salvar" : "Adicionar"}
                      </Button>
                    </div>
                  </form>
                )}

                {selectedDayNotes.length === 0 && !isComposingNote ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center">
                    <StickyNote className="size-7 text-muted-foreground/40" />
                    <p className="text-xs text-muted-foreground">
                      Nenhuma nota registrada neste dia.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs cursor-pointer"
                      onClick={handleStartNewNote}
                    >
                      <Plus className="size-3.5" />
                      Adicionar nota
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedDayNotes.map((note) => (
                      <article
                        key={note.id}
                        className="rounded-lg border bg-card p-2.5 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-semibold leading-snug">
                            {note.title}
                          </h4>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditNote(note)}
                              className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                              title="Editar nota"
                              aria-label="Editar nota"
                            >
                              <Pencil className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteNote(selectedDate, note.id)
                              }
                              className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                              title="Excluir nota"
                              aria-label="Excluir nota"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </div>
                        </div>
                        {note.content && (
                          <p className="whitespace-pre-wrap text-xs text-muted-foreground leading-relaxed">
                            {note.content}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
