import type {
  CalendarConfig,
  CalendarDate,
  CalendarPresetId,
  SavedCalendar,
  SeasonIconId,
} from "./types";

export const SEASON_ICON_OPTIONS: { id: SeasonIconId; label: string }[] = [
  { id: "spring", label: "Primavera" },
  { id: "summer", label: "Verão" },
  { id: "fall", label: "Outono" },
  { id: "winter", label: "Inverno" },
  { id: "sun", label: "Sol" },
  { id: "moon", label: "Lua" },
  { id: "sparkles", label: "Mágico" },
];

export const SEASON_COLOR_PRESETS: { value: string; label: string }[] = [
  { value: "#4ade80", label: "Verde Primavera" },
  { value: "#f87171", label: "Vermelho Verão" },
  { value: "#fbbf24", label: "Âmbar Outono" },
  { value: "#60a5fa", label: "Azul Inverno" },
  { value: "#a78bfa", label: "Violeta Arcano" },
  { value: "#34d399", label: "Esmeralda" },
  { value: "#fb923c", label: "Laranja Solar" },
  { value: "#94a3b8", label: "Prata Lunar" },
];

export function createGregorianConfig(
  name = "Calendário Gregoriano",
): CalendarConfig {
  return {
    name,
    yearPrefix: "",
    yearSuffix: "d.C.",
    showWeekdayHeadings: true,
    startingWeekdayIndex: 0,
    months: [
      { id: "m-1", name: "Janeiro", days: 31 },
      { id: "m-2", name: "Fevereiro", days: 28 },
      { id: "m-3", name: "Março", days: 31 },
      { id: "m-4", name: "Abril", days: 30 },
      { id: "m-5", name: "Maio", days: 31 },
      { id: "m-6", name: "Junho", days: 30 },
      { id: "m-7", name: "Julho", days: 31 },
      { id: "m-8", name: "Agosto", days: 31 },
      { id: "m-9", name: "Setembro", days: 30 },
      { id: "m-10", name: "Outubro", days: 31 },
      { id: "m-11", name: "Novembro", days: 30 },
      { id: "m-12", name: "Dezembro", days: 31 },
    ],
    weekdays: [
      { id: "w-1", name: "Domingo", abbreviation: "Dom" },
      { id: "w-2", name: "Segunda-feira", abbreviation: "Seg" },
      { id: "w-3", name: "Terça-feira", abbreviation: "Ter" },
      { id: "w-4", name: "Quarta-feira", abbreviation: "Qua" },
      { id: "w-5", name: "Quinta-feira", abbreviation: "Qui" },
      { id: "w-6", name: "Sexta-feira", abbreviation: "Sex" },
      { id: "w-7", name: "Sábado", abbreviation: "Sáb" },
    ],
    seasons: [
      {
        id: "s-1",
        name: "Verão",
        startMonthIndex: 11,
        startDay: 21,
        sunrise: "05:30",
        sunset: "19:00",
        icon: "summer",
        color: "#f87171",
      },
      {
        id: "s-2",
        name: "Outono",
        startMonthIndex: 2,
        startDay: 20,
        sunrise: "06:00",
        sunset: "18:00",
        icon: "fall",
        color: "#fbbf24",
      },
      {
        id: "s-3",
        name: "Inverno",
        startMonthIndex: 5,
        startDay: 21,
        sunrise: "06:45",
        sunset: "17:30",
        icon: "winter",
        color: "#60a5fa",
      },
      {
        id: "s-4",
        name: "Primavera",
        startMonthIndex: 8,
        startDay: 22,
        sunrise: "06:00",
        sunset: "18:15",
        icon: "spring",
        color: "#4ade80",
      },
    ],
  };
}

export function createFantasyConfig(
  name = "Calendário de Fantasia",
): CalendarConfig {
  return {
    name,
    yearPrefix: "",
    yearSuffix: "AS",
    showWeekdayHeadings: true,
    startingWeekdayIndex: 0,
    months: [
      { id: "fm-1", name: "Winterwane", days: 46 },
      { id: "fm-2", name: "Springrise", days: 45 },
      { id: "fm-3", name: "Springwane", days: 46 },
      { id: "fm-4", name: "Summerrise", days: 45 },
      { id: "fm-5", name: "Summerwane", days: 46 },
      { id: "fm-6", name: "Fallrise", days: 45 },
      { id: "fm-7", name: "Fallwane", days: 46 },
      { id: "fm-8", name: "Winterrise", days: 45 },
    ],
    weekdays: [
      { id: "fw-1", name: "Sunday", abbreviation: "Su" },
      { id: "fw-2", name: "Moonday", abbreviation: "Mo" },
      { id: "fw-3", name: "Bloodday", abbreviation: "Bl" },
      { id: "fw-4", name: "Earthday", abbreviation: "Ea" },
      { id: "fw-5", name: "Growthday", abbreviation: "Gr" },
      { id: "fw-6", name: "Feastday", abbreviation: "Fe" },
      { id: "fw-7", name: "Stillday", abbreviation: "St" },
    ],
    seasons: [
      {
        id: "fs-1",
        name: "Primavera",
        startMonthIndex: 1,
        startDay: 1,
        sunrise: "06:00",
        sunset: "18:00",
        icon: "spring",
        color: "#4ade80",
      },
      {
        id: "fs-2",
        name: "Verão",
        startMonthIndex: 3,
        startDay: 1,
        sunrise: "05:30",
        sunset: "19:30",
        icon: "summer",
        color: "#f87171",
      },
      {
        id: "fs-3",
        name: "Outono",
        startMonthIndex: 5,
        startDay: 1,
        sunrise: "06:00",
        sunset: "18:00",
        icon: "fall",
        color: "#fbbf24",
      },
      {
        id: "fs-4",
        name: "Inverno",
        startMonthIndex: 7,
        startDay: 1,
        sunrise: "07:00",
        sunset: "17:00",
        icon: "winter",
        color: "#60a5fa",
      },
    ],
  };
}

export function createCalendarFromPreset(
  presetId: CalendarPresetId,
  id: string,
  customName?: string,
): SavedCalendar {
  const now = Date.now();
  if (presetId === "fantasy") {
    return {
      id,
      config: createFantasyConfig(customName || "Calendário de Fantasia"),
      currentDate: { year: 1165, monthIndex: 7, day: 1 },
      notesByDate: {},
      updatedAt: now,
    };
  }

  const defaultDate: CalendarDate = { year: 1, monthIndex: 0, day: 1 };
  return {
    id,
    config: createGregorianConfig(customName || "Calendário Gregoriano"),
    currentDate: defaultDate,
    notesByDate: {},
    updatedAt: now,
  };
}

export function createDefaultCalendarStore() {
  const initialCalendar = createCalendarFromPreset("gregorian", "cal-default");
  return {
    activeCalendarId: initialCalendar.id,
    calendars: [initialCalendar],
  };
}
