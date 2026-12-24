import { dayKey, normalizeDomain } from "@/lib/blocked";
import { mirrorToExtension } from "@/lib/extension";
import {
  emptyBlock,
  formatInlineRange,
  loadBlocks,
  saveBlocks,
  type NoteBlock,
} from "@/lib/notes";

export const PASS_STORAGE_KEY = "vigil.pass.v1";

export interface PassRecord {
  domain: string;
  task: string;
  /** ISO timestamps. */
  start: string;
  expiry: string;
}

export function createPass(
  domain: string,
  task: string,
  now: Date,
  durationMinutes: number,
): PassRecord {
  return {
    domain: normalizeDomain(domain),
    task: task.trim(),
    start: now.toISOString(),
    expiry: new Date(now.getTime() + durationMinutes * 60_000).toISOString(),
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
