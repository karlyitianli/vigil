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
  /** Indent level for sub-bullets, 0 to 3. Absent reads as 0. */
  indent?: number;
}

export const MAX_INDENT = 3;

export function clampIndent(indent: number | undefined): number {
  if (!indent || Number.isNaN(indent)) return 0;
  return Math.min(MAX_INDENT, Math.max(0, Math.floor(indent)));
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
    (b.done === undefined || typeof b.done === "boolean") &&
    (b.indent === undefined || typeof b.indent === "number")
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
      if (Array.isArray(blocks))
        store[day] = blocks.filter(isBlock).map((b) => ({ ...b, indent: clampIndent(b.indent) }));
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

// --- Block editing helpers -------------------------------------------------

/** Move the block at fromIndex to insertionIndex, an index into the
    original list from 0 to length. Dropping at its own slot, or the slot
    right after itself, returns the list unchanged. */
export function reorderBlocks(
  blocks: NoteBlock[],
  fromIndex: number,
  insertionIndex: number,
): NoteBlock[] {
  if (fromIndex < 0 || fromIndex >= blocks.length) return blocks;
  const target = Math.min(blocks.length, Math.max(0, insertionIndex));
  if (target === fromIndex || target === fromIndex + 1) return blocks;
  const next = [...blocks];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(target > fromIndex ? target - 1 : target, 0, moved);
  return next;
}

/** Markdown shortcut at the start of a block: "[]" makes a task, "-"
    makes a bullet. The caller triggers this on the space after the
    shortcut text, so only the exact shortcut matches here. */
export function shortcutKind(text: string): BlockKind | null {
  if (text === "[]") return "task";
  if (text === "-") return "bullet";
  return null;
}

/** Numbered markers count within a consecutive run at the same indent.
    A different kind or a shallower block resets deeper runs. */
export function numberedMarkers(blocks: NoteBlock[]): Map<string, number> {
  const map = new Map<string, number>();
  const counters = new Map<number, number>();
  for (const block of blocks) {
    const indent = clampIndent(block.indent);
    for (const level of [...counters.keys()]) {
      if (level > indent) counters.delete(level);
    }
    if (block.kind === "numbered") {
      const next = (counters.get(indent) ?? 0) + 1;
      counters.set(indent, next);
      map.set(block.id, next);
    } else {
      counters.delete(indent);
    }
  }
  return map;
}

/** Snap minutes to a 15 minute increment, clamped to the calendar grid,
    6 AM to midnight, leaving room for the given duration. */
export function snapDropStart(minutes: number, duration: number): number {
  const snapped = Math.round(minutes / 15) * 15;
  return Math.min(1440 - duration, Math.max(360, snapped));
}

/** Minutes from midnight for a y offset inside the calendar grid, whose
    first hour line sits half a row below the grid top. */
export function minutesFromGridOffset(offsetY: number, rowH = 36, firstHour = 6): number {
  return firstHour * 60 + ((offsetY - rowH / 2) / rowH) * 60;
}

function formatTimeField(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const meridiem = h24 >= 12 ? "pm" : "am";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h}${meridiem}` : `${h}:${String(m).padStart(2, "0")}${meridiem}`;
}

/** Time field text for a task dropped on the calendar at startMinutes.
    An existing parseable range keeps its duration, otherwise one hour.
    Returns the patch to apply, stripping a range typed in the title so
    the title does not carry stale times next to the new field. */
export function calendarDropPatch(
  block: NoteBlock,
  startMinutes: number,
): Partial<NoteBlock> {
  const fromField = block.time ? parseTimeRange(block.time) : null;
  const titleMatch = fromField ? null : RANGE_RE.exec(block.text);
  const fromTitle = titleMatch ? parseTimeRange(block.text) : null;
  const existing = fromField ?? fromTitle;
  const duration = existing ? existing.end - existing.start : 60;
  const start = snapDropStart(startMinutes, duration);
  const time = `${formatTimeField(start)} - ${formatTimeField(start + duration)}`;
  if (fromTitle && titleMatch) {
    const text = block.text.slice(0, titleMatch.index).replace(/\s+at\s*$/i, "").trim();
    return { time, text: text || block.text };
  }
  return { time };
}
