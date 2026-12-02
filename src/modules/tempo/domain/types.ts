export interface CalendarMonth {
  id: string;
  name: string;
  days: number;
  intercalary?: boolean;
}

export interface CalendarWeekday {
  id: string;
  name: string;
  abbreviation: string;
}

export type SeasonIconId =
  | "spring"
  | "summer"
  | "fall"
  | "winter"
  | "sun"
  | "moon"
  | "sparkles";

export interface CalendarSeason {
  id: string;
  name: string;
  startMonthIndex: number; // 0-based index into config.months
  startDay: number; // 1-based day in month
  sunrise: string; // "HH:MM"
  sunset: string; // "HH:MM"
  icon: SeasonIconId;
  color: string; // hex color
}

export interface CalendarConfig {
  name: string;
  yearPrefix: string;
  yearSuffix: string;
  showWeekdayHeadings: boolean;
  startingWeekdayIndex: number; // 0-based index into config.weekdays for day 1 of year 1
  months: CalendarMonth[];
  weekdays: CalendarWeekday[];
  seasons: CalendarSeason[];
}

export interface CalendarDate {
  year: number;
  monthIndex: number; // 0-based index into config.months
  day: number; // 1-based day in month
}

export interface CalendarNote {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface SavedCalendar {
  id: string;
  config: CalendarConfig;
  currentDate: CalendarDate;
  notesByDate: Record<string, CalendarNote[]>;
  updatedAt: number;
}

export interface CalendarStoreState {
  activeCalendarId: string;
  calendars: SavedCalendar[];
}

export type CalendarPresetId = "gregorian" | "fantasy";
