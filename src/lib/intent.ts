import { dayKey, normalizeDomain } from "@/lib/blocked";
import {
  mirrorToExtension,
  readExtensionValue,
  removeExtensionValue,
  watchExtensionValue,
  writeExtensionValues,
} from "@/lib/extension";
import {
  emptyBlock,
  findInlineTime,
  formatInlineRange,
  loadBlocks,
  saveBlocks,
  type NoteBlock,
} from "@/lib/notes";

export const PASS_STORAGE_KEY = "vigil.pass.v1";
export const PENDING_PASS_END_KEY = "vigil.pendingPassEnd.v1";

export interface PassRecord {
  domain: string;
  task: string;
  /** ISO timestamps. */
  start: string;
  expiry: string;
  /** Exact Notes task created with this pass, used by End early. */
  noteDay?: string;
  noteBlockId?: string;
}

export interface PassNoteRef {
  day: string;
  blockId: string;
}

export function createPass(
  domain: string,
  task: string,
  now: Date,
  durationMinutes: number,
  note?: PassNoteRef,
): PassRecord {
  return {
    domain: normalizeDomain(domain),
    task: task.trim(),
    start: now.toISOString(),
    expiry: new Date(now.getTime() + durationMinutes * 60_000).toISOString(),
    ...(note ? { noteDay: note.day, noteBlockId: note.blockId } : {}),
  };
}

function cleanPass(parsed: unknown): PassRecord | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const pass = parsed as Partial<PassRecord>;
  if (
    typeof pass.domain !== "string" ||
    typeof pass.task !== "string" ||
    typeof pass.start !== "string" ||
    typeof pass.expiry !== "string" ||
    Number.isNaN(Date.parse(pass.start)) ||
    Number.isNaN(Date.parse(pass.expiry))
  )
    return null;
  return {
    domain: normalizeDomain(pass.domain),
    task: pass.task,
    start: pass.start,
    expiry: pass.expiry,
    ...(typeof pass.noteDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(pass.noteDay)
      ? { noteDay: pass.noteDay }
      : {}),
    ...(typeof pass.noteBlockId === "string" && pass.noteBlockId
      ? { noteBlockId: pass.noteBlockId }
      : {}),
  };
}

export function parsePass(raw: string | null): PassRecord | null {
  if (!raw) return null;
  try {
    return cleanPass(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Passes keyed by domain, so several sites can hold a live pass at
    once. The legacy single-record shape migrates into a one-entry
    map on read. */
export type PassMap = Record<string, PassRecord>;

export function parsePassMap(raw: string | null): PassMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    const legacy = cleanPass(parsed);
    if (legacy) return { [legacy.domain]: legacy };
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: PassMap = {};
    for (const value of Object.values(parsed)) {
      const pass = cleanPass(value);
      if (pass) out[pass.domain] = pass;
    }
    return out;
  } catch {
    return {};
  }
}

export function loadPassMap(): PassMap {
  try {
    return parsePassMap(window.localStorage.getItem(PASS_STORAGE_KEY));
  } catch {
    return {};
  }
}

function savePassMap(map: PassMap): void {
  // In the extension the worker turns live passes into allow rules
  // and arms the expiry alarm from this mirror.
  mirrorToExtension(PASS_STORAGE_KEY, map);
  try {
    window.localStorage.setItem(PASS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage unavailable; the redirect still proceeds.
  }
}

export function savePass(pass: PassRecord): void {
  savePassMap({ ...loadPassMap(), [pass.domain]: pass });
}

export function loadPass(domain?: string): PassRecord | null {
  const map = loadPassMap();
  if (domain) return map[normalizeDomain(domain)] ?? null;
  const passes = Object.values(map).sort(
    (a, b) => Date.parse(b.start) - Date.parse(a.start),
  );
  return passes[0] ?? null;
}

/** Clear one domain's pass, or every pass when no domain is given. */
export function clearPass(domain?: string): void {
  if (!domain) {
    savePassMap({});
    try {
      window.localStorage.removeItem(PASS_STORAGE_KEY);
    } catch {
      // Nothing to clear when storage is unavailable.
    }
    return;
  }
  const map = loadPassMap();
  delete map[normalizeDomain(domain)];
  savePassMap(map);
}

/** Task text with inline range, start now, end now plus duration.
    End clamps at midnight so the inline parser keeps the range on
    today; the pass expiry carries the real end time. */
export function intentTaskText(task: string, now: Date, durationMinutes: number): string {
  const start = now.getHours() * 60 + now.getMinutes();
  const end = Math.min(1440, start + durationMinutes);
  return `${task.trim()} ${formatInlineRange(start, end)}`;
}

/** Append the intent task to today's notes, preserving existing
    blocks. A lone empty placeholder task is replaced so a fresh day
    does not keep a blank row above the new task. */
export function appendIntentTask(
  task: string,
  now: Date,
  durationMinutes: number,
): { day: string; block: NoteBlock } {
  const day = dayKey(now);
  const block: NoteBlock = {
    ...emptyBlock("task"),
    text: intentTaskText(task, now, durationMinutes),
    done: false,
  };
  const existing = loadBlocks(day) ?? [];
  const isPlaceholder =
    existing.length === 1 && existing[0].kind === "task" && !existing[0].text.trim();
  saveBlocks(day, isPlaceholder ? [block] : [...existing, block]);
  return { day, block };
}

export function removeIntentTask(day: string, blockId: string): void {
  const existing = loadBlocks(day);
  if (!existing) return;
  saveBlocks(
    day,
    existing.filter((block) => block.id !== blockId),
  );
}

/**
 * End early update queued by the service worker. The worker cannot
 * write Notes localStorage, so it stores this record in
 * chrome.storage.local in the same write that clears the pass. The
 * next extension page, normally the block page the End tab lands
 * on, applies it to the exact Notes block and removes it. Applying
 * is idempotent, so two extension pages racing the same record
 * produce the same shortened, checked task and no duplicate.
 */
export interface PendingPassEnd {
  id: string;
  domain: string;
  noteDay: string;
  noteBlockId: string;
  /** Pass start and actual End click, ISO timestamps. */
  start: string;
  endedAt: string;
}

export type PendingPassEndMap = Record<string, PendingPassEnd>;

function cleanPendingPassEnd(parsed: unknown): PendingPassEnd | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const update = parsed as Partial<PendingPassEnd>;
  if (
    typeof update.id !== "string" ||
    !update.id ||
    typeof update.domain !== "string" ||
    typeof update.noteDay !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(update.noteDay) ||
    typeof update.noteBlockId !== "string" ||
    !update.noteBlockId ||
    typeof update.start !== "string" ||
    typeof update.endedAt !== "string" ||
    Number.isNaN(Date.parse(update.start)) ||
    Number.isNaN(Date.parse(update.endedAt))
  )
    return null;
  return {
    id: update.id,
    domain: normalizeDomain(update.domain),
    noteDay: update.noteDay,
    noteBlockId: update.noteBlockId,
    start: update.start,
    endedAt: update.endedAt,
  };
}

export function parsePendingPassEnds(value: unknown): PendingPassEndMap {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const out: PendingPassEndMap = {};
  for (const raw of Object.values(parsed)) {
    const update = cleanPendingPassEnd(raw);
    if (update) out[update.id] = update;
  }
  return out;
}

/**
 * Shorten the exact intent task to the actual End time and mark it
 * done, Karl Dec 26, 2026 defaults. Start stays the pass start,
 * end rounds to the nearest minute with a one minute minimum, and
 * edited wording is preserved by replacing only the inline time
 * span. A deleted task is never recreated, and duplicate task text
 * is safe because lookup is by block ID only.
 */
export function applyPendingPassEnd(update: PendingPassEnd): boolean {
  const blocks = loadBlocks(update.noteDay);
  if (!blocks) return false;
  const index = blocks.findIndex((block) => block.id === update.noteBlockId);
  if (index < 0 || blocks[index].kind !== "task") return false;
  const startDate = new Date(update.start);
  const endedDate = new Date(update.endedAt);
  const startMinute = startDate.getHours() * 60 + startDate.getMinutes();
  // Nearest clock minute. A pass ending after midnight clamps to
  // the end of the Notes day, matching intent task creation.
  let endMinute =
    dayKey(endedDate) === update.noteDay
      ? Math.round(
          endedDate.getHours() * 60 +
            endedDate.getMinutes() +
            endedDate.getSeconds() / 60 +
            endedDate.getMilliseconds() / 60_000,
        )
      : 1440;
  endMinute = Math.min(1440, Math.max(startMinute + 1, endMinute));
  const rangeText = formatInlineRange(startMinute, endMinute);
  const block = blocks[index];
  const inline = findInlineTime(block.text);
  const text = inline
    ? block.text.slice(0, inline.index) +
      rangeText +
      block.text.slice(inline.index + inline.length)
    : block.text.trimEnd()
      ? `${block.text.trimEnd()} ${rangeText}`
      : rangeText;
  const next = [...blocks];
  next[index] = { ...block, text, done: true };
  saveBlocks(update.noteDay, next);
  try {
    window.dispatchEvent(
      new CustomEvent("vigil:notes-updated", {
        detail: { day: update.noteDay },
      }),
    );
  } catch {
    // Notes reloads from storage on next mount regardless.
  }
  return true;
}

let applyingPendingPassEnds: Promise<void> | null = null;

/**
 * Apply every queued End early update from chrome.storage.local,
 * then remove only the records processed here. Records queued by
 * another tab while this page was applying survive for their own
 * apply pass. Web demo has no extension storage and does nothing.
 */
export function applyPendingPassEnds(): Promise<void> {
  if (applyingPendingPassEnds) return applyingPendingPassEnds;
  applyingPendingPassEnds = (async () => {
    const pending = parsePendingPassEnds(
      await readExtensionValue(PENDING_PASS_END_KEY),
    );
    const updates = Object.values(pending);
    if (updates.length === 0) return;
    for (const update of updates) applyPendingPassEnd(update);
    const latest = parsePendingPassEnds(
      await readExtensionValue(PENDING_PASS_END_KEY),
    );
    for (const update of updates) delete latest[update.id];
    if (Object.keys(latest).length === 0) {
      await removeExtensionValue(PENDING_PASS_END_KEY);
    } else {
      await writeExtensionValues({ [PENDING_PASS_END_KEY]: latest });
    }
  })().finally(() => {
    applyingPendingPassEnds = null;
  });
  return applyingPendingPassEnds;
}

/**
 * Apply queued End early updates now and whenever another tab
 * queues one while this extension page stays open. Returns the
 * storage unsubscribe function.
 */
export function watchPendingPassEnds(): () => void {
  void applyPendingPassEnds();
  return watchExtensionValue(PENDING_PASS_END_KEY, () => {
    void applyPendingPassEnds();
  });
}
