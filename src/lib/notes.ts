// Notes blocks model for the Notes view. Local-only: blocks persist per
// calendar day in localStorage, keyed by DateKey ("YYYY-MM-DD"). The
// calendar panel derives its events from timed tasks, so a task's time
// range text is the single source of truth for both panels.

import type { DateKey } from "@/lib/dates";
import { newId } from "@/lib/tasks";

export type BlockKind = "task" | "bullet" | "numbered" | "text";

export interface NoteBlock {
  id: string;
  kind: BlockKind;
  text: string;
  /** Task time range as typed, e.g. "8am - 10am". Tasks only. */
  time?: string;
  done?: boolean;
}

export const NOTES_STORAGE_KEY = "vigil.notes.v1";

type NotesStore = Record<string, NoteBlock[]>;

export function emptyBlock(kind: BlockKind = "task"): NoteBlock {
  return kind === "task"
    ? { id: newId(), kind, text: "", done: false }
    : { id: newId(), kind, text: "" };
}

function isBlock(value: unknown): value is NoteBlock {
  if (!value || typeof value !== "object") return false;
  const b = value as NoteBlock;
  return (
    typeof b.id === "string" &&
    (b.kind === "task" || b.kind === "bullet" || b.kind === "numbered" || b.kind === "text") &&
    typeof b.text === "string" &&
    (b.time === undefined || typeof b.time === "string") &&
    (b.done === undefined || typeof b.done === "boolean")
  );
}

function readStore(): NotesStore {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const store: NotesStore = {};
    for (const [day, blocks] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(blocks)) store[day] = blocks.filter(isBlock);
    }
    return store;
  } catch {
    return {};
  }
}

/** Blocks for a day, or null when the day has never been stored. A fresh
    day starts empty, with one empty task block and no sample content. */
export function loadBlocks(day: DateKey): NoteBlock[] | null {
  const store = readStore();
  return day in store ? store[day] : null;
}

export function saveBlocks(day: DateKey, blocks: NoteBlock[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    const store = readStore();
    store[day] = blocks;
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage full or blocked; the in-memory list keeps working.
  }
}

// --- Time ranges -----------------------------------------------------------

export interface TimeRange {
  /** Minutes from local midnight. */
  start: number;
  end: number;
}

const TIME_TOKEN = String.raw`(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?(?![a-z])`;
const RANGE_RE = new RegExp(
  String.raw`${TIME_TOKEN}\s*(?:-|–|—|to)\s*${TIME_TOKEN}`,
  "i",
);

function toMinutes(hour: string, minute: string | undefined, meridiem: string | undefined): number | null {
  let h = Number(hour);
  const m = minute ? Number(minute) : 0;
  if (m > 59) return null;
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    const pm = meridiem.toLowerCase().startsWith("p");
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  } else if (h > 23) {
    return null;
  }
  return h * 60 + m;
}

/** Parse "8am - 10am", "5pm - 7:25pm", "9a - 2", "9:00 – 11:00 AM", "14:00-15:30".
    A missing meridiem on one side inherits the other side, rolling forward
    when that would invert the range ("11 - 1pm" reads as 11am to 1pm). */
export function parseTimeRange(text: string): TimeRange | null {
  const match = RANGE_RE.exec(text);
  if (!match) return null;
  const [, h1, m1, mer1, h2, m2, mer2] = match;
  let start = toMinutes(h1, m1, mer1 ?? mer2);
  let end = toMinutes(h2, m2, mer2 ?? mer1);
  if (start === null || end === null) return null;
  if (end <= start) {
    // "11am - 12" with the meridiem only on the start, or a range that
    // crosses noon: push the end forward 12 hours when that fixes it.
    if (end + 720 > start && end + 720 <= 1440) end += 720;
    else if (start >= 720 && start - 720 < end) start -= 720;
    else return null;
  }
  if (end <= start || end > 1440) return null;
  return { start, end };
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: number;
  end: number;
}

/** Events derived from timed tasks. The time field wins; a range typed at
    the end of the title also counts, with the range stripped from the
    title shown on the calendar. */
export function eventsFromBlocks(blocks: NoteBlock[]): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const block of blocks) {
    if (block.kind !== "task") continue;
    const fromField = block.time ? parseTimeRange(block.time) : null;
    if (fromField) {
      events.push({ id: block.id, title: block.text.trim(), ...fromField });
      continue;
    }
    const match = RANGE_RE.exec(block.text);
    if (!match) continue;
    const range = parseTimeRange(block.text);
    if (!range) continue;
    const title = block.text.slice(0, match.index).replace(/\s+at\s*$/i, "").trim();
    events.push({ id: block.id, title: title || block.text.trim(), ...range });
  }
  return events.sort((a, b) => a.start - b.start || a.end - b.end);
}

/** "9:00 AM" style label for a minutes-from-midnight value. */
export function formatClock(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const meridiem = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${meridiem}`;
}
