const IST_TIMEZONE = "Asia/Kolkata";

const istYmdFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const istDisplayFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const istWeekdayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  weekday: "long",
});

const istHourFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: IST_TIMEZONE,
  hour: "numeric",
  hourCycle: "h23",
});

const istClockTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export type ISTTimeOfDay =
  | "morning"
  | "afternoon"
  | "evening"
  | "night"
  | "late_night";

export type ISTTimeContext = {
  hour: number;
  timeOfDay: ISTTimeOfDay;
  greeting: string;
  clockTime: string;
  weekday: string;
};

/**
 * Returns today's calendar date in Asia/Kolkata as YYYY-MM-DD.
 */
export function getTodayISTDateString(offsetDays = 0): string {
  const target = new Date(Date.now() + offsetDays * 86_400_000);
  return istYmdFormatter.format(target);
}

/**
 * Returns full IST clock, day-of-week, time bucket, and greeting context.
 */
export function getISTTimeContext(now: Date = new Date()): ISTTimeContext {
  const parsedHour = Number(istHourFormatter.format(now));
  const hour = Number.isFinite(parsedHour) ? parsedHour % 24 : 12;
  const clockTime = `${istClockTimeFormatter.format(now)} IST`;
  const weekday = istWeekdayFormatter.format(now);

  let timeOfDay: ISTTimeOfDay;
  let greeting: string;

  if (hour >= 5 && hour < 12) {
    timeOfDay = "morning";
    greeting = "Good morning";
  } else if (hour >= 12 && hour < 17) {
    timeOfDay = "afternoon";
    greeting = "Good afternoon";
  } else if (hour >= 17 && hour < 21) {
    timeOfDay = "evening";
    greeting = "Good evening";
  } else if (hour >= 21) {
    timeOfDay = "night";
    greeting = "Good evening";
  } else {
    timeOfDay = "late_night";
    greeting = "Up late";
  }

  return {
    hour,
    timeOfDay,
    greeting,
    clockTime,
    weekday,
  };
}

/**
 * Returns a time-of-day greeting in Asia/Kolkata.
 */
export function getISTGreeting(): string {
  return getISTTimeContext().greeting;
}

/**
 * Returns e.g. "Saturday, 06/12/2026" in Asia/Kolkata.
 */
export function getTodayISTDisplayLabel(): string {
  const now = new Date();
  return `${istWeekdayFormatter.format(now)}, ${istDisplayFormatter.format(now)}`;
}

/**
 * Returns whole calendar days from startYmd to endYmd (positive if endYmd > startYmd).
 */
export function diffCalendarDays(startYmd: string, endYmd: string): number {
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startYmd);
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endYmd);
  if (!startMatch || !endMatch) return 0;

  const startUtc = Date.UTC(
    Number(startMatch[1]),
    Number(startMatch[2]) - 1,
    Number(startMatch[3])
  );
  const endUtc = Date.UTC(
    Number(endMatch[1]),
    Number(endMatch[2]) - 1,
    Number(endMatch[3])
  );

  return Math.round((endUtc - startUtc) / 86_400_000);
}

/**
 * Formats a YYYY-MM-DD date string or ISO timestamp as DD/MM/YYYY in IST.
 */
export function formatDateDDMMYYYY(
  value: string | null | undefined
): string | null {
  if (!value) return null;

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (ymdMatch) {
    const [, year, month, day] = ymdMatch;
    return `${day}/${month}/${year}`;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return istDisplayFormatter.format(parsed);
}

/**
 * Converts a YYYY-MM-DD date or ISO timestamp to YYYY-MM-DD (in IST) for <input type="date">.
 */
export function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  if (value.length === 10 && ymdMatch) {
    return ymdMatch[1];
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return istYmdFormatter.format(parsed);
}

export function parseYmd(ymd: string): {
  year: number;
  month: number; // 1..12
  day: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) {
    const fallback = getTodayISTDateString(0);
    return parseYmd(fallback);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function formatYmd(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function addDaysYmd(ymd: string, deltaDays: number): string {
  const { year, month, day } = parseYmd(ymd);
  return formatYmd(year, month, day + deltaDays);
}

export function addMonthsToYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
  };
}

/**
 * Returns YYYY-MM-DD grid cells (Mon–Sun) covering the given 1-indexed month.
 */
export function getMonthGridDays(year: number, month: number): string[] {
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  // Convert Sun=0..Sat=6 -> Mon=0..Sun=6
  const startOffset = (firstDay.getUTCDay() + 6) % 7;
  const lastDay = new Date(Date.UTC(year, month, 0));
  const endOffset = 6 - ((lastDay.getUTCDay() + 6) % 7);

  const totalDays = lastDay.getUTCDate() + startOffset + endOffset;
  const startYmd = formatYmd(year, month, 1 - startOffset);

  return Array.from({ length: totalDays }, (_, idx) =>
    addDaysYmd(startYmd, idx)
  );
}

/**
 * Returns 7 YYYY-MM-DD strings (Mon–Sun) containing the anchor date.
 */
export function getWeekDays(anchorYmd: string): string[] {
  const { year, month, day } = parseYmd(anchorYmd);
  const d = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (d.getUTCDay() + 6) % 7;
  const mondayYmd = addDaysYmd(anchorYmd, -mondayOffset);

  return Array.from({ length: 7 }, (_, idx) => addDaysYmd(mondayYmd, idx));
}

const monthYearFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

const shortDayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  weekday: "short",
});

export function formatMonthYearTitle(year: number, month: number): string {
  return monthYearFormatter.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatWeekdayShort(ymd: string): string {
  const { year, month, day } = parseYmd(ymd);
  return shortDayFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}
