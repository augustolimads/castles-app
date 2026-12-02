import type {
  CalendarConfig,
  CalendarDate,
  CalendarMonth,
  CalendarSeason,
  CalendarWeekday,
} from "./types";

export function getDateKey(date: CalendarDate): string {
  return `${date.year}-${date.monthIndex}-${date.day}`;
}

export function parseDateKey(key: string): CalendarDate | null {
  const match = key.match(/^(-?\d+)-(\d+)-(\d+)$/);
  if (!match) return null;
  return {
    year: Number.parseInt(match[1], 10),
    monthIndex: Number.parseInt(match[2], 10),
    day: Number.parseInt(match[3], 10),
  };
}

export function isSameDate(a: CalendarDate, b: CalendarDate): boolean {
  return a.year === b.year && a.monthIndex === b.monthIndex && a.day === b.day;
}

export function getSafeMonths(config: CalendarConfig): CalendarMonth[] {
  if (config.months.length > 0) {
    return config.months.map((m) => ({
      ...m,
      days: Math.max(1, Math.floor(Number(m.days) || 1)),
    }));
  }
  return [{ id: "fallback-month", name: "Mês 1", days: 30 }];
}

export function clampDateToConfig(
  config: CalendarConfig,
  date: CalendarDate,
): CalendarDate {
  const months = getSafeMonths(config);
  const year = Number.isFinite(date.year) ? Math.trunc(date.year) : 1;
  const monthIndex = Math.min(
    months.length - 1,
    Math.max(0, Math.trunc(date.monthIndex)),
  );
  const maxDays = months[monthIndex].days;
  const day = Math.min(maxDays, Math.max(1, Math.trunc(date.day)));
  return { year, monthIndex, day };
}

export function advanceDate(
  config: CalendarConfig,
  date: CalendarDate,
  deltaDays: number,
): CalendarDate {
  const months = getSafeMonths(config);
  let { year, monthIndex, day } = clampDateToConfig(config, date);
  let remaining = Math.trunc(deltaDays);

  if (remaining === 0) {
    return { year, monthIndex, day };
  }

  if (remaining > 0) {
    while (remaining > 0) {
      const daysInCurrentMonth = months[monthIndex].days;
      const daysLeftInMonth = daysInCurrentMonth - day;
      if (remaining <= daysLeftInMonth) {
        day += remaining;
        remaining = 0;
      } else {
        remaining -= daysLeftInMonth + 1;
        day = 1;
        monthIndex += 1;
        if (monthIndex >= months.length) {
          monthIndex = 0;
          year += 1;
        }
      }
    }
  } else {
    while (remaining < 0) {
      if (day + remaining >= 1) {
        day += remaining;
        remaining = 0;
      } else {
        remaining += day;
        monthIndex -= 1;
        if (monthIndex < 0) {
          monthIndex = months.length - 1;
          year -= 1;
        }
        day = months[monthIndex].days;
      }
    }
  }

  return { year, monthIndex, day };
}

export function stepMonth(
  config: CalendarConfig,
  view: { year: number; monthIndex: number },
  deltaMonths: number,
): { year: number; monthIndex: number } {
  const months = getSafeMonths(config);
  const totalMonths = months.length;
  const raw = view.monthIndex + deltaMonths;
  const yearDelta = Math.floor(raw / totalMonths);
  const nextMonthIndex = ((raw % totalMonths) + totalMonths) % totalMonths;
  return {
    year: view.year + yearDelta,
    monthIndex: nextMonthIndex,
  };
}

/**
 * Total de dias não-intercalares em um ano (meses intercalares não avançam o ciclo semanal).
 */
export function getNonIntercalaryDaysPerYear(config: CalendarConfig): number {
  return getSafeMonths(config).reduce(
    (sum, month) => (month.intercalary ? sum : sum + month.days),
    0,
  );
}

/**
 * Calcula o índice do dia da semana (0..weekdays.length - 1) para o dia 1 de (year, monthIndex).
 * Retorna 0 se o mês for intercalar ou não houver dias da semana configurados.
 */
export function getMonthStartOffset(
  config: CalendarConfig,
  year: number,
  monthIndex: number,
): number {
  const weekLen = config.weekdays.length;
  if (weekLen === 0) return 0;

  const months = getSafeMonths(config);
  const safeMonthIndex = Math.min(months.length - 1, Math.max(0, monthIndex));
  if (months[safeMonthIndex]?.intercalary) return 0;

  const daysPerYear = getNonIntercalaryDaysPerYear(config);
  let daysBeforeMonth = 0;
  for (let i = 0; i < safeMonthIndex; i++) {
    if (!months[i].intercalary) {
      daysBeforeMonth += months[i].days;
    }
  }

  const startOffset =
    ((config.startingWeekdayIndex % weekLen) + weekLen) % weekLen;
  const yearOffset = (year - 1) * daysPerYear;
  const totalDays = yearOffset + daysBeforeMonth;

  return (((startOffset + totalDays) % weekLen) + weekLen) % weekLen;
}

export function getWeekdayForDate(
  config: CalendarConfig,
  date: CalendarDate,
): CalendarWeekday | null {
  const weekLen = config.weekdays.length;
  if (weekLen === 0) return null;

  const months = getSafeMonths(config);
  const clamped = clampDateToConfig(config, date);
  if (months[clamped.monthIndex]?.intercalary) return null;

  const monthOffset = getMonthStartOffset(
    config,
    clamped.year,
    clamped.monthIndex,
  );
  const idx = (monthOffset + (clamped.day - 1)) % weekLen;
  return config.weekdays[idx] ?? null;
}

/**
 * Retorna o número do dia no ano (1-based) para ordenação de estações.
 */
export function getDayOfYear(
  config: CalendarConfig,
  monthIndex: number,
  day: number,
): number {
  const months = getSafeMonths(config);
  const safeMonth = Math.min(months.length - 1, Math.max(0, monthIndex));
  let total = 0;
  for (let i = 0; i < safeMonth; i++) {
    total += months[i].days;
  }
  return total + Math.min(months[safeMonth].days, Math.max(1, day));
}

export function getSeasonForDate(
  config: CalendarConfig,
  date: CalendarDate,
): CalendarSeason | null {
  if (!config.seasons || config.seasons.length === 0) return null;

  const clamped = clampDateToConfig(config, date);
  const currentDoy = getDayOfYear(config, clamped.monthIndex, clamped.day);

  const sortedSeasons = config.seasons
    .map((season) => ({
      season,
      startDoy: getDayOfYear(config, season.startMonthIndex, season.startDay),
    }))
    .sort((a, b) => a.startDoy - b.startDoy);

  // Última estação cujo início é <= currentDoy; se nenhuma, é a última estação do ano anterior (wrap-around)
  let active = sortedSeasons[sortedSeasons.length - 1].season;
  for (const item of sortedSeasons) {
    if (item.startDoy <= currentDoy) {
      active = item.season;
    } else {
      break;
    }
  }

  return active;
}

export function formatYearDisplay(
  config: CalendarConfig,
  year: number,
): string {
  const parts = [
    config.yearPrefix.trim(),
    String(year),
    config.yearSuffix.trim(),
  ].filter(Boolean);
  return parts.join(" ");
}

export function formatCalendarDate(
  config: CalendarConfig,
  date: CalendarDate,
): string {
  const months = getSafeMonths(config);
  const clamped = clampDateToConfig(config, date);
  const monthName = months[clamped.monthIndex]?.name || "Mês";
  const yearText = formatYearDisplay(config, clamped.year);
  return `${clamped.day} de ${monthName}, ${yearText}`;
}

export function formatMonthYearHeader(
  config: CalendarConfig,
  year: number,
  monthIndex: number,
): string {
  const months = getSafeMonths(config);
  const safeMonth = Math.min(months.length - 1, Math.max(0, monthIndex));
  const monthName = months[safeMonth]?.name || "Mês";
  return `${monthName} ${formatYearDisplay(config, year)}`;
}
