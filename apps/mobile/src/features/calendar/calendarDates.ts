/**
 * Asia/Jerusalem date math for the calendar view (calendar-view AC2, AC4). The appointment API's
 * range query is half-open on ISO instants, and "which day is this" / "has it passed" are evaluated in
 * Israel time (CLAUDE.md), so every boundary here is an Israel-local midnight resolved to a UTC instant.
 *
 * Like `@/ui/hebrewDate`, Intl is used only to read the Israel calendar clock; Hebrew names are spelled
 * out so we don't depend on an `he` locale that not every engine ships.
 */
import { APP_TIME_ZONE } from '@/ui/hebrewDate';

/** The timeline window the mockups draw (09:00–19:00, Calendar.html / Calendar.ipad.html). */
export const TIMELINE_START_HOUR = 9;
export const TIMELINE_END_HOUR = 19;

/** Column headers א׳…ש׳, indexed by weekday (0 = Sunday … 6 = Saturday). */
export const ISRAEL_WEEKDAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

interface IsraelClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** The Israel wall-clock year/month/day/hour/minute at `date`. */
function israelClock(date: Date): IsraelClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // Midnight reads as hour 24 in some engines' hourCycle; normalise it to 0.
  const hour = get('hour') % 24;
  return { year: get('year'), month: get('month'), day: get('day'), hour, minute: get('minute') };
}

/** 0 = Sunday … 6 = Saturday for an Israel calendar date (locale-free, matching `@/ui/hebrewDate`). */
export function israelWeekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** "YYYY-MM-DD" of an instant as seen in Israel — the key appointments are grouped by, per day/column. */
export function israelDayKey(iso: string): string {
  const { year, month, day } = israelClock(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * The UTC instant of 00:00 Israel time on a given Israel calendar date. Two-pass so it stays correct
 * across the DST offset change (Israel is UTC+2 or +3).
 */
export function startOfIsraelDayUtc(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0);
  const c = israelClock(new Date(guess));
  const shown = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute);
  const offset = shown - guess; // how far ahead of UTC Israel is at this moment
  return new Date(guess - offset);
}

/**
 * The result of composing an appointment's `startAt` from the editor's date/time fields (appointment-editor
 * AC5): a DST-correct ISO instant, or a typed invalid when the entered components don't form a real
 * Asia/Jerusalem date and time. The editor blocks save on `ok: false` rather than producing a bad instant.
 */
export type ComposeStartAtResult = { ok: true; iso: string } | { ok: false };

/**
 * Composes the UTC instant of an Israel wall-clock date and time, mirroring {@link startOfIsraelDayUtc}'s
 * two-pass offset resolution so it stays correct across the UTC+2/+3 DST change. Validates first: every
 * component must be an integer, the month/day a real calendar date (leap years included) and the time a
 * valid 24-hour clock — otherwise `{ ok: false }`.
 */
export function composeIsraelStartAt(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): ComposeStartAtResult {
  if (![year, month, day, hour, minute].every(Number.isInteger)) return { ok: false };
  if (month < 1 || month > 12) return { ok: false };
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return { ok: false };
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return { ok: false };

  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const c = israelClock(new Date(guess));
  const shown = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute);
  const offset = shown - guess; // how far ahead of UTC Israel is at this moment
  return { ok: true, iso: new Date(guess - offset).toISOString() };
}

/** 00:00 Israel of the calendar day `offsetDays` after the Israel day containing `date`. */
function israelMidnightPlus(date: Date, offsetDays: number): Date {
  const c = israelClock(date);
  const shifted = new Date(Date.UTC(c.year, c.month - 1, c.day + offsetDays));
  return startOfIsraelDayUtc(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

/** The half-open `[from, to)` ISO range of the Israel day containing `date` (one day of appointments). */
export function dayRange(date: Date): { from: string; to: string } {
  return {
    from: israelMidnightPlus(date, 0).toISOString(),
    to: israelMidnightPlus(date, 1).toISOString(),
  };
}

/** The seven Israel-midnight instants of the Sunday-start week containing `date` (Sun … Sat). */
export function weekDays(date: Date): Date[] {
  const c = israelClock(date);
  const weekday = israelWeekday(c.year, c.month, c.day);
  return Array.from({ length: 7 }, (_, i) => israelMidnightPlus(date, i - weekday));
}

/** The half-open `[from, to)` ISO range of the Sunday-start week containing `date` (the API query). */
export function weekRange(date: Date): { from: string; to: string } {
  const days = weekDays(date);
  return { from: days[0].toISOString(), to: israelMidnightPlus(days[6], 1).toISOString() };
}

/**
 * Minutes from the top of the timeline (09:00 Israel) to an instant's Israel time-of-day — the appointment
 * block's `top`, before the screen scales it by its per-hour pixel height. Independent of which day the
 * instant falls on; can be negative (before 09:00) or exceed the window, which the screen clamps.
 */
export function minutesFromTimelineStart(iso: string): number {
  const { hour, minute } = israelClock(new Date(iso));
  return hour * 60 + minute - TIMELINE_START_HOUR * 60;
}

/** Same offset for "now" — positions the red now-line (AC4). */
export function nowMinutesFromTimelineStart(now: Date = new Date()): number {
  return minutesFromTimelineStart(now.toISOString());
}

/** Whether two instants fall on the same Israel calendar day (e.g. is this column today?). */
export function isSameIsraelDay(a: Date, b: Date): boolean {
  return israelDayKey(a.toISOString()) === israelDayKey(b.toISOString());
}

/** "HH:MM" of an instant as seen in Israel — an appointment's start time on its block. */
export function formatIsraelTime(iso: string): string {
  const { hour, minute } = israelClock(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hour)}:${pad(minute)}`;
}

/** The day-of-month (1–31) of an Israel-local date — the number shown on a week-strip cell. */
export function israelDayNumber(date: Date): number {
  return israelClock(date).day;
}

/** The Israel calendar month (`year`, 1-based `month`) containing `date` — drives the iPad mini-month. */
export function israelMonth(date: Date): { year: number; month: number } {
  const { year, month } = israelClock(date);
  return { year, month };
}

/** 00:00 Israel of the first day of the month `delta` months from `date`'s Israel month (mini-month nav). */
export function addIsraelMonths(date: Date, delta: number): Date {
  const { year, month } = israelMonth(date);
  const index = month - 1 + delta; // 0-based month index, may be out of range
  const y = year + Math.floor(index / 12);
  const m = ((index % 12) + 12) % 12;
  return startOfIsraelDayUtc(y, m + 1, 1);
}

/**
 * The iPad mini-month grid (Sunday-first) for `date`'s Israel month: leading `null`s pad the first row to
 * the weekday of the 1st, then each day as its 00:00 Israel instant. Pure calendar math — no appointment
 * data (the mockup's mini-month carries none).
 */
export function monthGridCells(date: Date): (Date | null)[] {
  const { year, month } = israelMonth(date);
  const firstWeekday = israelWeekday(year, month, 1);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (Date | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(startOfIsraelDayUtc(year, month, day));
  }
  return cells;
}
