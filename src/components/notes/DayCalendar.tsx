import { useEffect, useMemo, useRef, useState, type RefObject } from "react";

import {
  CALENDAR_ROW_H,
  clampRescheduleStart,
  formatClock,
  resizeRange,
  snapRescheduleStart,
  type CalendarEvent,
  type TimeRange,
} from "@/lib/notes";
import { dayOfWeek, parseKey, type DateKey } from "@/lib/dates";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const FIRST_HOUR = 0; // midnight, the grid covers the full day
const LAST_HOUR = 23; // 11 PM label, grid ends at midnight
const OPEN_HOUR = 6; // the scroll opens at 6 AM
const ROW_H = CALENDAR_ROW_H;

export interface DropPreview {
  title: string;
  start: number;
  end: number;
}

interface Props {
  day: DateKey;
  isToday: boolean;
  events: CalendarEvent[];
  /** Highlighted while a task drag hovers the panel. */
  dropActive?: boolean;
  dropPreview?: DropPreview | null;
  sectionRef?: RefObject<HTMLElement | null>;
  /** Apply a reschedule. Returns true when the time actually changed,
      in which case the caller announces it, mirroring the task drop. */
  onReschedule: (id: string, startMinutes: number) => boolean;
  /** Edge resize: called live during the drag so the inline time in the task text
      follows, again with the original range on Escape, and once more
      on release. */
  onResize: (id: string, startMinutes: number, endMinutes: number) => void;
  onAnnounce: (message: string) => void;
}

interface RescheduleDrag {
  id: string;
  mode: "pointer" | "keyboard";
  title: string;
  originalStart: number;
  duration: number;
  /** Prospective start, snapped for pointer drags, exact for keyboard. */
  start: number;
  column: number;
  columns: number;
}

interface ResizeDrag {
  id: string;
  edge: "start" | "end";
  title: string;
  original: TimeRange;
  current: TimeRange;
}

interface PendingPointer {
  pointerId: number;
  element: HTMLElement;
  event: CalendarEvent;
  column: number;
  columns: number;
  startClientX: number;
  startClientY: number;
  /** Pointer offset below the block top, so the block does not jump. */
  grabOffsetY: number;
  isTouch: boolean;
  active: boolean;
  cancelled: boolean;
  longPress: number | undefined;
  cleanup: () => void;
}

/** Day calendar: events derived from timed tasks in the notes, on a
    full-day hour grid that scrolls inside its fixed panel and opens at
    6 AM, with a now-line on today. Blocks drag vertically to
    reschedule, mirroring the notes list drag: dashed preview, dimmed
    original, Escape cancels, touch long-press, keyboard pickup with
    arrows. Top and bottom edges drag to resize in 5 minute steps with
    the inline time updating live. Overlap is allowed, as in the resting
    render. */
export default function DayCalendar({
  day,
  isToday,
  events,
  dropActive,
  dropPreview,
  sectionRef,
  onReschedule,
  onResize,
  onAnnounce,
}: Props) {
  const [now, setNow] = useState(() => new Date());
  const [drag, setDrag] = useState<RescheduleDrag | null>(null);
  const [resize, setResize] = useState<ResizeDrag | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<PendingPointer | null>(null);
  const dragRef = useRef<RescheduleDrag | null>(null);
  const callbacksRef = useRef({ onReschedule, onResize, onAnnounce });
  useEffect(() => {
    dragRef.current = drag;
    callbacksRef.current = { onReschedule, onResize, onAnnounce };
  });

  // Entering Notes on today, and switching back to today, scrolls so
  // the present time is in view, now-line about one third from the
  // top. Other dates keep the current scroll position. Manual
  // scrolling during a visit is left alone until the date changes.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    if (isToday) {
      const nowDate = new Date();
      const minutes = nowDate.getHours() * 60 + nowDate.getMinutes();
      const nowTop = (minutes / 60) * ROW_H + ROW_H / 2;
      const max = scroller.scrollHeight - scroller.clientHeight;
      scroller.scrollTop = Math.min(
        Math.max(nowTop - scroller.clientHeight / 3, 0),
        Math.max(max, 0),
      );
    } else if (scroller.scrollTop === 0) {
      scroller.scrollTop = OPEN_HOUR * ROW_H;
    }
  }, [day, isToday]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // A day change or unmount mid-drag drops the pending pointer quietly.
  useEffect(
    () => () => {
      pendingRef.current?.cleanup();
      pendingRef.current = null;
    },
    [day],
  );

  const { m, d } = parseKey(day);
  const heading = `${DAY_NAMES[dayOfWeek(day)]}, ${MONTH_NAMES[m - 1]} ${d}`;
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
  const gridH = (LAST_HOUR - FIRST_HOUR + 1) * ROW_H + ROW_H / 2;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNow = isToday;

  const placed = useMemo(() => placeEvents(events), [events]);

  const prospectiveStart = (pending: PendingPointer, clientY: number): number => {
    const duration = pending.event.end - pending.event.start;
    // Delta from the grab point, so short blocks rendered at minimum
    // height do not jump and the block follows the pointer exactly.
    const raw = pending.event.start + ((clientY - pending.startClientY) / ROW_H) * 60;
    return snapRescheduleStart(raw, duration);
  };

  const finishDrag = (current: RescheduleDrag) => {
    setDrag(null);
    if (current.start === current.originalStart) {
      callbacksRef.current.onAnnounce(`Dropped ${current.title || "task"}.`);
      return;
    }
    const changed = callbacksRef.current.onReschedule(current.id, current.start);
    if (!changed) callbacksRef.current.onAnnounce(`Dropped ${current.title || "task"}.`);
  };

  const cancelDrag = () => {
    setDrag(null);
    callbacksRef.current.onAnnounce("Drag cancelled.");
  };

  const startPointerDrag = (
    event: CalendarEvent,
    column: number,
    columns: number,
    pointer: React.PointerEvent<HTMLElement>,
  ) => {
    if (dragRef.current || pendingRef.current) return;
    if (pointer.pointerType === "mouse" && pointer.button !== 0) return;
    const element = pointer.currentTarget;
    const rect = element.getBoundingClientRect();
    const isTouch = pointer.pointerType === "touch";
    const pending: PendingPointer = {
      pointerId: pointer.pointerId,
      element,
      event,
      column,
      columns,
      startClientX: pointer.clientX,
      startClientY: pointer.clientY,
      grabOffsetY: pointer.clientY - rect.top,
      isTouch,
      active: false,
      cancelled: false,
      longPress: undefined,
      cleanup: () => {},
    };
    pendingRef.current = pending;

    // Capture so fast movement outside the block keeps the drag. Guarded
    // because a synthetic or already released pointer can throw.
    try {
      element.setPointerCapture(pointer.pointerId);
    } catch {
      // Window listeners below still carry the drag.
    }

    const activate = (clientY: number) => {
      pending.active = true;
      if (isTouch) document.body.style.touchAction = "none";
      setDrag({
        id: event.id,
        mode: "pointer",
        title: event.title,
        originalStart: event.start,
        duration: event.end - event.start,
        start: prospectiveStart(pending, clientY),
        column,
        columns,
      });
      callbacksRef.current.onAnnounce(`Picked up ${event.title || "task"}.`);
    };

    if (isTouch) {
      pending.longPress = window.setTimeout(() => activate(pending.startClientY), 250);
    }

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pending.pointerId || pending.cancelled) return;
      if (!pending.active) {
        if (isTouch) {
          // Movement before the long press is a scroll, not a drag.
          if (Math.hypot(move.clientX - pending.startClientX, move.clientY - pending.startClientY) > 10) {
            pending.cleanup();
            pendingRef.current = null;
          }
          return;
        }
        if (Math.hypot(move.clientX - pending.startClientX, move.clientY - pending.startClientY) < 4) return;
        activate(move.clientY);
        return;
      }
      move.preventDefault();
      autoScrollCalendar(move.clientY);
      const start = prospectiveStart(pending, move.clientY);
      setDrag((current) => (current && current.id === event.id ? { ...current, start } : current));
    };

    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pending.pointerId) return;
      const wasActive = pending.active && !pending.cancelled;
      const current = dragRef.current;
      pending.cleanup();
      pendingRef.current = null;
      if (!wasActive || !current || current.id !== event.id) return;
      finishDrag({ ...current, start: prospectiveStart(pending, up.clientY) });
    };

    const onCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId !== pending.pointerId) return;
      const wasActive = pending.active && !pending.cancelled;
      pending.cleanup();
      pendingRef.current = null;
      if (wasActive) cancelDrag();
    };

    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape" || !pending.active) return;
      pending.cancelled = true;
      pending.cleanup();
      pendingRef.current = null;
      cancelDrag();
    };

    // Scroll stays put while a touch drag is active. The long press means
    // no scroll has started yet, so preventing touchmove is enough.
    const onTouchMove = (touch: TouchEvent) => {
      if (pending.active) touch.preventDefault();
    };

    pending.cleanup = () => {
      window.clearTimeout(pending.longPress);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchmove", onTouchMove);
      document.body.style.userSelect = "";
      document.body.style.touchAction = "";
      try {
        if (element.hasPointerCapture(pending.pointerId)) {
          element.releasePointerCapture(pending.pointerId);
        }
      } catch {
        // Already released by the browser.
      }
    };

    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
  };

  /** Scroll the calendar grid when a drag nears its top or bottom. */
  const autoScrollCalendar = (clientY: number) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    if (clientY < rect.top + 48) scroller.scrollTop -= 12;
    else if (clientY > rect.bottom - 48) scroller.scrollTop += 12;
  };

  const startResizeDrag = (
    event: CalendarEvent,
    edge: "start" | "end",
    pointer: React.PointerEvent<HTMLElement>,
  ) => {
    if (dragRef.current || pendingRef.current || resize) return;
    if (pointer.pointerType === "mouse" && pointer.button !== 0) return;
    pointer.stopPropagation();
    pointer.preventDefault();
    const original = { start: event.start, end: event.end };
    let current = original;
    let cancelled = false;
    const element = pointer.currentTarget;
    try {
      element.setPointerCapture(pointer.pointerId);
    } catch {
      // Window listeners below still carry the drag.
    }
    setResize({ id: event.id, edge, title: event.title, original, current });
    callbacksRef.current.onAnnounce(
      `Resizing ${event.title || "task"}. ${formatClock(original.start)} to ${formatClock(original.end)}.`,
    );

    const startClientY = pointer.clientY;
    const rangeForY = (clientY: number): TimeRange => {
      // Delta from the grab point: the edge zone center sits a few px
      // inside the block, and absolute pointer minutes would bias the
      // resize by that much.
      const edgeMinutes = edge === "start" ? original.start : original.end;
      const minutes = edgeMinutes + ((clientY - startClientY) / ROW_H) * 60;
      return resizeRange(original, edge, minutes);
    };

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointer.pointerId || cancelled) return;
      move.preventDefault();
      autoScrollCalendar(move.clientY);
      const next = rangeForY(move.clientY);
      if (next.start === current.start && next.end === current.end) return;
      current = next;
      setResize({ id: event.id, edge, title: event.title, original, current });
      // Live: the inline time in the task text follows the edge, as in the reference.
      callbacksRef.current.onResize(event.id, current.start, current.end);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchmove", onTouchMove);
      document.body.style.userSelect = "";
      document.body.style.touchAction = "";
      try {
        if (element.hasPointerCapture(pointer.pointerId)) {
          element.releasePointerCapture(pointer.pointerId);
        }
      } catch {
        // Already released by the browser.
      }
    };

    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointer.pointerId) return;
      cleanup();
      setResize(null);
      if (cancelled) return;
      callbacksRef.current.onResize(event.id, current.start, current.end);
      callbacksRef.current.onAnnounce(
        `${event.title || "Task"} ${formatClock(current.start)} to ${formatClock(current.end)}.`,
      );
    };

    const onCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId !== pointer.pointerId) return;
      cleanup();
      setResize(null);
      callbacksRef.current.onResize(event.id, original.start, original.end);
      callbacksRef.current.onAnnounce("Resize cancelled.");
    };

    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      cancelled = true;
      cleanup();
      setResize(null);
      callbacksRef.current.onResize(event.id, original.start, original.end);
      callbacksRef.current.onAnnounce("Resize cancelled.");
    };

    const onTouchMove = (touch: TouchEvent) => touch.preventDefault();

    document.body.style.userSelect = "none";
    if (pointer.pointerType === "touch") document.body.style.touchAction = "none";
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
  };

  const keyboardDragKey = (
    event: CalendarEvent,
    column: number,
    columns: number,
    e: React.KeyboardEvent<HTMLElement>,
  ) => {
    const current = dragRef.current;
    if (current?.mode === "keyboard" && current.id === event.id) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const start = clampRescheduleStart(
          current.start + (e.key === "ArrowDown" ? 15 : -15),
          current.duration,
        );
        setDrag({ ...current, start });
        callbacksRef.current.onAnnounce(
          `${formatClock(start)} to ${formatClock(start + current.duration)}.`,
        );
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        finishDrag(current);
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelDrag();
      }
      return;
    }
    if (current) return;
    if (e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      // Shift plus arrows resizes the end in 5 minute steps.
      e.preventDefault();
      const next = resizeRange(
        { start: event.start, end: event.end },
        "end",
        event.end + (e.key === "ArrowDown" ? 5 : -5),
      );
      callbacksRef.current.onResize(event.id, next.start, next.end);
      callbacksRef.current.onAnnounce(
        `${event.title || "Task"} ${formatClock(next.start)} to ${formatClock(next.end)}.`,
      );
      return;
    }
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      setDrag({
        id: event.id,
        mode: "keyboard",
        title: event.title,
        originalStart: event.start,
        duration: event.end - event.start,
        start: event.start,
        column,
        columns,
      });
      callbacksRef.current.onAnnounce(
        `Picked up ${event.title || "task"}. Arrow keys move by 15 minutes, Space drops, Escape cancels.`,
      );
    }
  };

  // Height is proportional to duration at ROW_H px per hour, with a
  // 18px floor (22.5 minutes at this scale) so a short block still
  // fits one 14px label line plus borders and padding. The old 40px
  // floor made every event under 50 minutes the same near-hour
  // height, so a 13 minute and a 30 minute block rendered identically
  // and back-to-back short events overlapped by 29.6px. With the 18px
  // floor they read 18px and 24px, overlap down to the 7.6px floor
  // excess, which is inherent when a label line is taller than the
  // time slot.
  const MIN_BLOCK_H = 18;
  const blockHeight = (start: number, end: number) =>
    Math.max(((end - start) / 60) * ROW_H, MIN_BLOCK_H);
  const blockPaddingTop = (start: number, end: number) => {
    const duration = end - start;
    if (duration > 60) return 14;
    if (duration > 30) return 9;
    // Center the single label line in the short block.
    return Math.max(0, (blockHeight(start, end) - 16) / 2);
  };
  const blockGeometry = (start: number, end: number, column: number, columns: number) => ({
    top: ((start - FIRST_HOUR * 60) / 60) * ROW_H + ROW_H / 2,
    height: blockHeight(start, end),
    left: `calc(68px + (100% - 84px) * ${column / columns})`,
    width: `calc((100% - 84px) / ${columns} - ${columns > 1 ? 4 : 0}px)`,
    paddingTop: blockPaddingTop(start, end),
  });

  return (
    <section
      ref={sectionRef}
      aria-label={`Calendar for ${heading}`}
      className={`flex min-h-0 min-w-0 flex-1 flex-col transition-shadow ${
        dropActive ? "shadow-[inset_0_0_0_2px_var(--donate)]" : ""
      }`}
    >
      <div
        ref={scrollRef}
        data-calendar-scroll
        tabIndex={0}
        role="region"
        aria-label={`Day calendar for ${heading}. Scroll to see all 24 hours. Events are buttons: Space picks up, arrows move, Shift plus arrows resize, Space drops.`}
        className="mt-6 min-h-0 flex-1 overflow-y-auto px-6 pb-6"
      >
      <div ref={gridRef} data-calendar-grid className="relative" style={{ height: gridH }}>
        {hours.map((hour) => (
          <div
            key={hour}
            className="absolute left-0 right-0 flex items-center gap-4"
            style={{ top: (hour - FIRST_HOUR) * ROW_H, height: ROW_H }}
          >
            <span className="w-11 shrink-0 text-right text-[11px] leading-[14px] text-ink-fainter">
              {formatClock(hour * 60).replace(":00", "")}
            </span>
            <span className="h-px flex-1 bg-grid-line" />
          </div>
        ))}

        {placed.map(({ event, column, columns }) => {
          const tall = event.end - event.start > 60;
          const short = event.end - event.start <= 30;
          const dragging = drag?.id === event.id;
          const geometry = blockGeometry(event.start, event.end, column, columns);
          // Edge zones scale down on short blocks so a center strip
          // remains for whole-event move drags: a third of the height
          // each, capped at the usual 16px, never under 6px.
          const edgeH = Math.min(16, Math.max(6, geometry.height / 3));
          return (
            <article
              key={event.id}
              data-calendar-event={event.id}
              role="button"
              tabIndex={0}
              aria-pressed={dragging && drag.mode === "keyboard"}
              aria-label={`${event.title || "Task"}, ${formatClock(event.start)} to ${formatClock(event.end)}. Space picks up, arrow keys move by 15 minutes, Shift plus arrow keys resize the end by 5 minutes, Space drops, Escape cancels.`}
              onPointerDown={(e) => startPointerDrag(event, column, columns, e)}
              onKeyDown={(e) => keyboardDragKey(event, column, columns, e)}
              onBlur={() => {
                if (dragRef.current?.mode === "keyboard" && dragRef.current.id === event.id) {
                  cancelDrag();
                }
              }}
              onContextMenu={(e) => {
                // Long press picks the block up, it does not open a menu.
                if (pendingRef.current?.event.id === event.id) e.preventDefault();
              }}
              className={`group/event absolute select-none overflow-hidden border border-event-line bg-event-fill ${
                short ? "rounded-[4px] px-2" : "rounded-[4px] px-4"
              } ${
                dragging ? "cursor-grabbing opacity-40" : "cursor-grab"
              } ${resize?.id === event.id ? "ring-1 ring-[var(--donate)]" : ""}`}
              style={geometry}
            >
              <span
                aria-hidden="true"
                data-resize-edge="start"
                onPointerDown={(e) => startResizeDrag(event, "start", e)}
                style={{ height: edgeH }}
                className="absolute inset-x-0 top-0 z-10 cursor-ns-resize touch-none rounded-t-[4px] transition-colors hover:bg-[var(--donate)]/20"
              />
              <span
                aria-hidden="true"
                data-resize-edge="end"
                onPointerDown={(e) => startResizeDrag(event, "end", e)}
                style={{ height: edgeH }}
                className="absolute inset-x-0 bottom-0 z-10 cursor-ns-resize touch-none rounded-b-[4px] transition-colors hover:bg-[var(--donate)]/20"
              />
              {tall ? (
                <>
                  <p className="truncate text-[13px] leading-4 text-time-accent">{event.title}</p>
                  <p className="mt-1 text-[11px] leading-[14px] text-ink-muted">
                    {formatClock(event.start)} – {formatClock(event.end)}
                  </p>
                </>
              ) : (
                <p className={`truncate text-time-accent ${short ? "text-[11px] leading-[14px]" : "text-[12px] leading-4"}`}>
                  {event.title} · {formatClock(event.start)} – {formatClock(event.end)}
                </p>
              )}
            </article>
          );
        })}

        {drag ? (
          <article
            aria-hidden="true"
            data-reschedule-preview
            className="pointer-events-none absolute z-20 overflow-hidden rounded-[4px] border-2 border-dashed border-[var(--donate)] bg-event-fill px-4 opacity-80"
            style={blockGeometry(drag.start, drag.start + drag.duration, drag.column, drag.columns)}
          >
            <p className="truncate text-[12px] leading-4 text-time-accent">
              {drag.title || "Task"} · {formatClock(drag.start)} – {formatClock(drag.start + drag.duration)}
            </p>
          </article>
        ) : null}

        {dropPreview ? (
          <article
            aria-hidden="true"
            className="absolute z-20 overflow-hidden rounded-[4px] border-2 border-dashed border-[var(--donate)] bg-event-fill px-4 opacity-80"
            style={{
              top: ((dropPreview.start - FIRST_HOUR * 60) / 60) * ROW_H + ROW_H / 2,
              height: blockHeight(dropPreview.start, dropPreview.end),
              left: "68px",
              width: "calc(100% - 84px)",
              paddingTop: blockPaddingTop(dropPreview.start, dropPreview.end),
            }}
          >
            <p className="truncate text-[12px] leading-4 text-time-accent">
              {dropPreview.title || "Task"} · {formatClock(dropPreview.start)} – {formatClock(dropPreview.end)}
            </p>
          </article>
        ) : null}

        {showNow ? (
          <div
            aria-hidden="true"
            className="absolute left-0 right-0 z-10 flex items-center"
            style={{ top: ((nowMinutes - FIRST_HOUR * 60) / 60) * ROW_H + ROW_H / 2 }}
          >
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--accent-strong)]" />
            <span className="h-px flex-1 bg-[var(--accent-strong)]" />
          </div>
        ) : null}
      </div>
      </div>
    </section>
  );
}

interface Placed {
  event: CalendarEvent;
  column: number;
  columns: number;
}

/** Simple overlap packing: events that overlap in time split the width. */
function placeEvents(events: CalendarEvent[]): Placed[] {
  const placed: Placed[] = [];
  let cluster: CalendarEvent[] = [];
  let clusterEnd = -1;

  const flush = () => {
    if (cluster.length === 0) return;
    const columns: CalendarEvent[][] = [];
    for (const event of cluster) {
      const free = columns.findIndex(
        (col) => col[col.length - 1].end <= event.start,
      );
      if (free === -1) columns.push([event]);
      else columns[free].push(event);
    }
    columns.forEach((col, column) => {
      for (const event of col) {
        placed.push({ event, column, columns: columns.length });
      }
    });
    cluster = [];
    clusterEnd = -1;
  };

  for (const event of events) {
    if (cluster.length > 0 && event.start >= clusterEnd) flush();
    cluster.push(event);
    clusterEnd = Math.max(clusterEnd, event.end);
  }
  flush();
  return placed;
}
