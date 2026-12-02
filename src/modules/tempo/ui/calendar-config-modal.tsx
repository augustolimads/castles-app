"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Plus,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { v4 } from "uuid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatCalendarDate, getSafeMonths } from "../domain/calendar-math";
import { SEASON_COLOR_PRESETS, SEASON_ICON_OPTIONS } from "../domain/presets";
import type {
  CalendarConfig,
  CalendarDate,
  CalendarMonth,
  CalendarPresetId,
  CalendarSeason,
  CalendarWeekday,
  SavedCalendar,
  SeasonIconId,
} from "../domain/types";
import { SeasonIcon } from "./season-icon";

interface CalendarConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  calendars: SavedCalendar[];
  activeCalendarId: string;
  config: CalendarConfig;
  currentDate: CalendarDate;
  onSaveConfig: (nextConfig: CalendarConfig, nextYear: number) => void;
  onSelectCalendar: (calendarId: string) => void;
  onCreateCalendar: (
    presetId: CalendarPresetId,
    customName?: string,
  ) => SavedCalendar;
  onDuplicateCalendar: (calendarId: string) => void;
  onDeleteCalendar: (calendarId: string) => void;
  onImportCalendarJson: (jsonText: string) => SavedCalendar | null;
  onExportActiveCalendarJson: () => string;
}

function cloneConfig(config: CalendarConfig): CalendarConfig {
  return JSON.parse(JSON.stringify(config)) as CalendarConfig;
}

function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(nextIndex, 0, item);
  return copy;
}

export function CalendarConfigModal({
  open,
  onOpenChange,
  calendars,
  activeCalendarId,
  config,
  currentDate,
  onSaveConfig,
  onSelectCalendar,
  onCreateCalendar,
  onDuplicateCalendar,
  onDeleteCalendar,
  onImportCalendarJson,
  onExportActiveCalendarJson,
}: CalendarConfigModalProps) {
  const [draft, setDraft] = useState<CalendarConfig>(() => cloneConfig(config));
  const [draftYear, setDraftYear] = useState<string>(String(currentDate.year));
  const [activeTab, setActiveTab] = useState("general");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(cloneConfig(config));
    setDraftYear(String(currentDate.year));
  }, [open, config, currentDate.year]);

  const parsedYear = Number.parseInt(draftYear, 10);
  const safePreviewYear = Number.isNaN(parsedYear)
    ? currentDate.year
    : parsedYear;

  const totalDaysInYear = getSafeMonths(draft).reduce(
    (sum, m) => sum + m.days,
    0,
  );

  // --- Handlers: Meses ---
  const handleAddMonth = () => {
    const newMonth: CalendarMonth = {
      id: `m-${v4().slice(0, 8)}`,
      name: `Mês ${draft.months.length + 1}`,
      days: 30,
      intercalary: false,
    };
    setDraft((prev) => ({ ...prev, months: [...prev.months, newMonth] }));
  };

  const handleUpdateMonth = (index: number, patch: Partial<CalendarMonth>) => {
    setDraft((prev) => ({
      ...prev,
      months: prev.months.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    }));
  };

  const handleMoveMonth = (index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      months: moveItem(prev.months, index, delta),
    }));
  };

  const handleRemoveMonth = (index: number) => {
    if (draft.months.length <= 1) return;
    setDraft((prev) => {
      const nextMonths = prev.months.filter((_, i) => i !== index);
      const nextSeasons = prev.seasons.map((s) => ({
        ...s,
        startMonthIndex: Math.min(nextMonths.length - 1, s.startMonthIndex),
      }));
      return { ...prev, months: nextMonths, seasons: nextSeasons };
    });
  };

  // --- Handlers: Semanas ---
  const handleAddWeekday = () => {
    const nextNum = draft.weekdays.length + 1;
    const newWeekday: CalendarWeekday = {
      id: `w-${v4().slice(0, 8)}`,
      name: `Dia ${nextNum}`,
      abbreviation: `D${nextNum}`,
    };
    setDraft((prev) => ({ ...prev, weekdays: [...prev.weekdays, newWeekday] }));
  };

  const handleUpdateWeekday = (
    index: number,
    patch: Partial<CalendarWeekday>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      weekdays: prev.weekdays.map((w, i) =>
        i === index ? { ...w, ...patch } : w,
      ),
    }));
  };

  const handleMoveWeekday = (index: number, delta: -1 | 1) => {
    setDraft((prev) => ({
      ...prev,
      weekdays: moveItem(prev.weekdays, index, delta),
    }));
  };

  const handleRemoveWeekday = (index: number) => {
    setDraft((prev) => {
      const nextWeekdays = prev.weekdays.filter((_, i) => i !== index);
      return {
        ...prev,
        weekdays: nextWeekdays,
        startingWeekdayIndex:
          nextWeekdays.length > 0
            ? Math.min(nextWeekdays.length - 1, prev.startingWeekdayIndex)
            : 0,
      };
    });
  };

  // --- Handlers: Estações ---
  const handleAddSeason = () => {
    const newSeason: CalendarSeason = {
      id: `s-${v4().slice(0, 8)}`,
      name: `Estação ${draft.seasons.length + 1}`,
      startMonthIndex: 0,
      startDay: 1,
      sunrise: "06:00",
      sunset: "18:00",
      icon: "spring",
      color: "#4ade80",
    };
    setDraft((prev) => ({ ...prev, seasons: [...prev.seasons, newSeason] }));
  };

  const handleUpdateSeason = (
    index: number,
    patch: Partial<CalendarSeason>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      seasons: prev.seasons.map((s, i) =>
        i === index ? { ...s, ...patch } : s,
      ),
    }));
  };

  const handleRemoveSeason = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      seasons: prev.seasons.filter((_, i) => i !== index),
    }));
  };

  // --- Handlers: Salvar / Multi-calendários / Import & Export ---
  const handleSave = () => {
    if (draft.months.length === 0) {
      toast.error("O calendário precisa ter pelo menos 1 mês.");
      return;
    }
    onSaveConfig(draft, safePreviewYear);
    toast.success(`Calendário "${draft.name.trim() || "Calendário"}" salvo!`);
    onOpenChange(false);
  };

  const handleCreatePresetCalendar = (presetId: CalendarPresetId) => {
    const baseName =
      presetId === "fantasy"
        ? `Fantasia ${calendars.length + 1}`
        : `Gregoriano ${calendars.length + 1}`;
    const created = onCreateCalendar(presetId, baseName);
    toast.success(`Calendário "${created.config.name}" criado e ativado!`);
  };

  const handleExport = () => {
    const json = onExportActiveCalendarJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = (draft.name || "calendario")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, "-");
    link.href = url;
    link.download = `${safeName}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Calendário exportado em JSON!");
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = onImportCalendarJson(text);
      if (!imported) {
        toast.error("Arquivo JSON de calendário inválido.");
      } else {
        toast.success(`Calendário "${imported.config.name}" importado!`);
      }
    } catch {
      toast.error("Erro ao ler o arquivo JSON.");
    } finally {
      event.target.value = "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12">
          <div className="flex items-center gap-2">
            <Settings className="size-5 text-primary" />
            <DialogTitle>Configurar Calendário</DialogTitle>
          </div>
          <DialogDescription>
            Gerencie seus calendários salvos e personalize ano, meses, semanas e
            estações.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="shrink-0 border-b bg-muted/20 px-5 py-2.5">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger
                value="general"
                className="cursor-pointer text-xs sm:text-sm"
              >
                Geral / Ano
              </TabsTrigger>
              <TabsTrigger
                value="months"
                className="cursor-pointer text-xs sm:text-sm"
              >
                Meses ({draft.months.length})
              </TabsTrigger>
              <TabsTrigger
                value="weekdays"
                className="cursor-pointer text-xs sm:text-sm"
              >
                Semanas ({draft.weekdays.length})
              </TabsTrigger>
              <TabsTrigger
                value="seasons"
                className="cursor-pointer text-xs sm:text-sm"
              >
                Estações ({draft.seasons.length})
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {/* ABA 1: GERAL / ANO + CALENDÁRIOS SALVOS */}
            <TabsContent value="general" className="mt-0 space-y-5">
              {/* Calendários salvos */}
              <div className="space-y-3 rounded-xl border bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">
                      Calendários Salvos ({calendars.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Alterne entre calendários ou crie novos para outras
                      campanhas.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs cursor-pointer"
                      onClick={() => handleCreatePresetCalendar("gregorian")}
                    >
                      <Plus className="size-3.5" />
                      Novo Gregoriano
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs cursor-pointer"
                      onClick={() => handleCreatePresetCalendar("fantasy")}
                    >
                      <Plus className="size-3.5" />
                      Novo Fantasia
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {calendars.map((cal) => {
                    const isActive = cal.id === activeCalendarId;
                    return (
                      <div
                        key={cal.id}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors",
                          isActive
                            ? "border-primary bg-primary/10"
                            : "bg-card hover:bg-accent/50",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCalendar(cal.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                        >
                          <span className="truncate font-semibold text-sm">
                            {cal.config.name}
                          </span>
                          {isActive && (
                            <Badge
                              variant="default"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              <Check className="mr-0.5 size-2.5" />
                              Ativo
                            </Badge>
                          )}
                          <span className="hidden sm:inline truncate text-muted-foreground">
                            · {formatCalendarDate(cal.config, cal.currentDate)}
                          </span>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 cursor-pointer"
                            onClick={() => {
                              onDuplicateCalendar(cal.id);
                              toast.success("Calendário duplicado!");
                            }}
                            title="Duplicar calendário"
                          >
                            <Copy className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={calendars.length <= 1}
                            className="h-7 w-7 text-destructive hover:text-destructive cursor-pointer"
                            onClick={() => {
                              onDeleteCalendar(cal.id);
                              toast.success("Calendário removido.");
                            }}
                            title={
                              calendars.length <= 1
                                ? "É necessário manter ao menos 1 calendário"
                                : "Excluir calendário"
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => void handleImportFile(e)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1.5 text-xs cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="size-3.5" />
                    Importar JSON
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1.5 text-xs cursor-pointer"
                    onClick={handleExport}
                  >
                    <Download className="size-3.5" />
                    Exportar ativo
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Configurações de Nome e Ano */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="cal-name">Nome do Calendário</Label>
                  <Input
                    id="cal-name"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Ex.: Calendário de Aihrde"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cal-year">Ano Atual</Label>
                  <Input
                    id="cal-year"
                    type="number"
                    value={draftYear}
                    onChange={(e) => setDraftYear(e.target.value)}
                    placeholder="1165"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cal-year-suffix">Sufixo do Ano</Label>
                  <Input
                    id="cal-year-suffix"
                    value={draft.yearSuffix}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        yearSuffix: e.target.value,
                      }))
                    }
                    placeholder="Ex.: AS, d.C., Era Comum"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="cal-year-prefix">
                    Prefixo do Ano (opcional)
                  </Label>
                  <Input
                    id="cal-year-prefix"
                    value={draft.yearPrefix}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        yearPrefix: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Ano"
                  />
                </div>
              </div>

              <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Pré-visualização da data:
                </span>
                <span className="font-semibold text-sm">
                  {formatCalendarDate(draft, {
                    ...currentDate,
                    year: safePreviewYear,
                  })}
                </span>
              </div>
            </TabsContent>

            {/* ABA 2: MESES */}
            <TabsContent value="months" className="mt-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Defina os meses, a quantidade de dias de cada um e se algum
                  mês é intercalar. O calendário precisa de ao menos 1 mês.
                </p>
                <Badge variant="secondary" className="text-xs tabular-nums">
                  {totalDaysInYear} dias/ano
                </Badge>
              </div>

              <div className="space-y-2">
                {draft.months.map((month, index) => (
                  <div
                    key={month.id}
                    className="grid grid-cols-1 gap-2 rounded-lg border bg-card p-2.5 sm:grid-cols-[auto_1fr_92px_auto_auto] sm:items-center"
                  >
                    <div className="flex items-center gap-1">
                      <Badge
                        variant="outline"
                        className="h-6 w-7 justify-center font-mono text-xs"
                      >
                        {index + 1}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === 0}
                        className="h-7 w-7 cursor-pointer"
                        onClick={() => handleMoveMonth(index, -1)}
                        title="Mover para cima"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === draft.months.length - 1}
                        className="h-7 w-7 cursor-pointer"
                        onClick={() => handleMoveMonth(index, 1)}
                        title="Mover para baixo"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                    </div>

                    <Input
                      value={month.name}
                      onChange={(e) =>
                        handleUpdateMonth(index, { name: e.target.value })
                      }
                      placeholder="Nome do mês"
                      className="h-8 text-sm"
                    />

                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={1}
                        value={month.days}
                        onChange={(e) =>
                          handleUpdateMonth(index, {
                            days: Math.max(
                              1,
                              Number.parseInt(e.target.value, 10) || 1,
                            ),
                          })
                        }
                        className="h-8 text-sm tabular-nums"
                        aria-label={`Dias de ${month.name}`}
                      />
                      <span className="text-xs text-muted-foreground sm:hidden">
                        dias
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 px-1">
                      <Checkbox
                        id={`month-intercalary-${month.id}`}
                        checked={Boolean(month.intercalary)}
                        onCheckedChange={(checked) =>
                          handleUpdateMonth(index, {
                            intercalary: checked === true,
                          })
                        }
                      />
                      <Label
                        htmlFor={`month-intercalary-${month.id}`}
                        className="text-xs font-normal text-muted-foreground cursor-pointer select-none"
                      >
                        Intercalar
                      </Label>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={draft.months.length <= 1}
                      className="h-8 w-8 text-destructive hover:text-destructive cursor-pointer justify-self-end"
                      onClick={() => handleRemoveMonth(index)}
                      title="Remover mês"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 cursor-pointer"
                onClick={handleAddMonth}
              >
                <Plus className="size-4" />
                Adicionar Mês
              </Button>
            </TabsContent>

            {/* ABA 3: SEMANAS */}
            <TabsContent value="weekdays" className="mt-0 space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-xl border bg-muted/20 p-3.5 sm:grid-cols-2 sm:items-center">
                <div className="flex items-center gap-2.5">
                  <Checkbox
                    id="cal-show-weekday-headings"
                    checked={draft.showWeekdayHeadings}
                    onCheckedChange={(checked) =>
                      setDraft((prev) => ({
                        ...prev,
                        showWeekdayHeadings: checked === true,
                      }))
                    }
                  />
                  <Label
                    htmlFor="cal-show-weekday-headings"
                    className="text-sm font-normal cursor-pointer select-none"
                  >
                    Exibir cabeçalhos dos dias da semana
                  </Label>
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="cal-start-weekday"
                    className="text-xs text-muted-foreground"
                  >
                    Dia inicial da semana (Dia 1 do Ano 1)
                  </Label>
                  <Select
                    value={String(draft.startingWeekdayIndex)}
                    onValueChange={(val) =>
                      setDraft((prev) => ({
                        ...prev,
                        startingWeekdayIndex: Number.parseInt(val, 10) || 0,
                      }))
                    }
                    disabled={draft.weekdays.length === 0}
                  >
                    <SelectTrigger
                      id="cal-start-weekday"
                      className="h-8 text-xs"
                    >
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {draft.weekdays.map((day, idx) => (
                        <SelectItem key={day.id} value={String(idx)}>
                          {day.name || `Dia ${idx + 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                {draft.weekdays.map((weekday, index) => (
                  <div
                    key={weekday.id}
                    className="grid grid-cols-1 gap-2 rounded-lg border bg-card p-2.5 sm:grid-cols-[auto_1fr_110px_auto] sm:items-center"
                  >
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === 0}
                        className="h-7 w-7 cursor-pointer"
                        onClick={() => handleMoveWeekday(index, -1)}
                        title="Mover para cima"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === draft.weekdays.length - 1}
                        className="h-7 w-7 cursor-pointer"
                        onClick={() => handleMoveWeekday(index, 1)}
                        title="Mover para baixo"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                    </div>

                    <Input
                      value={weekday.name}
                      onChange={(e) =>
                        handleUpdateWeekday(index, { name: e.target.value })
                      }
                      placeholder="Nome do dia (ex.: Domingo)"
                      className="h-8 text-sm"
                    />

                    <Input
                      value={weekday.abbreviation}
                      onChange={(e) =>
                        handleUpdateWeekday(index, {
                          abbreviation: e.target.value,
                        })
                      }
                      placeholder="Abrev. (Dom)"
                      maxLength={6}
                      className="h-8 text-sm"
                    />

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive cursor-pointer justify-self-end"
                      onClick={() => handleRemoveWeekday(index)}
                      title="Remover dia da semana"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}

                {draft.weekdays.length === 0 && (
                  <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                    Nenhum dia da semana configurado (o calendário usará grade
                    simples sem cabeçalhos semanais).
                  </p>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 cursor-pointer"
                onClick={handleAddWeekday}
              >
                <Plus className="size-4" />
                Adicionar Dia da Semana
              </Button>
            </TabsContent>

            {/* ABA 4: ESTAÇÕES */}
            <TabsContent value="seasons" className="mt-0 space-y-4">
              <p className="text-xs text-muted-foreground">
                Configure as estações do ano, data de início (mês e dia),
                horário de nascer/pôr do sol, ícone e cor.
              </p>

              <div className="space-y-3">
                {draft.seasons.map((season, index) => {
                  const maxDaysForSeasonMonth =
                    draft.months[season.startMonthIndex]?.days ?? 30;
                  return (
                    <div
                      key={season.id}
                      className="space-y-3 rounded-xl border bg-card p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              borderColor: `${season.color}55`,
                              backgroundColor: `${season.color}18`,
                            }}
                          >
                            <SeasonIcon
                              icon={season.icon}
                              color={season.color}
                              className="size-4"
                            />
                          </span>
                          <Input
                            value={season.name}
                            onChange={(e) =>
                              handleUpdateSeason(index, {
                                name: e.target.value,
                              })
                            }
                            placeholder="Nome da estação"
                            className="h-8 text-sm font-medium"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 text-destructive hover:text-destructive cursor-pointer"
                          onClick={() => handleRemoveSeason(index)}
                          title="Remover estação"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                        <div className="space-y-1 col-span-2 sm:col-span-2">
                          <Label className="text-[11px] text-muted-foreground">
                            Mês de Início
                          </Label>
                          <Select
                            value={String(season.startMonthIndex)}
                            onValueChange={(val) =>
                              handleUpdateSeason(index, {
                                startMonthIndex: Number.parseInt(val, 10) || 0,
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {draft.months.map((m, mIdx) => (
                                <SelectItem key={m.id} value={String(mIdx)}>
                                  {m.name || `Mês ${mIdx + 1}`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Dia
                          </Label>
                          <Input
                            type="number"
                            min={1}
                            max={maxDaysForSeasonMonth}
                            value={season.startDay}
                            onChange={(e) =>
                              handleUpdateSeason(index, {
                                startDay: Math.max(
                                  1,
                                  Math.min(
                                    maxDaysForSeasonMonth,
                                    Number.parseInt(e.target.value, 10) || 1,
                                  ),
                                ),
                              })
                            }
                            className="h-8 text-xs tabular-nums"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Nascer do Sol
                          </Label>
                          <Input
                            type="time"
                            value={season.sunrise}
                            onChange={(e) =>
                              handleUpdateSeason(index, {
                                sunrise: e.target.value,
                              })
                            }
                            className="h-8 text-xs font-mono"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Pôr do Sol
                          </Label>
                          <Input
                            type="time"
                            value={season.sunset}
                            onChange={(e) =>
                              handleUpdateSeason(index, {
                                sunset: e.target.value,
                              })
                            }
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Ícone
                          </Label>
                          <Select
                            value={season.icon}
                            onValueChange={(val) =>
                              handleUpdateSeason(index, {
                                icon: val as SeasonIconId,
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {SEASON_ICON_OPTIONS.map((opt) => (
                                <SelectItem key={opt.id} value={opt.id}>
                                  <span className="inline-flex items-center gap-2">
                                    <SeasonIcon
                                      icon={opt.id}
                                      className="size-3.5"
                                    />
                                    {opt.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Cor
                          </Label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={season.color}
                              onChange={(e) =>
                                handleUpdateSeason(index, {
                                  color: e.target.value,
                                })
                              }
                              className="h-8 w-10 cursor-pointer rounded border bg-background p-0.5"
                              aria-label={`Cor de ${season.name}`}
                            />
                            <div className="flex flex-wrap gap-1">
                              {SEASON_COLOR_PRESETS.map((preset) => (
                                <button
                                  key={preset.value}
                                  type="button"
                                  title={preset.label}
                                  onClick={() =>
                                    handleUpdateSeason(index, {
                                      color: preset.value,
                                    })
                                  }
                                  className={cn(
                                    "size-5 rounded-full border cursor-pointer transition-transform hover:scale-110",
                                    season.color.toLowerCase() ===
                                      preset.value.toLowerCase() &&
                                      "ring-2 ring-primary ring-offset-1 ring-offset-background",
                                  )}
                                  style={{ backgroundColor: preset.value }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {draft.seasons.length === 0 && (
                  <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                    Nenhuma estação cadastrada.
                  </p>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 cursor-pointer"
                onClick={handleAddSeason}
              >
                <Plus className="size-4" />
                Adicionar Estação
              </Button>
            </TabsContent>
          </div>
        </Tabs>

        <DialogFooter className="shrink-0 border-t bg-muted/20 px-5 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            Cancelar
          </Button>
          <Button type="button" onClick={handleSave} className="cursor-pointer">
            Salvar Configurações
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
