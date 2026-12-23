import { describe, expect, it } from "vitest";

import {
  calendarDropPatch,
  clampIndent,
  eventsFromBlocks,
  minutesFromGridOffset,
  numberedMarkers,
  parseTimeRange,
  reorderBlocks,
  shortcutKind,
  snapDropStart,
  type NoteBlock,
} from "@/lib/notes";

describe("parseTimeRange", () => {
  it("parses the frame's ranges", () => {
    expect(parseTimeRange("8am - 10am")).toEqual({ start: 480, end: 600 });
    expect(parseTimeRange("5pm - 7:25pm")).toEqual({ start: 1020, end: 1165 });
    expect(parseTimeRange("9:00 – 11:00 AM")).toEqual({ start: 540, end: 660 });
  });

  it("inherits a missing meridiem and rolls over noon", () => {
    expect(parseTimeRange("11 - 1pm")).toEqual({ start: 660, end: 780 });
    expect(parseTimeRange("11am - 12")).toEqual({ start: 660, end: 720 });
  });

  it("parses 24 hour ranges", () => {
    expect(parseTimeRange("14:00-15:30")).toEqual({ start: 840, end: 930 });
  });

  it("parses single-letter meridiems", () => {
    expect(parseTimeRange("9a - 2")).toEqual({ start: 540, end: 840 });
    expect(parseTimeRange("5p - 7:25p")).toEqual({ start: 1020, end: 1165 });
    expect(parseTimeRange("9a-2p")).toEqual({ start: 540, end: 840 });
  });

  it("rejects non-ranges", () => {
    expect(parseTimeRange("wash laundry")).toBeNull();
    expect(parseTimeRange("10am")).toBeNull();
    expect(parseTimeRange("25pm - 26pm")).toBeNull();
    // A trailing word is not a meridiem: the a in apples and the p in
    // pizzas do not count, so neither range parses at all.
    expect(parseTimeRange("12 apples - 1")).toBeNull();
    expect(parseTimeRange("5 pizzas - 7")).toBeNull();
  });
});

describe("eventsFromBlocks", () => {
  const blocks: NoteBlock[] = [
    { id: "1", kind: "task", text: "wash laundry at", time: "8am - 10am", done: false },
    { id: "2", kind: "task", text: "heres a task", done: false },
    { id: "3", kind: "bullet", text: "heres a bullet?" },
    { id: "4", kind: "task", text: "deep work 9am - 11am", done: false },
  ];

  it("derives events from timed tasks only, sorted by start", () => {
    expect(eventsFromBlocks(blocks)).toEqual([
      { id: "1", title: "wash laundry at", start: 480, end: 600 },
      { id: "4", title: "deep work", start: 540, end: 660 },
    ]);
  });
});

describe("reorderBlocks", () => {
  const blocks: NoteBlock[] = [
    { id: "1", kind: "task", text: "a", done: false },
    { id: "2", kind: "bullet", text: "b" },
    { id: "3", kind: "task", text: "c", done: false },
  ];
  it("moves a block down and up", () => {
    expect(reorderBlocks(blocks, 0, 3).map((b) => b.id)).toEqual(["2", "3", "1"]);
    expect(reorderBlocks(blocks, 2, 0).map((b) => b.id)).toEqual(["3", "1", "2"]);
  });
  it("treats its own slot as a no-op", () => {
    expect(reorderBlocks(blocks, 1, 1)).toBe(blocks);
    expect(reorderBlocks(blocks, 1, 2)).toBe(blocks);
  });
});

describe("shortcuts and indent", () => {
  it("detects checkbox and bullet shortcuts only when exact", () => {
    expect(shortcutKind("[]")).toBe("task");
    expect(shortcutKind("-")).toBe("bullet");
    expect(shortcutKind("[] done")).toBeNull();
    expect(shortcutKind("a -")).toBeNull();
  });
  it("clamps indent to 0 through 3", () => {
    expect(clampIndent(undefined)).toBe(0);
    expect(clampIndent(-1)).toBe(0);
    expect(clampIndent(2)).toBe(2);
    expect(clampIndent(9)).toBe(3);
  });
  it("counts numbered markers within indent runs", () => {
    const blocks: NoteBlock[] = [
      { id: "1", kind: "numbered", text: "a" },
      { id: "2", kind: "numbered", text: "b", indent: 1 },
      { id: "3", kind: "numbered", text: "c", indent: 1 },
      { id: "4", kind: "numbered", text: "d" },
    ];
    const markers = numberedMarkers(blocks);
    expect([markers.get("1"), markers.get("2"), markers.get("3"), markers.get("4")]).toEqual([1, 1, 2, 2]);
  });
});

describe("calendar drop", () => {
  it("snaps to 15 minutes inside the grid", () => {
    expect(snapDropStart(547, 60)).toBe(540);
    expect(snapDropStart(553, 60)).toBe(555);
    expect(snapDropStart(100, 60)).toBe(360);
    expect(snapDropStart(1430, 60)).toBe(1380);
  });
  it("maps grid offsets to minutes", () => {
    expect(minutesFromGridOffset(18)).toBe(360);
    expect(minutesFromGridOffset(18 + 36 * 3)).toBe(540);
  });
  it("defaults to one hour and formats the time field", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work", done: false };
    expect(calendarDropPatch(block, 540)).toEqual({ time: "9am - 10am" });
  });
  it("preserves an existing duration including minutes", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work", time: "8:55pm - 10pm", done: false };
    expect(calendarDropPatch(block, 728)).toEqual({ time: "12:15pm - 1:20pm" });
  });
  it("strips a title range when setting the field", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "deep work 9am - 11am", done: false };
    expect(calendarDropPatch(block, 780)).toEqual({ time: "1pm - 3pm", text: "deep work" });
  });
});
