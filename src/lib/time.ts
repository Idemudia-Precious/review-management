/**
 * All scheduling is in West Africa Time (Africa/Lagos, UTC+1, no DST).
 *
 * Conventions used throughout the app:
 *  - A "date key" is a WAT calendar date string `YYYY-MM-DD`.
 *  - A "month key" is a WAT calendar month string `YYYY-MM`.
 *  - Review.date is a Postgres DATE; Prisma hands it back as a JS Date at
 *    00:00 UTC of that calendar day, so `dateKeyFromDbDate` reads UTC parts.
 *  - Instants (deadlines, session start/end) are real JS Dates.
 */

export const TIME_ZONE = "Africa/Lagos";
/** Nigeria has observed UTC+1 year-round since 1919; it has no DST. */
const WAT_OFFSET_MS = 60 * 60 * 1000;

export const SESSION_START_HOUR = 11; // 11:00 WAT
export const SESSION_DURATION_MIN = 60; // until 12:00 WAT

export type DateKey = string;
export type MonthKey = string;

const MONTH_KEY_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DATE_KEY_RE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const pad = (n: number) => String(n).padStart(2, "0");

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && MONTH_KEY_RE.test(value);
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !DATE_KEY_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  return probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
}

export function parseMonthKey(key: MonthKey): { year: number; month: number } {
  const match = MONTH_KEY_RE.exec(key);
  if (!match) throw new Error(`Invalid month key: ${key}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

export function monthKeyOf(dateKey: DateKey): MonthKey {
  return dateKey.slice(0, 7);
}

/** WAT wall-clock parts for an instant. */
export function watParts(instant: Date) {
  const shifted = new Date(instant.getTime() + WAT_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekday: shifted.getUTCDay(), // 0 = Sunday
  };
}

export function todayDateKey(now: Date = new Date()): DateKey {
  const p = watParts(now);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function currentMonthKey(now: Date = new Date()): MonthKey {
  const p = watParts(now);
  return `${p.year}-${pad(p.month)}`;
}

export function addMonths(key: MonthKey, delta: number): MonthKey {
  const { year, month } = parseMonthKey(key);
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function compareMonthKeys(a: MonthKey, b: MonthKey): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Convert a DateKey to the Date Prisma expects for a `@db.Date` column. */
export function dbDateFromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function dateKeyFromDbDate(date: Date): DateKey {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Instant at which WAT wall-clock `YYYY-MM-DD hh:mm` occurs. */
export function watInstant(key: DateKey, hour = 0, minute = 0): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour, minute) - WAT_OFFSET_MS);
}

export function sessionStart(key: DateKey): Date {
  return watInstant(key, SESSION_START_HOUR, 0);
}

export function sessionEnd(key: DateKey): Date {
  return new Date(sessionStart(key).getTime() + SESSION_DURATION_MIN * 60_000);
}

export function isWeekday(key: DateKey): boolean {
  const [y, m, d] = key.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow >= 1 && dow <= 5;
}

/** All Monday–Friday dates of a month, in order. */
export function weekdaysInMonth(key: MonthKey): DateKey[] {
  const { year, month } = parseMonthKey(key);
  const days: DateKey[] = [];
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let d = 1; d <= last; d++) {
    const dk = `${year}-${pad(month)}-${pad(d)}`;
    if (isWeekday(dk)) days.push(dk);
  }
  return days;
}

/**
 * Booking lock for a month: hosting and sign-ups close at 11:59 PM WAT on the
 * last day of the preceding month. We treat the whole 23:59 minute as open, so
 * the lock takes effect at 00:00 WAT on the 1st of the month.
 */
export function lockInstant(key: MonthKey): Date {
  return watInstant(`${key}-01`, 0, 0);
}

/** The displayed deadline: 23:59 WAT on the last day of the preceding month. */
export function displayDeadline(key: MonthKey): Date {
  return new Date(lockInstant(key).getTime() - 60_000);
}

// ── Formatting ────────────────────────────────────────────────────────────────

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const cacheKey = JSON.stringify(options);
  let f = fmtCache.get(cacheKey);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, ...options });
    fmtCache.set(cacheKey, f);
  }
  return f;
}

export function formatMonth(key: MonthKey): string {
  const { year, month } = parseMonthKey(key);
  return fmt({ month: "long", year: "numeric" }).format(new Date(Date.UTC(year, month - 1, 15, 12)));
}

/** "Mon 5 Jan" */
export function formatDateShort(key: DateKey): string {
  return fmt({ weekday: "short", day: "numeric", month: "short" }).format(sessionStart(key));
}

/** "Monday, 5 January 2027" */
export function formatDateLong(key: DateKey): string {
  return fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    sessionStart(key),
  );
}

/** "31 Dec 2026, 23:59 WAT" */
export function formatInstant(instant: Date): string {
  return `${fmt({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(instant)} WAT`;
}

export function formatSessionWindow(): string {
  return "11:00–12:00 WAT";
}

export function dayOfMonth(key: DateKey): number {
  return Number(key.slice(8, 10));
}

/** 1 = Monday … 5 = Friday */
export function weekdayIndex(key: DateKey): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
