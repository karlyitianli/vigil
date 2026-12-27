import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Question, X } from "@phosphor-icons/react";

import DayCalendar, { type DropPreview } from "@/components/notes/DayCalendar";
import {
  addDays,
  dayOfWeek,
  daysInMonth,
  parseKey,
  startOfWeek,
  toKey,
  type DateKey,
} from "@/lib/dates";
import { localDayKey } from "@/data/load";
import {
  blockTimeRange,
  CALENDAR_ROW_H,
  calendarDropPatch,
  clampIndent,
  clampSplitPercent,
  DEFAULT_SPLIT_PERCENT,
  emptyBlock,
  eventsFromBlocks,
  findInlineTime,
  formatInlineRange,
  loadBlocks,
  minutesFromGridOffset,
  NOTES_STORAGE_KEY,
  numberedMarkers,
  parsePastedBlocks,
  rangePatch,
  reorderBlocks,
  reschedulePatch,
  saveBlocks,
  serializeBlocks,
  shortcutKind,
  splitNoteBlock,
  SPLIT_STORAGE_KEY,
  snapDropStart,
  type InlineTime,
  type NoteBlock,
} from "@/lib/notes";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT_MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

type MenuKind = "month" | "week" | "day";

interface BreadcrumbMenuItem {
  key: string;
  label: string;
  detail?: string;
  checked: boolean;
  muted: boolean;
  target: DateKey;
}

/** ISO week number for the breadcrumb, matching the frame's "Week 52". */
function isoWeek(key: DateKey): number {
  const { y, m, d } = parseKey(key);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

interface DragState {
  id: string;
  mode: "pointer" | "keyboard";
  /** Insertion index into the original list, 0 to length. */
  insertion: number;
  /** Ghost geometry for pointer drags. */
  ghost: { left: number; top: number; width: number } | null;
  /** Insertion line offset from the list top, null when over the calendar. */
  lineTop: number | null;
  overCalendar: boolean;
  preview: DropPreview | null;
}

export default function NotesView({
  onOpenShortcuts,
}: {
  onOpenShortcuts: () => void;
}) {
  const todayKey = localDayKey(new Date());
  const [day, setDay] = useState<DateKey>(todayKey);
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => blocksForDay(todayKey));
  const [drag, setDrag] = useState<DragState | null>(null);
  // Cmd or Ctrl plus A selects every block at once. Each block is its
  // own textarea, so native select-all stops at the block boundary;
  // this flag is the cross-block selection, painted on every backdrop
  // and honored by copy, cut, paste, delete, and typing.
  const [allSelected, setAllSelected] = useState(false);
  const [split, setSplit] = useState<number>(() => initialSplit());
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches,
  );
  const splitRef = useRef(split);
  splitRef.current = split;
  const containerRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const [openMenu, setOpenMenu] = useState<MenuKind | null>(null);
  const [menuYear, setMenuYear] = useState(() => parseKey(todayKey).y);
  const breadcrumbRef = useRef<HTMLDivElement>(null);
  const segmentRefs = useRef<Partial<Record<MenuKind, HTMLButtonElement | null>>>({});
  const focusIdRef = useRef<{ id: string; caret?: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const calendarRef = useRef<HTMLElement>(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const dayRef = useRef(day);
  dayRef.current = day;
  const openMenuRef = useRef(openMenu);
  const dragRef = useRef(drag);
  useEffect(() => {
    openMenuRef.current = openMenu;
    dragRef.current = drag;
  });

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const applySplit = useCallback((percent: number) => {
    const width = containerRef.current?.getBoundingClientRect().width ?? 0;
    const next = clampSplitPercent(percent, width);
    setSplit(next);
    try {
      window.localStorage.setItem(SPLIT_STORAGE_KEY, String(next));
    } catch {
      // Storage can be unavailable; the split still works for the session.
    }
  }, []);

  const isToday = day === todayKey;
  const events = useMemo(() => eventsFromBlocks(blocks), [blocks]);
  const markers = useMemo(() => numberedMarkers(blocks), [blocks]);

  const goToDay = (next: DateKey) => {
    setDrag(null);
    setAllSelected(false);
    setDay(next);
    setBlocks(blocksForDay(next));
  };

  // End early applies its Notes update from the block page or this
  // page. Reload the viewed day so an already-open Notes tab shows
  // the shortened checked task and cannot overwrite it with stale
  // state on the next edit. Storage events cover other tabs, the
  // custom event covers this page.
  useEffect(() => {
    const reload = () => setBlocks(blocksForDay(dayRef.current));
    const onStorage = (event: StorageEvent) => {
      if (event.key === NOTES_STORAGE_KEY) reload();
    };
    const onNotesUpdated = (event: Event) => {
      const day = (event as CustomEvent<{ day?: string }>).detail?.day;
      if (!day || day === dayRef.current) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("vigil:notes-updated", onNotesUpdated);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("vigil:notes-updated", onNotesUpdated);
    };
  }, []);

  // Left and right arrow keys step days, same as the arrow buttons.
  // NotesView only mounts in the Notes view, so Time and About are
  // untouched. Arrows keep their native meaning while editing text,
  // while a breadcrumb menu is open, during a drag pickup, and on
  // the divider separator, and modifier combos stay browser or OS
  // shortcuts.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (openMenuRef.current || dragRef.current) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'textarea, input, select, [contenteditable="true"], [role="separator"], [data-calendar-event][aria-pressed="true"]',
        )
      ) {
        return;
      }
      event.preventDefault();
      const next = addDays(dayRef.current, event.key === "ArrowRight" ? 1 : -1);
      setDrag(null);
      setDay(next);
      setBlocks(blocksForDay(next));
      const parts = parseKey(next);
      setAnnouncement(
        `${DAY_NAMES[dayOfWeek(next)]}, ${MONTH_NAMES[parts.m - 1]} ${parts.d}`,
      );
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const viewed = parseKey(day);

  const closeMenu = useCallback((focusKind?: MenuKind) => {
    setOpenMenu(null);
    if (focusKind) {
      window.requestAnimationFrame(() => segmentRefs.current[focusKind]?.focus());
    }
  }, []);

  const toggleMenu = (kind: MenuKind) => {
    if (openMenu === kind) {
      closeMenu(kind);
      return;
    }
    setMenuYear(viewed.y);
    setOpenMenu(kind);
  };

  const selectMenuTarget = (kind: MenuKind, target: DateKey) => {
    goToDay(target);
    closeMenu(kind);
  };

  // Menus close on outside pointer down. Escape and arrow keys are
  // handled on the menu itself so focus returns to the segment.
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!breadcrumbRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openMenu]);

  // Opening a menu lands focus on the checked item, or the first item.
  useEffect(() => {
    if (!openMenu) return;
    const frame = window.requestAnimationFrame(() => {
      const menu = document.getElementById(`breadcrumb-menu-${openMenu}`);
      const target =
        menu?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
        menu?.querySelector<HTMLElement>('[role="menuitemradio"]');
      target?.focus();
      target?.scrollIntoView({ block: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [openMenu]);

  const monthMenuItems = (): BreadcrumbMenuItem[] =>
    MONTH_NAMES.map((label, index) => {
      const month = index + 1;
      const target = toKey(menuYear, month, Math.min(viewed.d, daysInMonth(menuYear, month)));
      return {
        key: `month-${menuYear}-${month}`,
        label,
        checked: menuYear === viewed.y && month === viewed.m,
        muted: target < todayKey,
        target,
      };
    });

  // Week rule: Sunday to Saturday weeks that intersect the viewed
  // month, labelled by the ISO week of their Monday with the full
  // date range. Selecting jumps to that Monday.
  const weekMenuItems = (): BreadcrumbMenuItem[] => {
    const monthStart = toKey(viewed.y, viewed.m, 1);
    const monthEnd = toKey(viewed.y, viewed.m, daysInMonth(viewed.y, viewed.m));
    const items: BreadcrumbMenuItem[] = [];
    for (let sunday = startOfWeek(monthStart); sunday <= monthEnd; sunday = addDays(sunday, 7)) {
      const monday = addDays(sunday, 1);
      const saturday = addDays(sunday, 6);
      const a = parseKey(sunday);
      const b = parseKey(saturday);
      const detail =
        a.m === b.m
          ? `${SHORT_MONTH_NAMES[a.m - 1]} ${a.d} – ${b.d}`
          : `${SHORT_MONTH_NAMES[a.m - 1]} ${a.d} – ${SHORT_MONTH_NAMES[b.m - 1]} ${b.d}`;
      items.push({
        key: `week-${sunday}`,
        label: `Week ${isoWeek(monday)}`,
        detail,
        checked: day >= sunday && day <= saturday,
        muted: saturday < todayKey,
        target: monday,
      });
    }
    return items;
  };

  const dayMenuItems = (): BreadcrumbMenuItem[] => {
    const sunday = startOfWeek(day);
    return DAY_NAMES.map((label, index) => {
      const target = addDays(sunday, index);
      return {
        key: `day-${target}`,
        label: `${label}, ${parseKey(target).d}`,
        checked: target === day,
        muted: target < todayKey,
        target,
      };
    });
  };

  const menuKeyDown = (kind: MenuKind) => (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(kind);
      return;
    }
    if (event.key === "Tab") {
      setOpenMenu(null);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    ];
    if (items.length === 0) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : event.key === "ArrowDown"
            ? (current + 1) % items.length
            : (current - 1 + items.length) % items.length;
    items[next].focus();
  };

  const renderMenu = (kind: MenuKind, items: BreadcrumbMenuItem[], alignClass: string) => {
    if (openMenu !== kind) return null;
    return (
      <div
        id={`breadcrumb-menu-${kind}`}
        role="menu"
        aria-label={kind === "month" ? "Choose month" : kind === "week" ? "Choose week" : "Choose day"}
        data-breadcrumb-menu={kind}
        onKeyDown={menuKeyDown(kind)}
        className={`absolute ${alignClass} top-full z-50 mt-2 max-h-[min(430px,72dvh)] overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl ${kind === "day" ? "w-max" : "min-w-[240px]"}`}
      >
        {kind === "month" ? (
          <div className="flex items-center justify-between px-1 pb-1">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => setMenuYear((year) => year - 1)}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
            >
              <ArrowLeft size={14} />
            </button>
            <span className="text-[14px] font-medium leading-[18px]">{menuYear}</span>
            <button
              type="button"
              aria-label="Next year"
              onClick={() => setMenuYear((year) => year + 1)}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
            >
              <ArrowRight size={14} />
            </button>
          </div>
        ) : null}
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            role="menuitemradio"
            aria-checked={item.checked}
            aria-current={kind === "day" && item.target === todayKey ? "date" : undefined}
            aria-label={kind === "day" && item.target === todayKey ? `${item.label}, today` : undefined}
            data-menu-target={item.target}
            onClick={() => selectMenuTarget(kind, item.target)}
            className={`flex min-h-9 w-full cursor-pointer items-center justify-between gap-6 rounded-lg px-3 py-2 text-left text-[15px] leading-[20px] transition-colors hover:bg-[var(--pill-hover)] focus:bg-[var(--pill-hover)] active:bg-[var(--pill-hover)] ${
              item.muted
                ? "text-ink-faint"
                : item.checked
                  ? "font-semibold text-ink-strong"
                  : "font-medium text-ink-strong"
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <span>{item.label}</span>
              {item.checked ? <Check size={14} weight="bold" aria-hidden="true" /> : null}
            </span>
            {item.detail ? (
              <span className="whitespace-nowrap text-[13px] font-normal leading-[18px] text-ink-faint">{item.detail}</span>
            ) : null}
          </button>
        ))}
      </div>
    );
  };

  const renderSegment = (
    kind: MenuKind,
    label: string,
    items: BreadcrumbMenuItem[],
    alignClass: string,
  ) => (
    <span className="relative inline-flex">
      <button
        type="button"
        ref={(el) => {
          segmentRefs.current[kind] = el;
        }}
        data-breadcrumb-segment={kind}
        aria-haspopup="menu"
        aria-expanded={openMenu === kind}
        aria-controls={`breadcrumb-menu-${kind}`}
        onClick={() => toggleMenu(kind)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && openMenu !== kind) {
            event.preventDefault();
            setMenuYear(viewed.y);
            setOpenMenu(kind);
          } else if (event.key === "Escape" && openMenu === kind) {
            event.preventDefault();
            closeMenu(kind);
          }
        }}
        className="cursor-pointer rounded-md px-2 py-1 text-left transition-colors hover:bg-[var(--pill-hover)] active:bg-[var(--pill-hover)] aria-expanded:bg-[var(--pill-hover)]"
      >
        {label}
      </button>
      {renderMenu(kind, items, alignClass)}
    </span>
  );

  const update = useCallback((next: NoteBlock[]) => {
    setBlocks(next);
    saveBlocks(dayRef.current, next);
  }, []);

  // Focus the block an Enter or Backspace just created or landed on.
  useEffect(() => {
    const target = focusIdRef.current;
    if (!target) return;
    focusIdRef.current = null;
    const el = listRef.current?.querySelector<HTMLTextAreaElement>(
      `[data-block-id="${target.id}"] textarea`,
    );
    if (el) {
      const caret = Math.min(el.value.length, Math.max(0, target.caret ?? el.value.length));
      el.focus();
      el.setSelectionRange(caret, caret);
    }
  }, [blocks]);

  const patch = (id: string, change: Partial<NoteBlock>) =>
    update(blocks.map((b) => (b.id === id ? { ...b, ...change } : b)));

  const splitAfter = (id: string, selectionStart: number, selectionEnd: number) => {
    const index = blocks.findIndex((b) => b.id === id);
    if (index < 0) return;
    const [first, second] = splitNoteBlock(blocks[index], selectionStart, selectionEnd);
    focusIdRef.current = { id: second.id, caret: 0 };
    update([...blocks.slice(0, index), first, second, ...blocks.slice(index + 1)]);
  };

  const removeBlock = (id: string) => {
    const index = blocks.findIndex((b) => b.id === id);
    const removed = blocks[index];
    const next = blocks.filter((b) => b.id !== id);
    if (removed && next.length === 0) {
      // The list stays editable, but the respawn keeps the removed
      // block's own kind and indent: backspacing the last empty line
      // must not turn it into a default checkbox.
      const fresh = { ...emptyBlock(removed.kind), indent: clampIndent(removed.indent) };
      focusIdRef.current = { id: fresh.id };
      update([fresh]);
      return;
    }
    const focus = next[Math.max(0, index - 1)];
    focusIdRef.current = { id: focus.id };
    update(next);
  };

  /** Replace the whole day, the landing state for cut, delete, typing,
      and paste over an all-block selection. Focus lands on the last
      block at the given caret. */
  const replaceAll = (next: NoteBlock[], caret?: number) => {
    const blocks = next.length > 0 ? next : [emptyBlock("task")];
    const last = blocks[blocks.length - 1];
    focusIdRef.current = { id: last.id, caret: caret ?? last.text.length };
    setAllSelected(false);
    update(blocks);
  };

  const clearAllToBlank = () => replaceAll([emptyBlock("task")], 0);

  /** Multiline paste into one block: text before the caret stays,
      parsed blocks land after it, text after the selection rides on
      the last parsed block. An empty target block is replaced. */
  const pasteIntoBlock = (
    id: string,
    selectionStart: number,
    selectionEnd: number,
    parsed: NoteBlock[],
  ) => {
    const index = blocks.findIndex((b) => b.id === id);
    if (index < 0 || parsed.length === 0) return;
    const block = blocks[index];
    const before = block.text.slice(0, selectionStart);
    const after = block.text.slice(selectionEnd);
    const last = parsed[parsed.length - 1];
    const withAfter = [...parsed.slice(0, -1), { ...last, text: last.text + after }];
    focusIdRef.current = { id: last.id, caret: last.text.length };
    if (!before) {
      update([...blocks.slice(0, index), ...withAfter, ...blocks.slice(index + 1)]);
    } else {
      update([
        ...blocks.slice(0, index),
        { ...block, text: before },
        ...withAfter,
        ...blocks.slice(index + 1),
      ]);
    }
  };

  const focusedBlockId = (target: EventTarget | null): string | null =>
    (target as HTMLElement | null)?.closest?.("[data-block-id]")?.getAttribute("data-block-id") ??
    null;

  // Capture phase on the list, so an all-block selection wins over the
  // per-block textarea handlers (Enter split, Backspace conversion).
  const listKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && !e.altKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setAllSelected(true);
      setAnnouncement(`All ${blocks.length} notes selected.`);
      return;
    }
    if (!allSelected) return;
    // Modifier-only keydowns arrive before the chord letter, pressing
    // Cmd on the way to Cmd+C must not collapse the selection.
    if (["Control", "Meta", "Alt", "Shift"].includes(e.key)) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setAllSelected(false);
      setAnnouncement("Selection cleared.");
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      clearAllToBlank();
      setAnnouncement("All notes deleted.");
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      clearAllToBlank();
    } else if (
      e.key.length === 1 &&
      !mod &&
      !e.altKey &&
      !e.nativeEvent.isComposing &&
      e.nativeEvent.keyCode !== 229
    ) {
      e.preventDefault();
      const kind = blocks.find((b) => b.id === focusedBlockId(e.target))?.kind ?? "task";
      replaceAll([{ ...emptyBlock(kind), text: e.key }], 1);
    } else if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Tab"].includes(e.key) ||
      mod
    ) {
      // Navigation and other chords collapse the selection and keep
      // their native or per-block meaning. Copy, cut, and paste are
      // clipboard events below, not keydowns.
      if (!(mod && ["c", "x", "v"].includes(e.key.toLowerCase()))) setAllSelected(false);
    }
  };

  const listCopyCapture = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!allSelected) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", serializeBlocks(blocks));
    setAnnouncement("All notes copied.");
  };

  const listCutCapture = (e: React.ClipboardEvent<HTMLDivElement>) => {
    // Cut removes exactly what is selected: everything under an
    // all-block selection, otherwise the native partial selection.
    if (!allSelected) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", serializeBlocks(blocks));
    clearAllToBlank();
    setAnnouncement("All notes cut.");
  };

  const listPasteCapture = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (allSelected) {
      e.preventDefault();
      replaceAll(parsePastedBlocks(text));
      setAnnouncement("Notes replaced from paste.");
      return;
    }
    if (!text.includes("\n")) return;
    const target = e.target as HTMLTextAreaElement;
    const id = focusedBlockId(e.target);
    if (!id || target.tagName !== "TEXTAREA") return;
    e.preventDefault();
    pasteIntoBlock(
      id,
      target.selectionStart ?? target.value.length,
      target.selectionEnd ?? target.value.length,
      parsePastedBlocks(text),
    );
  };

  const rowElements = useCallback((): HTMLElement[] => {
    if (!listRef.current) return [];
    return [...listRef.current.querySelectorAll<HTMLElement>("[data-block-id]")];
  }, []);

  /** Arrow Up/Down across blocks: focus the neighbouring block's
      textarea, caret on the line nearest the source (last line coming
      from below, first from above), column preserved by pixel x. */
  const arrowNavigate = useCallback(
    (index: number, dir: -1 | 1, desiredX: number): boolean => {
      const rows = rowElements();
      const targetRow = rows[index + dir];
      const el = targetRow?.querySelector<HTMLTextAreaElement>("textarea");
      if (!el) return false;
      const font = window.getComputedStyle(el).font;
      const lines = visualLines(el.value, el.clientWidth, font);
      const line = dir < 0 ? lines[lines.length - 1] : lines[0];
      const caret = indexForX(el.value, line, desiredX, font);
      el.focus({ preventScroll: true });
      el.setSelectionRange(caret, caret);
      el.scrollIntoView({ block: "nearest" });
      return true;
    },
    [rowElements],
  );

  /** Insertion index and line offset for a pointer y over the list. */
  const insertionForY = useCallback(
    (clientY: number): { insertion: number; lineTop: number } => {
      const rows = rowElements();
      const listRect = listRef.current?.getBoundingClientRect();
      let insertion = rows.length;
      for (let i = 0; i < rows.length; i++) {
        const rect = rows[i].getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) {
          insertion = i;
          break;
        }
      }
      let lineTop = 0;
      if (listRect && rows.length > 0) {
        if (insertion === 0) {
          lineTop = rows[0].getBoundingClientRect().top - listRect.top - 5;
        } else if (insertion >= rows.length) {
          const last = rows[rows.length - 1].getBoundingClientRect();
          lineTop = last.bottom - listRect.top + 3;
        } else {
          const above = rows[insertion - 1].getBoundingClientRect();
          const below = rows[insertion].getBoundingClientRect();
          lineTop = (above.bottom + below.top) / 2 - listRect.top - 1;
        }
      }
      return { insertion, lineTop };
    },
    [rowElements],
  );

  const lineTopForInsertion = useCallback(
    (insertion: number): number => {
      const rows = rowElements();
      const listRect = listRef.current?.getBoundingClientRect();
      if (!listRect || rows.length === 0) return 0;
      if (insertion === 0) return rows[0].getBoundingClientRect().top - listRect.top - 5;
      if (insertion >= rows.length) {
        return rows[rows.length - 1].getBoundingClientRect().bottom - listRect.top + 3;
      }
      const above = rows[insertion - 1].getBoundingClientRect();
      const below = rows[insertion].getBoundingClientRect();
      return (above.bottom + below.top) / 2 - listRect.top - 1;
    },
    [rowElements],
  );

  /** Calendar drop preview for a task at a pointer position, or null. */
  const previewForPointer = useCallback(
    (block: NoteBlock, clientX: number, clientY: number): DropPreview | null => {
      const section = calendarRef.current;
      if (!section || block.kind !== "task") return null;
      const rect = section.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        return null;
      }
      const grid = section.querySelector<HTMLElement>("[data-calendar-grid]");
      if (!grid) return null;
      const gridRect = grid.getBoundingClientRect();
      const existing = blockTimeRange(block);
      const duration = existing ? existing.end - existing.start : 60;
      const start = snapDropStart(minutesFromGridOffset(clientY - gridRect.top, CALENDAR_ROW_H), duration);
      return { title: block.text.trim(), start, end: start + duration };
    },
    [],
  );

  const overCalendarAt = useCallback((clientX: number, clientY: number): boolean => {
    const rect = calendarRef.current?.getBoundingClientRect();
    if (!rect) return false;
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }, []);

  const startPointerDrag = useCallback(
    (block: NoteBlock, event: React.PointerEvent<HTMLButtonElement>) => {
      const row = rowElements().find((el) => el.dataset.blockId === block.id);
      if (!row) return;
      const rowRect = row.getBoundingClientRect();
      const offsetY = event.clientY - rowRect.top;
      const isTouch = event.pointerType === "touch";
      let active = false;
      let cancelled = false;
      let longPress: number | undefined;

      const activate = (clientX: number, clientY: number) => {
        active = true;
        const { insertion, lineTop } = insertionForY(clientY);
        setDrag({
          id: block.id,
          mode: "pointer",
          insertion,
          ghost: { left: rowRect.left, top: clientY - offsetY, width: rowRect.width },
          lineTop,
          overCalendar: overCalendarAt(clientX, clientY),
          preview: previewForPointer(block, clientX, clientY),
        });
        setAnnouncement(`Picked up ${block.text || "block"}.`);
      };

      if (isTouch) {
        longPress = window.setTimeout(() => activate(event.clientX, event.clientY), 250);
      }

      const onMove = (move: PointerEvent) => {
        if (cancelled) return;
        if (!active) {
          if (isTouch) {
            if (Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) > 10) {
              window.clearTimeout(longPress);
              cleanup();
            }
            return;
          }
          if (Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) < 4) return;
          activate(move.clientX, move.clientY);
          return;
        }
        move.preventDefault();
        // Gentle auto-scroll near viewport edges, and inside the
        // calendar grid when hovering its top or bottom.
        if (move.clientY < 60) window.scrollBy(0, -12);
        else if (move.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
        const scroller = calendarRef.current?.querySelector<HTMLElement>("[data-calendar-scroll]");
        if (scroller && overCalendarAt(move.clientX, move.clientY)) {
          const rect = scroller.getBoundingClientRect();
          if (move.clientY < rect.top + 48) scroller.scrollTop -= 12;
          else if (move.clientY > rect.bottom - 48) scroller.scrollTop += 12;
        }
        const overCalendar = overCalendarAt(move.clientX, move.clientY);
        const { insertion, lineTop } = insertionForY(move.clientY);
        setDrag({
          id: block.id,
          mode: "pointer",
          insertion,
          ghost: { left: rowRect.left, top: move.clientY - offsetY, width: rowRect.width },
          lineTop: overCalendar ? null : lineTop,
          overCalendar,
          preview: previewForPointer(block, move.clientX, move.clientY),
        });
      };

      const onUp = (up: PointerEvent) => {
        window.clearTimeout(longPress);
        cleanup();
        if (!active || cancelled) return;
        const current = blocksRef.current;
        const from = current.findIndex((b) => b.id === block.id);
        const preview = previewForPointer(block, up.clientX, up.clientY);
        if (preview && block.kind === "task") {
          const change = calendarDropPatch(block, preview.start);
          update(current.map((b) => (b.id === block.id ? { ...b, ...change } : b)));
          setAnnouncement(`Scheduled ${block.text || "task"} at ${formatInlineRange(preview.start, preview.end)}.`);
        } else if (overCalendarAt(up.clientX, up.clientY)) {
          // Only tasks drop on the calendar; anything else cancels.
          setAnnouncement("Drop cancelled. Only tasks can be scheduled on the calendar.");
        } else {
          const { insertion } = insertionForY(up.clientY);
          const next = reorderBlocks(current, from, insertion);
          if (next !== current) update(next);
          setAnnouncement(`Dropped ${block.text || "block"} at position ${insertion + 1}.`);
        }
        setDrag(null);
      };

      const onKey = (key: KeyboardEvent) => {
        if (key.key !== "Escape") return;
        cancelled = true;
        window.clearTimeout(longPress);
        cleanup();
        setDrag(null);
        setAnnouncement("Drag cancelled.");
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        window.removeEventListener("keydown", onKey);
        document.body.style.userSelect = "";
        document.body.style.touchAction = "";
      };

      document.body.style.userSelect = "none";
      if (isTouch) document.body.style.touchAction = "none";
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      window.addEventListener("keydown", onKey);
    },
    [insertionForY, overCalendarAt, previewForPointer, rowElements, update],
  );

  const keyboardDragKey = (block: NoteBlock, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeBlock(block.id);
      setAnnouncement(`Deleted ${block.text || "block"}.`);
      return;
    }
    if (drag?.mode === "keyboard" && drag.id === block.id) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const insertion = Math.min(
          blocks.length,
          Math.max(0, drag.insertion + (e.key === "ArrowDown" ? 1 : -1)),
        );
        setDrag({ ...drag, insertion, lineTop: lineTopForInsertion(insertion) });
        setAnnouncement(`Position ${insertion + 1} of ${blocks.length + 1}.`);
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        const from = blocks.findIndex((b) => b.id === block.id);
        const next = reorderBlocks(blocks, from, drag.insertion);
        if (next !== blocks) update(next);
        setDrag(null);
        setAnnouncement(`Dropped ${block.text || "block"}.`);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setDrag(null);
        setAnnouncement("Drag cancelled.");
      }
      return;
    }
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      const from = blocks.findIndex((b) => b.id === block.id);
      setDrag({
        id: block.id,
        mode: "keyboard",
        insertion: from,
        ghost: null,
        lineTop: lineTopForInsertion(from),
        overCalendar: false,
        preview: null,
      });
      setAnnouncement(
        `Picked up ${block.text || "block"}. Arrow keys move, Space drops, Escape cancels.`,
      );
    }
  };

  /** Calendar block rescheduled by dragging it in DayCalendar. List order
      is untouched, only the inline time in the task text changes, in
      the same format the calendar drop writes. */
  const reschedule = useCallback(
    (id: string, startMinutes: number): boolean => {
      const current = blocksRef.current;
      const block = current.find((b) => b.id === id);
      if (!block || block.kind !== "task") return false;
      const change = reschedulePatch(block, startMinutes);
      const existing = blockTimeRange(block);
      const next = change.text ? findInlineTime(change.text)?.range : null;
      if (existing && next && existing.start === next.start && existing.end === next.end) {
        return false;
      }
      update(current.map((b) => (b.id === id ? { ...b, ...change } : b)));
      setAnnouncement(
        `Scheduled ${block.text || "task"} at ${next ? formatInlineRange(next.start, next.end) : ""}.`,
      );
      return true;
    },
    [update],
  );

  /** Calendar edge resize, called live during the drag so the inline
      time in the task text follows the edge. */
  const resizeEvent = useCallback(
    (id: string, startMinutes: number, endMinutes: number) => {
      const current = blocksRef.current;
      const block = current.find((b) => b.id === id);
      if (!block || block.kind !== "task") return;
      const change = rangePatch(block, startMinutes, endMinutes);
      if (change.text === block.text) return;
      update(current.map((b) => (b.id === id ? { ...b, ...change } : b)));
    },
    [update],
  );

  const startDividerDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      move.preventDefault();
      applySplit(((move.clientX - rect.left) / rect.width) * 100);
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const dividerKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      applySplit(splitRef.current + (e.key === "ArrowRight" ? 2 : -2));
    } else if (e.key === "Home") {
      e.preventDefault();
      applySplit(DEFAULT_SPLIT_PERCENT);
    }
  };

  const { m, d } = parseKey(day);
  const draggedBlock = drag ? blocks.find((b) => b.id === drag.id) : undefined;

  return (
    <div
      ref={containerRef}
      className="flex w-full flex-col lg:h-[calc(100dvh-72px)] lg:flex-row"
    >
      <section
        aria-label="Notes"
        data-notes-panel
        className="flex min-w-0 flex-col px-6 pb-6 pt-6 lg:min-h-0 lg:overflow-y-auto lg:px-10"
        style={isDesktop ? { flex: `0 0 ${split}%` } : undefined}
      >
        <h1 className="sr-only">
          Notes for {DAY_NAMES[dayOfWeek(day)]}, {MONTH_NAMES[m - 1]} {d}
        </h1>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div
            ref={breadcrumbRef}
            className="flex min-w-0 flex-wrap items-center gap-1 text-[16px] leading-[21px] text-ink-strong"
          >
            {renderSegment("month", MONTH_NAMES[m - 1], monthMenuItems(), "left-0")}
            <span aria-hidden="true" className="text-ink-fainter">/</span>
            {renderSegment("week", `Week ${isoWeek(day)}`, weekMenuItems(), "left-0")}
            <span aria-hidden="true" className="text-ink-fainter">/</span>
            {renderSegment(
              "day",
              `${DAY_NAMES[dayOfWeek(day)]}, ${d}`,
              dayMenuItems(),
              "right-0",
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 text-ink-faint">
            {!isToday ? (
              <button
                type="button"
                onClick={() => goToDay(todayKey)}
                className="flex min-h-6 cursor-pointer items-center rounded-md px-2.5 text-[14px] leading-[18px] text-ink-body transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
              >
                Today
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Previous day (Left arrow key)"
              title="Previous day (Left arrow key)"
              onClick={() => goToDay(addDays(day, -1))}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
            >
              <ArrowLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next day (Right arrow key)"
              title="Next day (Right arrow key)"
              onClick={() => goToDay(addDays(day, 1))}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
            >
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              aria-label="Notes help and keyboard shortcuts"
              title="Notes help and keyboard shortcuts (Command or Control plus /)"
              onClick={onOpenShortcuts}
              className="ml-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
            >
              <Question size={16} />
            </button>
          </div>
        </div>
        <div className="mt-[24px] border-t border-border" />

        <div
          ref={listRef}
          data-notes-list
          data-all-selected={allSelected || undefined}
          onKeyDownCapture={listKeyDownCapture}
          onCopy={listCopyCapture}
          onCut={listCutCapture}
          onPaste={listPasteCapture}
          onPointerDownCapture={() => {
            if (allSelected) setAllSelected(false);
          }}
          className="relative mt-6 flex flex-col gap-2"
        >
          {blocks.map((block, index) => (
            <BlockRow
              key={block.id}
              block={block}
              index={index}
              marker={markers.get(block.id)}
              dragging={drag?.id === block.id}
              selected={allSelected}
              onPatch={(change) => patch(block.id, change)}
              onEnter={(selectionStart, selectionEnd) => splitAfter(block.id, selectionStart, selectionEnd)}
              onRemove={() => removeBlock(block.id)}
              onHandlePointerDown={(e) => startPointerDrag(block, e)}
              onHandleKeyDown={(e) => keyboardDragKey(block, e)}
              onArrowNavigate={(dir, x) => arrowNavigate(index, dir, x)}
            />
          ))}
          {drag && drag.lineTop !== null ? (
            <div
              aria-hidden="true"
              data-insertion-line
              className="pointer-events-none absolute left-0 right-0 z-10 h-[2px] rounded bg-[var(--donate)]"
              style={{ top: drag.lineTop }}
            />
          ) : null}
        </div>

      </section>

      {/* Stacked layout separator: static hairline between notes and
          calendar under the lg breakpoint, matching the vertical
          divider token. Desktop keeps the single draggable divider. */}
      <div
        aria-hidden="true"
        data-stacked-divider
        className="h-px w-full shrink-0 bg-border lg:hidden"
      />

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize notes and calendar panels"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={Math.round(split)}
        tabIndex={0}
        data-split-divider
        onPointerDown={startDividerDrag}
        onKeyDown={dividerKey}
        onDoubleClick={() => applySplit(DEFAULT_SPLIT_PERCENT)}
        className="group relative z-20 mx-[-12px] hidden w-6 shrink-0 cursor-col-resize touch-none items-stretch justify-center lg:flex"
      >
        <span
          aria-hidden="true"
          data-divider-line
          className="w-px bg-border transition-all group-hover:w-[3px] group-hover:bg-[var(--donate)] group-focus-visible:w-[3px] group-focus-visible:bg-[var(--donate)]"
        />
      </div>

      <div className="flex h-[70dvh] min-w-0 flex-1 flex-col lg:h-auto lg:min-h-0">
      <DayCalendar
        day={day}
        isToday={isToday}
        events={events}
        sectionRef={calendarRef}
        dropActive={!!drag?.overCalendar && draggedBlock?.kind === "task"}
        dropPreview={drag?.preview ?? null}
        onReschedule={reschedule}
        onResize={resizeEvent}
        onAnnounce={setAnnouncement}
      />
      </div>

      {drag?.ghost && draggedBlock ? (
        <div
          aria-hidden="true"
          data-drag-ghost
          className="pointer-events-none fixed z-50 flex items-start gap-[8px] rounded-md bg-background px-2 py-1 opacity-90 shadow-lg ring-1 ring-border"
          style={{
            left: drag.ghost.left,
            top: drag.ghost.top,
            width: drag.ghost.width,
            paddingLeft: `${visualIndent(draggedBlock) + 8}px`,
          }}
        >
          <span className="mt-[2px] flex h-4 w-4 shrink-0 items-center justify-center text-ink-faint">
            {draggedBlock.kind === "task" ? (
              <span className="block h-4 w-4 rounded-[4px] border-[1.5px] border-ink-fainter" />
            ) : draggedBlock.kind === "bullet" ? (
              "•"
            ) : (
              `${markers.get(draggedBlock.id) ?? 1}.`
            )}
          </span>
          <span className="text-[16px] leading-[21px] text-ink-task">
            {coloredInlineText(draggedBlock.text, activeInlineTime(draggedBlock), !!draggedBlock.done)}
          </span>
        </div>
      ) : null}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function initialSplit(): number {
  try {
    const raw = window.localStorage.getItem(SPLIT_STORAGE_KEY);
    const value = raw === null ? Number.NaN : Number(raw);
    return clampSplitPercent(value, window.innerWidth);
  } catch {
    return DEFAULT_SPLIT_PERCENT;
  }
}

function blocksForDay(day: DateKey): NoteBlock[] {
  // Every fresh day starts empty, today included: one empty task block,
  // no sample content.
  const stored = loadBlocks(day);
  if (stored && stored.length > 0) return stored;
  return [emptyBlock("task")];
}

/** Left padding in px: indent levels only. Bullets, tasks, and numbered
    items all start flush at level 0; nesting shifts every kind the same. */
function visualIndent(block: NoteBlock): number {
  return clampIndent(block.indent) * 28;
}

/** Inline time that schedules the task, colored in the editor and
    drag ghost. Tasks only. */
function activeInlineTime(block: NoteBlock): InlineTime | null {
  if (block.kind !== "task") return null;
  return findInlineTime(block.text);
}

/** Task text with only the matched time span in the accent color:
    blue in dark like the Donate button, reddish in light. Done tasks
    keep the accent span struck through with the rest. */
function coloredInlineText(text: string, inline: InlineTime | null, done: boolean) {
  if (!inline) return text;
  return (
    <>
      {text.slice(0, inline.index)}
      <span
        data-inline-time
        className={`text-[var(--accent-strong)] ${done ? "line-through" : ""}`}
      >
        {text.slice(inline.index, inline.index + inline.length)}
      </span>
      {text.slice(inline.index + inline.length)}
    </>
  );
}


interface VisualLine {
  start: number;
  end: number;
}

let measureContext: CanvasRenderingContext2D | null = null;

function textWidth(text: string, font: string): number {
  if (!measureContext) {
    measureContext = document.createElement("canvas").getContext("2d");
  }
  if (!measureContext) return text.length * 8;
  measureContext.font = font;
  return measureContext.measureText(text).width;
}

/** Visual (wrapped) lines of textarea text at a given width, as
    character ranges. Greedy word wrap matching the mirror backdrop:
    break after spaces where possible, break long words anywhere,
    explicit newlines always break. */
function visualLines(text: string, width: number, font: string): VisualLine[] {
  if (width <= 0) return [{ start: 0, end: text.length }];
  const lines: VisualLine[] = [];
  let paraStart = 0;
  for (let p = 0; p <= text.length; p++) {
    if (p !== text.length && text[p] !== "\n") continue;
    const paraEnd = p;
    if (paraStart === paraEnd) {
      lines.push({ start: paraStart, end: paraEnd });
    } else {
      let lineStart = paraStart;
      let lastBreak = -1;
      let i = paraStart;
      while (i < paraEnd) {
        if (text[i] === " ") lastBreak = i + 1;
        if (i > lineStart && textWidth(text.slice(lineStart, i + 1), font) > width) {
          const breakAt = lastBreak > lineStart && lastBreak <= i ? lastBreak : i;
          lines.push({ start: lineStart, end: breakAt });
          lineStart = breakAt;
          lastBreak = -1;
          i = breakAt;
          continue;
        }
        i++;
      }
      lines.push({ start: lineStart, end: paraEnd });
    }
    paraStart = p + 1;
  }
  return lines;
}

function caretLineIndex(lines: VisualLine[], caret: number): number {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (caret < line.end) return i;
    if (caret === line.end) {
      const next = lines[i + 1];
      // At a wrap boundary the caret sits on the next line; at a
      // newline or end of text it stays on this one.
      if (next && next.start === caret) continue;
      return i;
    }
  }
  return lines.length - 1;
}

/** Character index in a visual line closest to a pixel x. */
function indexForX(text: string, line: VisualLine, desiredX: number, font: string): number {
  let best = line.start;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (let i = line.start; i <= line.end; i++) {
    const diff = Math.abs(textWidth(text.slice(line.start, i), font) - desiredX);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return best;
}

interface RowProps {
  block: NoteBlock;
  index: number;
  marker?: number;
  dragging: boolean;
  selected: boolean;
  onPatch: (change: Partial<NoteBlock>) => void;
  onEnter: (selectionStart: number, selectionEnd: number) => void;
  onRemove: () => void;
  onHandlePointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onHandleKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
  onArrowNavigate: (dir: -1 | 1, desiredX: number) => boolean;
}

function BlockRow({
  block,
  index,
  marker,
  dragging,
  selected,
  onPatch,
  onEnter,
  onRemove,
  onHandlePointerDown,
  onHandleKeyDown,
  onArrowNavigate,
}: RowProps) {
  const isUrl = /^https?:\/\/\S+$/.test(block.text.trim());
  const indent = clampIndent(block.indent);
  const inline = activeInlineTime(block);
  const backdropRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      (e.key === "ArrowUp" || e.key === "ArrowDown") &&
      !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey &&
      e.currentTarget.selectionStart === e.currentTarget.selectionEnd
    ) {
      // Each block is its own textarea, so native arrows only move
      // within this block. On the first or last visual line, cross
      // to the neighbouring block instead; inside a wrapping block
      // the native line move runs first.
      const el = e.currentTarget;
      const caret = el.selectionStart ?? 0;
      const font = window.getComputedStyle(el).font;
      const lines = visualLines(el.value, el.clientWidth, font);
      const lineIndex = caretLineIndex(lines, caret);
      const atEdge = e.key === "ArrowUp" ? lineIndex === 0 : lineIndex === lines.length - 1;
      if (atEdge) {
        e.preventDefault();
        const x = textWidth(el.value.slice(lines[lineIndex].start, caret), font);
        onArrowNavigate(e.key === "ArrowUp" ? -1 : 1, x);
      }
    } else if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      e.nativeEvent.keyCode !== 229
    ) {
      e.preventDefault();
      onEnter(
        e.currentTarget.selectionStart ?? block.text.length,
        e.currentTarget.selectionEnd ?? block.text.length,
      );
    } else if (e.key === " " && e.currentTarget.selectionStart === block.text.length) {
      // Markdown shortcuts: "[]" then space makes a checkbox, "-" then
      // space makes a bullet, "1." then space makes a numbered item.
      // Only the exact shortcut text converts.
      const kind = shortcutKind(block.text);
      if (kind && kind !== block.kind) {
        e.preventDefault();
        onPatch({
          kind,
          text: "",
          ...(kind === "task" ? { done: false } : { done: undefined }),
        });
      } else if (kind === block.kind) {
        e.preventDefault();
        onPatch({ text: "" });
      }
    } else if (e.key === "Backspace" && block.text === "") {
      e.preventDefault();
      if (indent > 0) {
        onPatch({ indent: indent - 1 });
      } else if (block.kind !== "text") {
        // Notion-style: backspace on an empty checkbox, bullet, or
        // numbered item turns it into a plain text line to type in
        // instead of deleting the block.
        onPatch({ kind: "text", done: undefined });
      } else {
        onRemove();
      }
    } else if (
      (e.metaKey || e.ctrlKey) &&
      !e.altKey &&
      !e.shiftKey &&
      (e.key === "]" || e.key === "[")
    ) {
      // Indent chords: Cmd or Ctrl plus bracket. Arrow keys stay native,
      // so Cmd or Ctrl plus left or right moves the caret to the start
      // or end of the text instead of indenting. This handler only runs
      // while editing a block, and day stepping ignores modifier combos.
      // Shift stays native for selection. Tab stays free to move
      // focus, so the editor is never a keyboard trap.
      e.preventDefault();
      onPatch({ indent: clampIndent(indent + (e.key === "]" ? 1 : -1)) });
    }
  };

  return (
    <div
      data-block-id={block.id}
      className={`group relative flex items-start gap-[8px] ${dragging ? "opacity-40" : ""}`}
      style={{ paddingLeft: `${visualIndent(block)}px` }}
    >
      <button
        type="button"
        data-drag-handle
        aria-label={`Drag to reorder ${block.text || block.kind}. Indent with Command or Control plus right bracket, outdent with left bracket.`}
        onPointerDown={onHandlePointerDown}
        onKeyDown={onHandleKeyDown}
        className="absolute top-0 flex h-6 w-6 cursor-grab touch-none items-center justify-center rounded text-ink-fainter opacity-0 transition-opacity hover:text-ink-muted focus:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 active:cursor-grabbing [@media(hover:none)]:opacity-60"
        style={{ left: `${visualIndent(block) - 28}px` }}
      >
        <span aria-hidden="true" className="grid grid-cols-2 gap-[2.5px]">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="h-[3px] w-[3px] rounded-full bg-current" />
          ))}
        </span>
      </button>

      {block.kind === "task" ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={!!block.done}
          aria-label={block.text || "Task"}
          onClick={() => onPatch({ done: !block.done })}
          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded"
        >
          <span
            aria-hidden="true"
            className={`flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
              block.done
                ? "border-[var(--accent-strong)] bg-[var(--accent-strong)] text-white"
                : "border-ink-fainter text-transparent hover:border-ink-faint"
            }`}
          >
            <Check size={11} weight="bold" />
          </span>
        </button>
      ) : block.kind === "bullet" ? (
        <span aria-hidden="true" className="mt-[1px] w-6 shrink-0 text-center text-[16px] leading-[21px] text-ink-faint">
          •
        </span>
      ) : block.kind === "text" ? null : (
        <span aria-hidden="true" className="mt-[1px] w-6 shrink-0 pl-1 text-[16px] leading-[21px] text-ink-faint">
          {marker ?? 1}.
        </span>
      )}

      <div className="flex min-w-0 flex-1 items-baseline gap-x-2.5">
        {/* One stable editor for every block: mirror backdrop plus a
            transparent textarea, whether or not an inline time
            matches. Swapping between a plain textarea and this
            overlay when a match first appears remounted the element
            and dropped focus and caret, so the structure never
            changes while typing, only the backdrop text and span. */}
        <div
          data-inline-editor
          className="relative grid min-w-0 flex-1 overflow-hidden align-baseline"
        >
          <div
            ref={backdropRef}
            aria-hidden="true"
            data-inline-backdrop
            className={`pointer-events-none col-start-1 row-start-1 min-w-0 select-none whitespace-pre-wrap break-words rounded-[3px] py-[1px] font-sans text-[16px] leading-[21px] ${
              selected
                ? "bg-[color-mix(in_srgb,var(--accent-strong)_28%,transparent)]"
                : ""
            } ${
              block.done ? "text-ink-faint line-through" : "text-ink-task"
            } ${isUrl ? "underline decoration-ink-faint underline-offset-2" : ""}`}
          >
            {block.text ? coloredInlineText(block.text, inline, !!block.done) : null}
            {"\u200b"}
          </div>
          <textarea
            value={block.text}
            rows={1}
            aria-label={`${block.kind === "task" ? "Task" : block.kind === "bullet" ? "Bullet" : block.kind === "numbered" ? "Numbered item" : "Note"} ${index + 1}${block.text ? `: ${block.text}` : ""}`}
            onChange={(e) => onPatch({ text: e.target.value })}
            onKeyDown={onKeyDown}
            onScroll={(e) => {
              const backdrop = backdropRef.current;
              if (backdrop) {
                backdrop.style.transform = `translate(${-e.currentTarget.scrollLeft}px, ${-e.currentTarget.scrollTop}px)`;
              }
            }}
            className={`col-start-1 row-start-1 min-h-6 w-full min-w-0 resize-none bg-transparent py-[1px] font-sans text-[16px] leading-[21px] text-transparent outline-none focus-visible:outline-none selection:bg-[color-mix(in_srgb,var(--accent-strong)_28%,transparent)] selection:text-transparent ${
              block.done ? "caret-[var(--ink-faint)]" : "caret-[var(--ink-task)]"
            }`}
          />
        </div>
        {isUrl ? (
          <a
            href={block.text.trim()}
            target="_blank"
            rel="noreferrer"
            aria-label="Open link"
            className="flex min-h-6 shrink-0 items-center rounded px-1 text-[13px] leading-[18px] text-ink-faint opacity-0 transition-opacity hover:text-ink-strong focus:opacity-100 group-hover:opacity-100"
          >
            Open
          </a>
        ) : null}
      </div>

      <button
        type="button"
        aria-label={`Delete ${block.text || block.kind}`}
        onClick={onRemove}
        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-ink-fainter opacity-0 transition-opacity hover:text-ink-strong focus:opacity-100 group-hover:opacity-100"
      >
        <X size={16} />
      </button>
    </div>
  );
}
