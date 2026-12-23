import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Command } from "@phosphor-icons/react";

import DayCalendar from "@/components/notes/DayCalendar";
import {
  addDays,
  dayOfWeek,
  parseKey,
  type DateKey,
} from "@/lib/dates";
import { localDayKey } from "@/data/load";
import {
  emptyBlock,
  eventsFromBlocks,
  loadBlocks,
  saveBlocks,
  type BlockKind,
  type NoteBlock,
} from "@/lib/notes";
import { newId } from "@/lib/tasks";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** ISO week number for the breadcrumb, matching the frame's "Week 52". */
function isoWeek(key: DateKey): number {
  const { y, m, d } = parseKey(key);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export default function NotesView() {
  const todayKey = localDayKey(new Date());
  const [day, setDay] = useState<DateKey>(todayKey);
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => blocksForDay(todayKey));
  const focusIdRef = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const isToday = day === todayKey;
  const events = useMemo(() => eventsFromBlocks(blocks), [blocks]);

  const goToDay = (next: DateKey) => {
    setDay(next);
    setBlocks(blocksForDay(next));
  };

  const update = (next: NoteBlock[]) => {
    setBlocks(next);
    saveBlocks(day, next);
  };

  // Focus the block an Enter or Backspace just created or landed on.
  useEffect(() => {
    const id = focusIdRef.current;
    if (!id) return;
    focusIdRef.current = null;
    const el = listRef.current?.querySelector<HTMLTextAreaElement>(
      `[data-block-id="${id}"] textarea`,
    );
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [blocks]);

  const patch = (id: string, change: Partial<NoteBlock>) =>
    update(blocks.map((b) => (b.id === id ? { ...b, ...change } : b)));

  const insertAfter = (id: string, kind: BlockKind) => {
    const block = emptyBlock(kind);
    const index = blocks.findIndex((b) => b.id === id);
    focusIdRef.current = block.id;
    update([...blocks.slice(0, index + 1), block, ...blocks.slice(index + 1)]);
  };

  const removeBlock = (id: string) => {
    const index = blocks.findIndex((b) => b.id === id);
    const next = blocks.filter((b) => b.id !== id);
    const focus = next[Math.max(0, index - 1)];
    if (focus) focusIdRef.current = focus.id;
    update(next.length > 0 ? next : [emptyBlock("task")]);
  };

  const { m, d } = parseKey(day);

  // Numbered markers count within each consecutive run, like the frame.
  const markers = useMemo(() => {
    const map = new Map<string, number>();
    let run = 0;
    for (const block of blocks) {
      if (block.kind === "numbered") {
        run += 1;
        map.set(block.id, run);
      } else {
        run = 0;
      }
    }
    return map;
  }, [blocks]);

  return (
    <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-6 px-5 pb-8 pt-10 md:px-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section
        aria-label="Notes"
        className="flex min-h-[calc(100vh-72px-72px)] flex-col rounded-xl border border-border bg-card p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="flex min-w-0 flex-wrap items-center gap-2.5 text-[16px] leading-[21px] text-ink-strong">
            <span>{MONTH_NAMES[m - 1]}</span>
            <span className="text-ink-fainter">/</span>
            <span>Week {isoWeek(day)}</span>
            <span className="text-ink-fainter">/</span>
            <span>
              {DAY_NAMES[dayOfWeek(day)]}, {d}
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-5 text-ink-faint">
            {!isToday ? (
              <button
                type="button"
                onClick={() => goToDay(todayKey)}
                className="cursor-pointer text-[14px] leading-[18px] text-ink-body transition-colors hover:text-ink-strong"
              >
                Today
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => goToDay(addDays(day, -1))}
              className="cursor-pointer transition-colors hover:text-ink-strong"
            >
              <ArrowLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => goToDay(addDays(day, 1))}
              className="cursor-pointer transition-colors hover:text-ink-strong"
            >
              <ArrowRight size={16} />
            </button>
            <span aria-hidden="true" className="flex items-center">
              <Command size={16} />
            </span>
          </div>
        </div>
        <div className="mt-[18px] border-t border-border" />

        <div ref={listRef} className="mt-6 flex flex-col gap-2">
          {blocks.map((block) => (
            <BlockRow
              key={block.id}
              block={block}
              marker={markers.get(block.id)}
              onPatch={(change) => patch(block.id, change)}
              onEnter={() => insertAfter(block.id, block.kind)}
              onRemove={() => removeBlock(block.id)}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            const block = { ...emptyBlock("task"), id: newId() };
            focusIdRef.current = block.id;
            update([...blocks, block]);
          }}
          className="mt-7 cursor-pointer self-start text-[14px] leading-[18px] text-ink-fainter transition-colors hover:text-ink-muted"
        >
          + Add a task
        </button>
      </section>

      <DayCalendar day={day} isToday={isToday} events={events} />
    </div>
  );
}

function blocksForDay(day: DateKey): NoteBlock[] {
  // Every fresh day starts empty, today included: one empty task block,
  // no sample content.
  const stored = loadBlocks(day);
  if (stored && stored.length > 0) return stored;
  return [emptyBlock("task")];
}

interface RowProps {
  block: NoteBlock;
  marker?: number;
  onPatch: (change: Partial<NoteBlock>) => void;
  onEnter: () => void;
  onRemove: () => void;
}

function BlockRow({ block, marker, onPatch, onEnter, onRemove }: RowProps) {
  const isUrl = /^https?:\/\/\S+$/.test(block.text.trim());
  const indent = block.kind === "bullet" ? "pl-7" : "";

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onEnter();
    } else if (e.key === "Backspace" && block.text === "") {
      e.preventDefault();
      onRemove();
    } else if (e.key === "Tab") {
      // Tab cycles the block kind: task to bullet to numbered, Shift+Tab back.
      e.preventDefault();
      const order: BlockKind[] = ["task", "bullet", "numbered"];
      const index = order.indexOf(block.kind);
      const next = order[(index + (e.shiftKey ? order.length - 1 : 1)) % order.length];
      onPatch({ kind: next, ...(next === "task" ? { done: block.done ?? false } : {}) });
    }
  };

  return (
    <div data-block-id={block.id} className={`group flex items-start gap-[11px] ${indent}`}>
      {block.kind === "task" ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={!!block.done}
          aria-label={block.text || "Task"}
          onClick={() => onPatch({ done: !block.done })}
          className={`mt-[2px] flex h-[17px] w-[17px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
            block.done
              ? "border-[#1F53FF] bg-[#1F53FF] text-white"
              : "border-ink-fainter text-transparent hover:border-ink-faint"
          }`}
        >
          <Check size={12} weight="bold" />
        </button>
      ) : block.kind === "bullet" ? (
        <span aria-hidden="true" className="mt-[1px] w-[17px] shrink-0 text-center text-[16px] leading-[21px] text-ink-faint">
          •
        </span>
      ) : (
        <span aria-hidden="true" className="mt-[1px] w-[17px] shrink-0 text-[16px] leading-[21px] text-ink-faint">
          {marker ?? 1}.
        </span>
      )}

      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5">
        <textarea
          value={block.text}
          rows={1}
          placeholder={block.kind === "task" ? "Write a task" : "Write something"}
          aria-label={block.kind === "task" ? "Task title" : "Note text"}
          onChange={(e) => onPatch({ text: e.target.value })}
          onKeyDown={onKeyDown}
          className={`max-w-full resize-none bg-transparent text-[16px] leading-[21px] outline-none placeholder:text-ink-fainter [field-sizing:content] ${
            block.done ? "text-ink-faint line-through" : "text-ink-body"
          } ${isUrl ? "underline decoration-ink-faint underline-offset-2" : ""}`}
        />
        {block.kind === "task" ? (
          <input
            value={block.time ?? ""}
            placeholder="time"
            aria-label="Task time range"
            size={Math.max((block.time ?? "").length, 4)}
            onChange={(e) => onPatch({ time: e.target.value || undefined })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onEnter();
              }
            }}
            className={`shrink-0 bg-transparent text-[16px] leading-[21px] text-time-accent outline-none placeholder:text-ink-fainter ${
              block.time ? "" : "opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-60"
            }`}
          />
        ) : null}
        {isUrl ? (
          <a
            href={block.text.trim()}
            target="_blank"
            rel="noreferrer"
            aria-label="Open link"
            className="shrink-0 text-[13px] leading-[18px] text-ink-faint opacity-0 transition-opacity hover:text-ink-strong group-hover:opacity-100"
          >
            Open
          </a>
        ) : null}
      </div>
    </div>
  );
}
