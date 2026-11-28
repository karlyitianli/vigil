// Date helpers that work on "YYYY-MM-DD" keys only, so nothing depends on
// the viewer's timezone. All arithmetic goes through UTC.

export type DateKey = string; // "YYYY-MM-DD"

export function parseKey(key: DateKey): { y: number; m: number; d: number } {
  return {
    y: Number(key.slice(0, 4)),
    m: Number(key.slice(5, 7)),
    d: Number(key.slice(8, 10)),
  };
}

export function toKey(y: number, m: number, d: number): DateKey {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function toUTCDate(key: DateKey): Date {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTCDate(dt: Date): DateKey {
  return toKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(key: DateKey, n: number): DateKey {
  const dt = toUTCDate(key);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTCDate(dt);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((toUTCDate(b).getTime() - toUTCDate(a).getTime()) / 86400000);
}

/** 0 = Sunday .. 6 = Saturday. */
export function dayOfWeek(key: DateKey): number {
  return toUTCDate(key).getUTCDay();
}

export function isWeekend(key: DateKey): boolean {
  const dow = dayOfWeek(key);
  return dow === 0 || dow === 6;
}

/** Weeks run Monday to Sunday. */
export function startOfWeek(key: DateKey): DateKey {
  const dow = dayOfWeek(key);
  const sinceMonday = (dow + 6) % 7;
  return addDays(key, -sinceMonday);
}

export function endOfWeek(key: DateKey): DateKey {
  return addDays(startOfWeek(key), 6);
}

export function monthKeyOf(key: DateKey): string {
  return key.slice(0, 7); // "YYYY-MM"
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export interface DateRange {
  start: DateKey;
  end: DateKey; // inclusive
}

export function rangeForDay(key: DateKey): DateRange {
  return { start: key, end: key };
}

export function rangeForWeek(key: DateKey): DateRange {
  return { start: startOfWeek(key), end: endOfWeek(key) };
}

export function rangeForMonth(key: DateKey): DateRange {
  const { y, m } = parseKey(key);
  return { start: toKey(y, m, 1), end: toKey(y, m, daysInMonth(y, m)) };
}

export function rangeForQuarter(key: DateKey): DateRange {
  const { y, m } = parseKey(key);
  const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
  const qEndMonth = qStartMonth + 2;
  return {
    start: toKey(y, qStartMonth, 1),
    end: toKey(y, qEndMonth, daysInMonth(y, qEndMonth)),
  };
}

export function rangeForYear(key: DateKey): DateRange {
  const { y } = parseKey(key);
  return { start: toKey(y, 1, 1), end: toKey(y, 12, 31) };
}

/** The range of the same length immediately before the given one. */
export function previousRange(range: DateRange): DateRange {
  const len = diffDays(range.start, range.end) + 1;
  return { start: addDays(range.start, -len), end: addDays(range.start, -1) };
}

/** Every day key in the range, inclusive. Capped at 400 days. */
export function eachDay(range: DateRange): DateKey[] {
  const days: DateKey[] = [];
  let cur = range.start;
  while (cur <= range.end && days.length < 400) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function formatDay(key: DateKey): string {
  const { y, m, d } = parseKey(key);
  return `${DAY_NAMES[dayOfWeek(key)]}, ${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

export function formatRange(range: DateRange): string {
  const a = parseKey(range.start);
  const b = parseKey(range.end);
  if (range.start === range.end) return formatDay(range.start);
  if (a.y === b.y && a.m === b.m) return `${MONTH_NAMES[a.m - 1]} ${a.d} to ${b.d}, ${a.y}`;
  if (a.y === b.y) return `${MONTH_NAMES[a.m - 1]} ${a.d} to ${MONTH_NAMES[b.m - 1]} ${b.d}, ${a.y}`;
  return `${formatDay(range.start)} to ${formatDay(range.end)}`;
}
