// Document selection for the Notes editor. Every block renders as its
// own textarea, so native selection cannot cross a block boundary.
// This module is the cross-block model: one anchor and one focus,
// each a block id plus a character offset, with an optional goal
// column in pixels so repeated vertical movement keeps its x.
// Pure functions only, the view owns DOM focus and painting.

import {
  clampIndent,
  emptyBlock,
  numberedMarkers,
  serializeBlocks,
  type NoteBlock,
} from "@/lib/notes";

export interface NotePoint {
  blockId: string;
  offset: number;
}

export interface NoteSelection {
  anchor: NotePoint;
  focus: NotePoint;
  /** Pixel x preserved across vertical moves. */
  goalX?: number;
}

export function collapsedSelection(point: NotePoint, goalX?: number): NoteSelection {
  return { anchor: point, focus: point, goalX };
}

function blockIndex(blocks: NoteBlock[], blockId: string): number {
  return blocks.findIndex((b) => b.id === blockId);
}

/** Clamp a point into the block list. Unknown block ids land on the
    nearest end so a stale selection degrades instead of throwing. */
export function clampPoint(blocks: NoteBlock[], point: NotePoint): NotePoint {
  if (blocks.length === 0) return point;
  const index = blockIndex(blocks, point.blockId);
  if (index < 0) {
    return { blockId: blocks[blocks.length - 1].id, offset: blocks[blocks.length - 1].text.length };
  }
  const block = blocks[index];
  return {
    blockId: block.id,
    offset: Math.min(block.text.length, Math.max(0, Math.floor(point.offset) || 0)),
  };
}

export function clampSelection(blocks: NoteBlock[], selection: NoteSelection): NoteSelection {
  return {
    anchor: clampPoint(blocks, selection.anchor),
    focus: clampPoint(blocks, selection.focus),
    goalX: selection.goalX,
  };
}

/** Negative when a is before b in document order. */
export function comparePoints(blocks: NoteBlock[], a: NotePoint, b: NotePoint): number {
  const ai = blockIndex(blocks, a.blockId);
  const bi = blockIndex(blocks, b.blockId);
  if (ai !== bi) return ai - bi;
  return a.offset - b.offset;
}

export interface OrderedRange {
  start: NotePoint;
  end: NotePoint;
  startIndex: number;
  endIndex: number;
  collapsed: boolean;
  /** True only for a non-collapsed range covering every block from
      offset 0 to the end. A caret in a single empty block covers the
      document geometrically, but selects nothing, so it is not
      select-all for Enter, paste, delete, or replace operations. */
  all: boolean;
}

export function orderedRange(blocks: NoteBlock[], selection: NoteSelection): OrderedRange {
  const clamped = clampSelection(blocks, selection);
  const forward = comparePoints(blocks, clamped.anchor, clamped.focus) <= 0;
  const start = forward ? clamped.anchor : clamped.focus;
  const end = forward ? clamped.focus : clamped.anchor;
  const startIndex = Math.max(0, blockIndex(blocks, start.blockId));
  const endIndex = Math.max(0, blockIndex(blocks, end.blockId));
  const last = blocks[blocks.length - 1];
  const collapsed = start.blockId === end.blockId && start.offset === end.offset;
  return {
    start,
    end,
    startIndex,
    endIndex,
    collapsed,
    all:
      !collapsed &&
      blocks.length > 0 &&
      startIndex === 0 &&
      start.offset === 0 &&
      endIndex === blocks.length - 1 &&
      end.offset === last.text.length,
  };
}

export function isCollapsed(blocks: NoteBlock[], selection: NoteSelection): boolean {
  return orderedRange(blocks, selection).collapsed;
}

export function documentStart(blocks: NoteBlock[]): NotePoint {
  return { blockId: blocks[0].id, offset: 0 };
}

export function documentEnd(blocks: NoteBlock[]): NotePoint {
  const last = blocks[blocks.length - 1];
  return { blockId: last.id, offset: last.text.length };
}

export function selectAllSelection(blocks: NoteBlock[]): NoteSelection {
  // Anchor at the start, focus at the end, so Shift+Arrow adjusts
  // from the document end the way a native select-all does.
  return { anchor: documentStart(blocks), focus: documentEnd(blocks) };
}

/** Selected character range inside one block, or null when the block
    is outside the selection or the selection is a collapsed caret.
    A fully covered empty block in a non-collapsed range returns
    start and end 0 so the view can still paint it. */
export function selectionInBlock(
  blocks: NoteBlock[],
  selection: NoteSelection,
  blockId: string,
): { start: number; end: number } | null {
  const range = orderedRange(blocks, selection);
  if (range.collapsed) return null;
  const index = blockIndex(blocks, blockId);
  if (index < range.startIndex || index > range.endIndex) return null;
  const block = blocks[index];
  const start = index === range.startIndex ? range.start.offset : 0;
  const end = index === range.endIndex ? range.end.offset : block.text.length;
  return { start, end };
}

/** Clipboard text for a selection. A single-block range copies the
    plain substring, matching native copy. A cross-block range keeps
    hierarchy: first block suffix with its marker and indent, middle
    blocks whole, last block prefix, numbered markers from the full
    document so numbering does not restart. */
export function serializeSelection(blocks: NoteBlock[], selection: NoteSelection): string {
  const range = orderedRange(blocks, selection);
  if (range.collapsed) return "";
  if (range.startIndex === range.endIndex) {
    return blocks[range.startIndex].text.slice(range.start.offset, range.end.offset);
  }
  const markers = numberedMarkers(blocks);
  const parts: NoteBlock[] = [];
  for (let i = range.startIndex; i <= range.endIndex; i++) {
    const block = blocks[i];
    if (i === range.startIndex) {
      parts.push({ ...block, text: block.text.slice(range.start.offset) });
    } else if (i === range.endIndex) {
      parts.push({ ...block, text: block.text.slice(0, range.end.offset) });
    } else {
      parts.push(block);
    }
  }
  // serializeBlocks renumbers from the slice; rewrite numbered
  // markers with the document markers so a partial copy keeps the
  // numbers the user saw.
  const lines = serializeBlocks(parts).split("\n");
  let lineIndex = 0;
  for (const part of parts) {
    if (part.kind === "numbered") {
      const marker = markers.get(part.id) ?? 1;
      lines[lineIndex] = lines[lineIndex].replace(
        /^(\s*)\d+[.)] /,
        `$1${marker}. `,
      );
    }
    lineIndex += part.text.split("\n").length;
  }
  return lines.join("\n");
}

export interface ReplaceResult {
  blocks: NoteBlock[];
  /** Caret after the replacement. */
  caret: NotePoint;
}

/** Replace a selection with plain text. Surviving prefix and suffix
    merge into one block that keeps the first block's kind, indent,
    and done state. An empty result respawns one blank task. */
export function replaceSelectionWithText(
  blocks: NoteBlock[],
  selection: NoteSelection,
  text: string,
): ReplaceResult {
  const range = orderedRange(blocks, selection);
  const first = blocks[range.startIndex];
  const last = blocks[range.endIndex];
  const prefix = first.text.slice(0, range.start.offset);
  const suffix = last.text.slice(range.end.offset);
  const merged: NoteBlock = {
    ...first,
    text: prefix + text + suffix,
    indent: clampIndent(first.indent),
  };
  const next = [
    ...blocks.slice(0, range.startIndex),
    merged,
    ...blocks.slice(range.endIndex + 1),
  ];
  return {
    blocks: next,
    caret: { blockId: merged.id, offset: prefix.length + text.length },
  };
}

/** Replace a selection with parsed paste blocks. The prefix rides on
    the first pasted block's text under the first selected block's
    kind, indent, and done state; the suffix rides on the last pasted
    block. A select-all paste replaces the day with the parsed blocks
    exactly, preserving their kinds. */
export function replaceSelectionWithBlocks(
  blocks: NoteBlock[],
  selection: NoteSelection,
  parsed: NoteBlock[],
): ReplaceResult {
  const range = orderedRange(blocks, selection);
  if (parsed.length === 0) return replaceSelectionWithText(blocks, selection, "");
  if (range.all) {
    const last = parsed[parsed.length - 1];
    return { blocks: parsed, caret: { blockId: last.id, offset: last.text.length } };
  }
  const first = blocks[range.startIndex];
  const last = blocks[range.endIndex];
  const prefix = first.text.slice(0, range.start.offset);
  const suffix = last.text.slice(range.end.offset);
  const head: NoteBlock = {
    ...first,
    text: prefix + parsed[0].text,
    indent: clampIndent(first.indent),
  };
  const tail: NoteBlock =
    parsed.length === 1
      ? { ...head, text: prefix + parsed[0].text + suffix }
      : { ...parsed[parsed.length - 1], text: parsed[parsed.length - 1].text + suffix };
  const middle = parsed.slice(1, -1);
  const inserted = parsed.length === 1 ? [tail] : [head, ...middle, tail];
  const next = [
    ...blocks.slice(0, range.startIndex),
    ...inserted,
    ...blocks.slice(range.endIndex + 1),
  ];
  const caretBlock = parsed.length === 1 ? tail : parsed[parsed.length - 1];
  return {
    blocks: next,
    caret: {
      blockId: caretBlock.id,
      offset: parsed.length === 1 ? prefix.length + parsed[0].text.length : parsed[parsed.length - 1].text.length,
    },
  };
}

/** Delete a selection, merging prefix and suffix. Deleting everything
    leaves one blank task, matching the old cut-all landing state. */
export function deleteSelection(
  blocks: NoteBlock[],
  selection: NoteSelection,
): ReplaceResult {
  const range = orderedRange(blocks, selection);
  if (range.all) {
    const blank = emptyBlock("task");
    return { blocks: [blank], caret: { blockId: blank.id, offset: 0 } };
  }
  return replaceSelectionWithText(blocks, selection, "");
}

// --- Character and word movement -------------------------------------------

/** Step one user-perceived character. Intl.Segmenter keeps emoji and
    combining sequences whole; offsets stay in UTF-16 code units to
    match textarea selection offsets. */
export function stepOffset(text: string, offset: number, dir: -1 | 1): number {
  const clamped = Math.min(text.length, Math.max(0, offset));
  if (dir > 0) {
    if (clamped >= text.length) return text.length;
    const segmenter = graphemeSegmenter();
    if (segmenter) {
      for (const part of segmenter.segment(text.slice(clamped))) {
        return clamped + part.segment.length;
      }
    }
    const code = text.charCodeAt(clamped);
    return clamped + (code >= 0xd800 && code <= 0xdbff ? 2 : 1);
  }
  if (clamped <= 0) return 0;
  const segmenter = graphemeSegmenter();
  if (segmenter) {
    let last = 0;
    for (const part of segmenter.segment(text.slice(0, clamped))) {
      last = part.index;
    }
    return last;
  }
  const code = text.charCodeAt(clamped - 1);
  return clamped - (code >= 0xdc00 && code <= 0xdfff ? 2 : 1);
}

let cachedSegmenter: Intl.Segmenter | null | undefined;
function graphemeSegmenter(): Intl.Segmenter | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  try {
    cachedSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  } catch {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

const WORD_CHAR = /[\p{L}\p{N}_]/u;

/** Next word boundary, macOS Option+Right shape: skip separators,
    then land at the end of the next word. Returns text.length at the
    end so the caller can cross into the next block. */
export function nextWordOffset(text: string, offset: number): number {
  let i = Math.min(text.length, Math.max(0, offset));
  while (i < text.length && !WORD_CHAR.test(text[i])) i = stepOffset(text, i, 1);
  while (i < text.length && WORD_CHAR.test(text[i])) i = stepOffset(text, i, 1);
  return i;
}

/** Previous word boundary, macOS Option+Left shape: skip separators
    backwards, then land at the start of the previous word. */
export function prevWordOffset(text: string, offset: number): number {
  let i = Math.min(text.length, Math.max(0, offset));
  while (i > 0) {
    const prev = stepOffset(text, i, -1);
    if (WORD_CHAR.test(text[prev])) break;
    i = prev;
  }
  while (i > 0) {
    const prev = stepOffset(text, i, -1);
    if (!WORD_CHAR.test(text[prev])) break;
    i = prev;
  }
  return i;
}

/** Move a point one character, crossing block boundaries. */
export function movePointChar(blocks: NoteBlock[], point: NotePoint, dir: -1 | 1): NotePoint {
  const index = blockIndex(blocks, point.blockId);
  if (index < 0) return clampPoint(blocks, point);
  const block = blocks[index];
  if (dir > 0) {
    if (point.offset < block.text.length) {
      return { blockId: block.id, offset: stepOffset(block.text, point.offset, 1) };
    }
    const next = blocks[index + 1];
    return next ? { blockId: next.id, offset: 0 } : point;
  }
  if (point.offset > 0) {
    return { blockId: block.id, offset: stepOffset(block.text, point.offset, -1) };
  }
  const prev = blocks[index - 1];
  return prev ? { blockId: prev.id, offset: prev.text.length } : point;
}

/** Move a point one word, crossing block boundaries. Landing on a
    block edge counts as the boundary; the next press crosses. */
export function movePointWord(blocks: NoteBlock[], point: NotePoint, dir: -1 | 1): NotePoint {
  const index = blockIndex(blocks, point.blockId);
  if (index < 0) return clampPoint(blocks, point);
  const block = blocks[index];
  if (dir > 0) {
    if (point.offset < block.text.length) {
      return { blockId: block.id, offset: nextWordOffset(block.text, point.offset) };
    }
    const next = blocks[index + 1];
    if (!next) return point;
    return { blockId: next.id, offset: nextWordOffset(next.text, 0) };
  }
  if (point.offset > 0) {
    return { blockId: block.id, offset: prevWordOffset(block.text, point.offset) };
  }
  const prev = blocks[index - 1];
  if (!prev) return point;
  return { blockId: prev.id, offset: prevWordOffset(prev.text, prev.text.length) };
}

/** Paragraph boundary move for Option+Up/Down. A paragraph is a
    block, or a newline-separated run inside one. Up lands at the
    start of the current paragraph, or the previous one when already
    there. Down lands at the end of the current paragraph, or the
    next one when already there. */
export function movePointParagraph(
  blocks: NoteBlock[],
  point: NotePoint,
  dir: -1 | 1,
): NotePoint {
  const index = blockIndex(blocks, point.blockId);
  if (index < 0) return clampPoint(blocks, point);
  const block = blocks[index];
  if (dir < 0) {
    const paraStart = block.text.lastIndexOf("\n", point.offset - 1) + 1;
    if (point.offset > paraStart) return { blockId: block.id, offset: paraStart };
    const prev = blocks[index - 1];
    if (!prev) return { blockId: block.id, offset: 0 };
    const prevStart = prev.text.lastIndexOf("\n") + 1;
    return { blockId: prev.id, offset: prevStart };
  }
  const searchFrom = block.text[point.offset] === "\n" ? point.offset + 1 : point.offset;
  const newline = block.text.indexOf("\n", searchFrom);
  const paraEnd = newline < 0 ? block.text.length : newline;
  if (point.offset < paraEnd) return { blockId: block.id, offset: paraEnd };
  const next = blocks[index + 1];
  if (!next) return { blockId: block.id, offset: block.text.length };
  const nextNewline = next.text.indexOf("\n");
  return {
    blockId: next.id,
    offset: nextNewline < 0 ? next.text.length : nextNewline,
  };
}

/** Blocks touched by a selection, for indent. A selection ending at
    offset 0 of its last block does not indent that block, matching
    line-based editors. A collapsed caret indents its own block. */
export function selectedBlockIds(blocks: NoteBlock[], selection: NoteSelection): string[] {
  const range = orderedRange(blocks, selection);
  let endIndex = range.endIndex;
  if (!range.collapsed && range.end.offset === 0 && endIndex > range.startIndex) {
    endIndex -= 1;
  }
  return blocks.slice(range.startIndex, endIndex + 1).map((b) => b.id);
}

// --- Document undo history ---------------------------------------------------

export interface HistorySnapshot {
  blocks: NoteBlock[];
  selection: NoteSelection | null;
}

export interface NoteHistory {
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  /** Coalescing key of the last recorded edit, null after undo/redo. */
  lastKey: string | null;
  lastTime: number;
}

export const HISTORY_LIMIT = 200;

export function emptyHistory(): NoteHistory {
  return { past: [], future: [], lastKey: null, lastTime: 0 };
}

function cloneBlocks(blocks: NoteBlock[]): NoteBlock[] {
  return blocks.map((b) => ({ ...b }));
}

export function snapshotOf(
  blocks: NoteBlock[],
  selection: NoteSelection | null,
): HistorySnapshot {
  return {
    blocks: cloneBlocks(blocks),
    selection: selection
      ? {
          anchor: { ...selection.anchor },
          focus: { ...selection.focus },
          goalX: selection.goalX,
        }
      : null,
  };
}

/** Record the state before an edit. Consecutive edits with the same
    coalesce key inside the window share one undo step, which is how
    typing and calendar resize drags stay single steps. Any recorded
    edit invalidates redo. */
export function recordHistory(
  history: NoteHistory,
  before: HistorySnapshot,
  coalesceKey: string | null,
  now: number,
  coalesceWindowMs = 1000,
): NoteHistory {
  const coalesce =
    coalesceKey !== null &&
    history.lastKey === coalesceKey &&
    now - history.lastTime <= coalesceWindowMs &&
    history.past.length > 0;
  const past = coalesce ? history.past : [...history.past, before].slice(-HISTORY_LIMIT);
  return { past, future: [], lastKey: coalesceKey, lastTime: now };
}

/** Step back. Returns the restored snapshot and the new history, or
    null when there is nothing to undo. */
export function undoHistory(
  history: NoteHistory,
  current: HistorySnapshot,
): { snapshot: HistorySnapshot; history: NoteHistory } | null {
  const previous = history.past[history.past.length - 1];
  if (!previous) return null;
  return {
    snapshot: previous,
    history: {
      past: history.past.slice(0, -1),
      future: [current, ...history.future].slice(0, HISTORY_LIMIT),
      lastKey: null,
      lastTime: 0,
    },
  };
}

export function redoHistory(
  history: NoteHistory,
  current: HistorySnapshot,
): { snapshot: HistorySnapshot; history: NoteHistory } | null {
  const next = history.future[0];
  if (!next) return null;
  return {
    snapshot: next,
    history: {
      past: [...history.past, current].slice(-HISTORY_LIMIT),
      future: history.future.slice(1),
      lastKey: null,
      lastTime: 0,
    },
  };
}
