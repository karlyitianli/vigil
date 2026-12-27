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

/** Split one block at a textarea selection for Enter. Text before the
    selection stays on the original block, selected text is removed,
    and text after the selection moves to a new block of the same kind
    and indent. A split task starts unchecked, original done state is
    preserved on the first block. */
export function splitNoteBlock(
  block: NoteBlock,
  selectionStart: number,
  selectionEnd: number,
): [NoteBlock, NoteBlock] {
  const start = Math.min(block.text.length, Math.max(0, Math.min(selectionStart, selectionEnd)));
  const end = Math.min(block.text.length, Math.max(start, Math.max(selectionStart, selectionEnd)));
  const indent = clampIndent(block.indent);
  const first: NoteBlock = { ...block, text: block.text.slice(0, start), indent };
  const second: NoteBlock = {
    ...emptyBlock(block.kind),
    text: block.text.slice(end),
    indent,
  };
  return [first, second];
}

/** Plain-text form of a block list for the clipboard, readable when
    pasted into Google Docs and parseable back by parsePastedBlocks:
    two spaces per indent level, "- " bullets, "- [ ]" and "- [x]"
    tasks, real numbered markers, plain text lines as-is. Multiline
    block text keeps its line breaks, continuation lines indented to
    align under the marker text. URLs and inline times ride along in
    the text unchanged. */
export function serializeBlocks(blocks: NoteBlock[]): string {
  const markers = numberedMarkers(blocks);
  return blocks
    .map((block) => {
      const pad = "  ".repeat(clampIndent(block.indent));
      const marker =
        block.kind === "task"
          ? `- [${block.done ? "x" : " "}] `
          : block.kind === "bullet"
            ? "- "
            : block.kind === "numbered"
              ? `${markers.get(block.id) ?? 1}. `
              : "";
      const [first, ...rest] = block.text.split("\n");
      const continuation = rest.map((line) => `${pad}${" ".repeat(marker.length)}${line}`);
      return [`${pad}${marker}${first}`, ...continuation].join("\n");
    })
    .join("\n");
}

/** Parse pasted plain text into blocks. Bullets ("-", "*", "•"),
    tasks ("- [ ]", "- [x]", "[ ]", "☐", "☑"), and numbered items
    ("1.", "1)") keep their kind; other lines become text blocks.
    Leading tabs or pairs of spaces set indent, clamped to the max.
    Blank lines are skipped, they are spacing in the source, not
    blocks. Lines indented under a marker with no marker of their
    own continue the previous block's text, matching the shape
    serializeBlocks writes. */
export function parsePastedBlocks(text: string): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  for (const rawLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!rawLine.trim()) continue;
    const leading = rawLine.match(/^[\t ]*/)?.[0] ?? "";
    const tabs = (leading.match(/\t/g) ?? []).length;
    const spaces = leading.replace(/\t/g, "").length;
    const indent = clampIndent(tabs + Math.floor(spaces / 2));
    const line = rawLine.slice(leading.length);
    const task = line.match(/^(?:[-*•]\s*)?\[( |x|X)\]\s?(.*)$/) ??
      line.match(/^([☐☑])\s?(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/) ?? line.match(/^[-*•]$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/) ?? line.match(/^\d+[.)]$/);
    if (task) {
      const checked = task[1] === "x" || task[1] === "X" || task[1] === "☑";
      blocks.push({ ...emptyBlock("task"), text: task[2] ?? "", done: checked, indent });
    } else if (bullet) {
      blocks.push({ ...emptyBlock("bullet"), text: bullet[1] ?? "", indent });
    } else if (numbered) {
      blocks.push({ ...emptyBlock("numbered"), text: numbered[1] ?? "", indent });
    } else if (indent > 0 && blocks.length > 0 && indent > clampIndent(blocks[blocks.length - 1].indent)) {
      // Continuation of the previous block, not a new text block.
      const prev = blocks[blocks.length - 1];
      prev.text = prev.text ? `${prev.text}\n${line}` : line;
    } else {
      blocks.push({ ...emptyBlock("text"), text: line, indent });
    }
  }
  return blocks;
}

interface LegacyNoteBlock extends NoteBlock {
  /** Removed separate time field, read only for migration. */
  time?: string;
}

function isBlock(value: unknown): value is LegacyNoteBlock {
  if (!value || typeof value !== "object") return false;
  const b = value as LegacyNoteBlock;
  return (
    typeof b.id === "string" &&
    (b.kind === "task" || b.kind === "bullet" || b.kind === "numbered" || b.kind === "text") &&
    typeof b.text === "string" &&
    (b.time === undefined || typeof b.time === "string") &&
    (b.done === undefined || typeof b.done === "boolean") &&
    (b.indent === undefined || typeof b.indent === "number")
  );
}

/** Migrate a stored block to inline time only. A legacy time field
    range is appended to the text when the text has no inline time,
    so no schedule is lost. Inline time wins when both exist, and
    the legacy field is always dropped. */
export function migrateLegacyBlock(block: LegacyNoteBlock): NoteBlock {
  const { time, ...rest } = block;
  const migrated: NoteBlock = { ...rest, indent: clampIndent(block.indent) };
  if (block.kind !== "task" || !time) return migrated;
  const range = parseTimeRange(time);
  if (!range || findInlineTime(block.text)) return migrated;
  const suffix = formatInlineRange(range.start, range.end);
  migrated.text = block.text.trim() ? `${block.text.trimEnd()} ${suffix}` : suffix;
  return migrated;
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
        store[day] = blocks.filter(isBlock).map(migrateLegacyBlock);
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
    // Strip any legacy time field a caller still carries so the
    // removed field is never written back.
    store[day] = blocks.map((block) => {
      const { time: _legacyTime, ...rest } = block as LegacyNoteBlock;
      return rest;
    });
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

// One time token, compact form first: "1130pm" is 11:30 PM and
// "930am" is 9:30 AM. Compact needs an explicit meridiem, full or
// single letter ("1130p", "930a"), and valid minutes, so plain
// numbers and quantities never read as times. The normal
// form covers "8", "8:30", "8am", "8 am", and single-letter "9a".
// Capture groups per token: compact hour, minute, meridiem, then
// normal hour, minute, meridiem. tokenParts normalizes the two.
const TIME_TOKEN = String.raw`(?:(\d{1,2})(\d{2})\s*(am|pm|a|p)|(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?)(?![a-z])`;
const RANGE_RE = new RegExp(
  String.raw`${TIME_TOKEN}\s*(?:-|–|—|to)\s*${TIME_TOKEN}`,
  "i",
);
const RANGE_RE_G = new RegExp(RANGE_RE.source, "gi");
// A lone start time needs an explicit meridiem, full or single
// letter, so quantities and dates never schedule anything:
// "call mom 3pm" and "call mom 3p" count, "call mom 3" does not.
const SINGLE_RE_G = /(?:(\d{1,2})(\d{2})\s*(am|pm|a|p)|(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p))(?![a-z])/gi;

interface TokenParts {
  hour: string;
  minute: string | undefined;
  meridiem: string | undefined;
}

/** Groups at offset..offset+5 of a TIME_TOKEN match, either form. */
function tokenParts(match: RegExpExecArray, offset: number): TokenParts {
  if (match[offset] !== undefined) {
    return { hour: match[offset], minute: match[offset + 1], meridiem: match[offset + 2] };
  }
  return { hour: match[offset + 3], minute: match[offset + 4], meridiem: match[offset + 5] };
}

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

function rangeFromMatch(match: RegExpExecArray): TimeRange | null {
  const first = tokenParts(match, 1);
  const second = tokenParts(match, 7);
  const mer1 = first.meridiem;
  const mer2 = second.meridiem;
  let start = toMinutes(first.hour, first.minute, mer1 ?? mer2);
  let end = toMinutes(second.hour, second.minute, mer2 ?? mer1);
  if (start === null || end === null) return null;
  if (end === 0 && start > 0 && mer2?.toLowerCase().startsWith("a")) end = 1440; // "11pm - 12am"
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

/** Parse "8am - 10am", "5pm - 7:25pm", "9a - 2", "9:00 – 11:00 AM", "14:00-15:30",
    and compact "11pm - 1130pm" (11:30 PM).
    A missing meridiem on one side inherits the other side, rolling forward
    when that would invert the range ("11 - 1pm" reads as 11am to 1pm).
    Permissive range parser, used for legacy time field migration.
    Inline detection in task text uses findInlineTime, which is
    stricter. */
export function parseTimeRange(text: string): TimeRange | null {
  const match = RANGE_RE.exec(text);
  if (!match) return null;
  return rangeFromMatch(match);
}

export interface InlineTime {
  range: TimeRange;
  /** Span of the matched time text inside the task text. */
  index: number;
  length: number;
  /** Task text with the matched span (and a leading "at" or "from")
      removed and whitespace tidied. Falls back to the full text. */
  title: string;
}

function titleWithout(text: string, index: number, length: number): string {
  const before = text.slice(0, index).replace(/\s+(?:at|from)\s*$/i, "");
  const after = text.slice(index + length);
  const title = `${before} ${after}`
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, "")
    .trim();
  return title || text.trim();
}

/** First time expression anywhere in task text: a range ("wash laundry
    at 8am - 10am", "what if 11pm - 12am you have a long task", "8 to
    10am", "from 8am to 10am", "14:00-15:30") or a lone start with an
    explicit meridiem ("call mom 3pm", "call mom 3p", one hour).
    Strictness rule: a range
    counts only with at least one meridiem or colon minutes on both
    sides, so quantities ("2 - 3 apples"), dates, and versions never
    schedule. The earliest valid expression wins. */
export function findInlineTime(text: string): InlineTime | null {
  let best: InlineTime | null = null;
  // A range-shaped expression with invalid values ("11pm - 1160pm")
  // schedules nothing, and its start must not fall back to a lone time.
  const invalidSpans: { index: number; end: number }[] = [];
  for (const match of text.matchAll(RANGE_RE_G)) {
    const first = tokenParts(match, 1);
    const second = tokenParts(match, 7);
    if (!first.meridiem && !second.meridiem && !(first.minute && second.minute)) continue;
    // Not glued to a longer number, date, or version on the left.
    if (match.index > 0 && /[\d.:/]/.test(text[match.index - 1])) continue;
    const range = rangeFromMatch(match);
    if (!range) {
      invalidSpans.push({ index: match.index, end: match.index + match[0].length });
      continue;
    }
    best = {
      range,
      index: match.index,
      length: match[0].length,
      title: titleWithout(text, match.index, match[0].length),
    };
    break;
  }
  for (const match of text.matchAll(SINGLE_RE_G)) {
    if (best && match.index >= best.index) break;
    if (invalidSpans.some((span) => match.index >= span.index && match.index < span.end)) continue;
    if (match.index > 0 && /[\d.:/]/.test(text[match.index - 1])) continue;
    const single = tokenParts(match, 1);
    const start = toMinutes(single.hour, single.minute, single.meridiem);
    if (start === null) continue;
    best = {
      range: { start, end: Math.min(1440, start + 60) },
      index: match.index,
      length: match[0].length,
      title: titleWithout(text, match.index, match[0].length),
    };
    break;
  }
  return best;
}

/** The range that schedules a task: the first inline time in the
    task text. Inline time is the only schedule source. */
export function blockTimeRange(block: NoteBlock): TimeRange | null {
  return block.kind === "task" ? findInlineTime(block.text)?.range ?? null : null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: number;
  end: number;
}

/** Events derived from timed tasks. An inline time anywhere in the
    text counts, with the matched span stripped from the title shown
    on the calendar. */
export function eventsFromBlocks(blocks: NoteBlock[]): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const block of blocks) {
    if (block.kind !== "task") continue;
    const inline = findInlineTime(block.text);
    const range = inline?.range;
    if (!range) continue;
    const title = inline ? inline.title : block.text.trim();
    events.push({ id: block.id, title, ...range });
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
  if (text === "1.") return "numbered";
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

/** Snap minutes to a 15 minute increment, clamped to the full day,
    midnight to midnight, leaving room for the given duration. */
export function snapDropStart(minutes: number, duration: number): number {
  const snapped = Math.round(minutes / 15) * 15;
  return Math.min(1440 - duration, Math.max(0, snapped));
}

/** Minutes from midnight for a y offset inside the calendar grid, whose
    first hour line sits half a row below the grid top. */
export function minutesFromGridOffset(offsetY: number, rowH = 36, firstHour = 0): number {
  return firstHour * 60 + ((offsetY - rowH / 2) / rowH) * 60;
}

function formatInlineTime(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const meridiem = h24 >= 12 ? "pm" : "am";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h}${meridiem}` : `${h}:${String(m).padStart(2, "0")}${meridiem}`;
}

/** Inline range text written into task text, minutes only when
    nonzero and a meridiem on both ends: "9am - 10am",
    "11pm - 11:30pm". */
export function formatInlineRange(start: number, end: number): string {
  return `${formatInlineTime(start)} - ${formatInlineTime(end)}`;
}

interface ExistingRange {
  range: TimeRange | null;
  inline: InlineTime | null;
}

function existingRange(block: NoteBlock): ExistingRange {
  const inline = findInlineTime(block.text);
  return { range: inline?.range ?? null, inline };
}

/** Patch writing a range into the task text: replace the existing
    inline span in place, otherwise append the range at the end. */
function patchAtStart(
  block: NoteBlock,
  start: number,
  duration: number,
  inline: InlineTime | null,
): Partial<NoteBlock> {
  const rangeText = formatInlineRange(start, start + duration);
  if (inline) {
    return {
      text:
        block.text.slice(0, inline.index) +
        rangeText +
        block.text.slice(inline.index + inline.length),
    };
  }
  const trimmed = block.text.trimEnd();
  return { text: trimmed ? `${trimmed} ${rangeText}` : rangeText };
}

/** Patch for a task dropped on the calendar at startMinutes. An
    existing inline range keeps its duration, otherwise one hour.
    The new range replaces the inline span or is appended to the
    text. */
export function calendarDropPatch(
  block: NoteBlock,
  startMinutes: number,
): Partial<NoteBlock> {
  const { range, inline } = existingRange(block);
  const duration = range ? range.end - range.start : 60;
  return patchAtStart(block, snapDropStart(startMinutes, duration), duration, inline);
}

// --- Calendar block reschedule and resize ----------------------------------
// The calendar grid covers the full day, midnight to midnight, scrolling
// internally and opening at 6 AM.

export const CALENDAR_ROW_H = 48; // px per hour in the scrolling grid
export const CALENDAR_START_MINUTES = 0; // midnight
export const CALENDAR_END_MINUTES = 1440; // midnight

/** Clamp a reschedule start so the block stays in the day, preserving
    duration. No rounding, so keyboard moves keep an unsnapped offset
    like 8:55. A duration longer than the day pins to midnight. */
export function clampRescheduleStart(minutes: number, duration: number): number {
  const latest = Math.max(CALENDAR_START_MINUTES, CALENDAR_END_MINUTES - duration);
  return Math.min(latest, Math.max(CALENDAR_START_MINUTES, minutes));
}

/** Snap a pointer reschedule start to 15 minutes, clamped to the day. */
export function snapRescheduleStart(minutes: number, duration: number): number {
  return clampRescheduleStart(Math.round(minutes / 15) * 15, duration);
}

/** Patch for a calendar block rescheduled to startMinutes. The caller
    snaps pointer drags first; this only clamps, so keyboard moves of
    exactly 15 minutes from an unsnapped start survive. Duration and
    the inline text format match calendarDropPatch. */
export function reschedulePatch(
  block: NoteBlock,
  startMinutes: number,
): Partial<NoteBlock> {
  const { range, inline } = existingRange(block);
  const duration = range ? range.end - range.start : 60;
  return patchAtStart(block, clampRescheduleStart(startMinutes, duration), duration, inline);
}

/** Patch for a calendar block resized to an exact range. The caller
    snaps and clamps first; duration comes from the range itself. */
export function rangePatch(
  block: NoteBlock,
  startMinutes: number,
  endMinutes: number,
): Partial<NoteBlock> {
  const { inline } = existingRange(block);
  return patchAtStart(block, startMinutes, endMinutes - startMinutes, inline);
}

export const MIN_EVENT_MINUTES = 15;

/** Resize a range by dragging one edge to minutes: 5 minute snap,
    15 minute minimum duration, clamped to the day. The other edge
    stays exactly where it was, unsnapped offsets included. */
export function resizeRange(
  original: TimeRange,
  edge: "start" | "end",
  minutes: number,
): TimeRange {
  const snapped = Math.round(minutes / 5) * 5;
  if (edge === "start") {
    const start = Math.min(
      original.end - MIN_EVENT_MINUTES,
      Math.max(CALENDAR_START_MINUTES, snapped),
    );
    return { start, end: original.end };
  }
  const end = Math.max(
    original.start + MIN_EVENT_MINUTES,
    Math.min(CALENDAR_END_MINUTES, snapped),
  );
  return { start: original.start, end };
}

// --- Notes and calendar split ----------------------------------------------

export const SPLIT_STORAGE_KEY = "vigil.notes.split.v1";
export const DEFAULT_SPLIT_PERCENT = (2 / 3) * 100;

/** Clamp the notes share of the split, in percent, so neither side
    collapses: notes at least 320px, calendar at least 260px when the
    container allows, with a 20 to 80 percent outer bound. */
export function clampSplitPercent(percent: number, containerWidth: number): number {
  if (!Number.isFinite(percent)) return DEFAULT_SPLIT_PERCENT;
  let low = 20;
  let high = 80;
  if (containerWidth > 0) {
    low = Math.max(low, (320 / containerWidth) * 100);
    high = Math.min(high, ((containerWidth - 260) / containerWidth) * 100);
    if (low > high) return DEFAULT_SPLIT_PERCENT;
  }
  return Math.min(high, Math.max(low, percent));
}
