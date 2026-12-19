/**
 * Timezone-aware date helpers.
 *
 * Due dates are stored as absolute UTC instants. All grouping ("today",
 * "overdue", day buckets) is computed in the user's configured timezone so
 * the app behaves correctly across devices and DST boundaries.
 */

const partsCache = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let dtf = partsCache.get(tz);
  if (!dtf) {
    dtf = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    partsCache.set(tz, dtf);
  }
  return dtf;
}

export function safeTimezone(tz?: string | null): string {
  if (!tz) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

type WallParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function wallPartsInTz(date: Date, tz: string): WallParts {
  const parts = formatter(tz).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** YYYY-MM-DD of an instant, in the given timezone. */
export function ymdInTz(date: Date, tz: string): string {
  const p = wallPartsInTz(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/**
 * Converts a wall-clock time in `tz` to the UTC instant.
 * Iterates twice to resolve DST offset changes correctly.
 */
export function zonedToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  tz: string,
): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = wallPartsInTz(new Date(guess), tz);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    guess += wall - asUtc;
  }
  return new Date(guess);
}

export function startOfDayInTz(date: Date, tz: string): Date {
  const p = wallPartsInTz(date, tz);
  return zonedToUtc(p.year, p.month, p.day, 0, 0, 0, tz);
}

export function endOfDayInTz(date: Date, tz: string): Date {
  const p = wallPartsInTz(date, tz);
  return new Date(zonedToUtc(p.year, p.month, p.day, 23, 59, 59, tz).getTime() + 999);
}

/** Monday 00:00 in the given timezone (for "this week" stats). */
export function startOfWeekInTz(date: Date, tz: string): Date {
  const p = wallPartsInTz(date, tz);
  const noonish = Date.UTC(p.year, p.month - 1, p.day);
  const dow = new Date(noonish).getUTCDay(); // 0 = Sunday
  const daysSinceMonday = (dow + 6) % 7;
  const monday = new Date(noonish - daysSinceMonday * 86_400_000);
  return zonedToUtc(
    monday.getUTCFullYear(),
    monday.getUTCMonth() + 1,
    monday.getUTCDate(),
    0,
    0,
    0,
    tz,
  );
}

export const INVALID_DATE = Symbol("invalid-date");

/** Pure calendar check (UTC roundtrip — no timezone involved). */
function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (year < 1900 || year > 2999) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

/**
 * Parses a `<input type="date">` / `datetime-local` value.
 * Date-only values are due at the END of that day in the user's timezone.
 * Returns null for "no due date", or INVALID_DATE for malformed input.
 */
export function dueInputToUtc(
  value: string,
  tz: string,
): Date | null | typeof INVALID_DATE {
  const v = value.trim();
  if (!v) return null;
  const normalized = v.replace(" ", "T");
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      const [y, m, d] = normalized.split("-").map(Number);
      if (!isRealCalendarDate(y, m, d)) return INVALID_DATE;
      return endOfDayInTz(zonedToUtc(y, m, d, 0, 0, 0, tz), tz);
    }
    const m = normalized.match(
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
    );
    if (!m) return INVALID_DATE;
    const [y, mo, d, h, mi] = [1, 2, 3, 4, 5].map((i) => Number(m[i]));
    const s = Number(m[6] ?? "0");
    if (!isRealCalendarDate(y, mo, d)) return INVALID_DATE;
    if (h > 23 || mi > 59 || s > 59) return INVALID_DATE;
    const date = zonedToUtc(y, mo, d, h, mi, s, tz);
    return Number.isNaN(date.getTime()) ? INVALID_DATE : date;
  } catch {
    return INVALID_DATE;
  }
}

/** Formats a Date as a `datetime-local` value in the user's timezone. */
export function toDatetimeLocalValue(date: Date, tz: string): string {
  const p = wallPartsInTz(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/* ------------------------------------------------------------ labelling */

export type DueTone = "overdue" | "due-soon" | "today" | "later" | "none";

export function dueLabel(
  dueAt: Date | null,
  tz: string,
  now = new Date(),
): { label: string; tone: DueTone; isOverdue: boolean } {
  if (!dueAt) return { label: "No due date", tone: "none", isOverdue: false };

  const today = ymdInTz(now, tz);
  const due = ymdInTz(dueAt, tz);
  const isOverdue = dueAt.getTime() < now.getTime();

  const time = new Intl.DateTimeFormat("en", {
    timeZone: tz,
    hour: "numeric",
    minute: "2-digit",
  }).format(dueAt);

  if (due === today) {
    return { label: `Today, ${time}`, tone: isOverdue ? "overdue" : "today", isOverdue };
  }

  const diffDays = Math.round(
    (new Date(`${due}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) /
      86_400_000,
  );

  if (diffDays === -1) {
    return { label: `Yesterday, ${time}`, tone: "overdue", isOverdue: true };
  }
  if (diffDays < -1) {
    return {
      label: `${formatDateShort(dueAt, tz)} · ${time}`,
      tone: "overdue",
      isOverdue: true,
    };
  }
  if (diffDays === 1) {
    return {
      label: `Tomorrow, ${time}`,
      tone: isOverdue ? "overdue" : "due-soon",
      isOverdue,
    };
  }
  if (diffDays > 1 && diffDays <= 6) {
    const weekday = new Intl.DateTimeFormat("en", {
      timeZone: tz,
      weekday: "short",
    }).format(dueAt);
    return {
      label: `${weekday}, ${formatDateShort(dueAt, tz)}`,
      tone: diffDays <= 3 ? "due-soon" : "later",
      isOverdue: false,
    };
  }
  return {
    label: `${formatDateShort(dueAt, tz)}`,
    tone: isOverdue ? "overdue" : "later",
    isOverdue,
  };
}

export function formatDateShort(date: Date, tz: string): string {
  return new Intl.DateTimeFormat("en", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    year:
      ymdInTz(date, tz).slice(0, 4) === ymdInTz(new Date(), tz).slice(0, 4)
        ? undefined
        : "numeric",
  }).format(date);
}

export function formatDayHeading(date: Date, tz: string, now = new Date()): string {
  const today = ymdInTz(now, tz);
  const key = ymdInTz(date, tz);
  if (key === today) return "Today";
  const tomorrow = new Date(now.getTime() + 86_400_000);
  if (key === ymdInTz(tomorrow, tz)) return "Tomorrow";
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (key === ymdInTz(yesterday, tz)) return "Yesterday";
  return new Intl.DateTimeFormat("en", {
    timeZone: tz,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

/** Groups items with a due date into day buckets starting from `from` in `tz`. */
export function groupByDueDay<T extends { dueAt: Date | null }>(
  items: T[],
  tz: string,
  from: Date,
  days: number,
): { key: string; heading: string; items: T[] }[] {
  const buckets = new Map<string, { key: string; heading: string; items: T[] }>();
  const start = startOfDayInTz(from, tz);
  for (let i = 0; i < days; i++) {
    const day = new Date(start.getTime() + i * 86_400_000);
    const key = ymdInTz(day, tz);
    buckets.set(key, { key, heading: formatDayHeading(day, tz, from), items: [] });
  }
  for (const item of items) {
    if (!item.dueAt) continue;
    const key = ymdInTz(item.dueAt, tz);
    const bucket = buckets.get(key);
    if (bucket) bucket.items.push(item);
  }
  return [...buckets.values()].filter((b) => b.items.length > 0);
}

/** Groups by completion day (Today / Yesterday / weekday / earlier). */
export function groupByCompletedDay<T extends { completedAt: Date | null }>(
  items: T[],
  tz: string,
  now = new Date(),
): { key: string; heading: string; items: T[] }[] {
  const groups: { key: string; heading: string; items: T[] }[] = [];
  const index = new Map<string, { key: string; heading: string; items: T[] }>();
  const sorted = [...items].sort(
    (a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0),
  );
  for (const item of sorted) {
    if (!item.completedAt) continue;
    const key = ymdInTz(item.completedAt, tz);
    let group = index.get(key);
    if (!group) {
      group = { key, heading: formatDayHeading(item.completedAt, tz, now), items: [] };
      index.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

/** "3 minutes ago" / "in 2 days" style label. */
export function relativeLabel(date: Date, now = new Date()): string {
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const diffMs = date.getTime() - now.getTime();
  const abs = Math.abs(diffMs);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
    ["second", 1000],
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms || unit === "second") {
      return rtf.format(Math.round(diffMs / ms), unit);
    }
  }
  return "just now";
}
