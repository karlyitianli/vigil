import { describe, expect, it } from "vitest";

import {
  calendarDropPatch,
  clampIndent,
  clampRescheduleStart,
  clampSplitPercent,
  eventsFromBlocks,
  findInlineTime,
  migrateLegacyBlock,
  minutesFromGridOffset,
  numberedMarkers,
  parsePastedBlocks,
  parseTimeRange,
  rangePatch,
  reorderBlocks,
  resizeRange,
  reschedulePatch,
  serializeBlocks,
  shortcutKind,
  splitNoteBlock,
  snapDropStart,
  snapRescheduleStart,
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
    expect(parseTimeRange("11p - 1130p")).toEqual({ start: 1380, end: 1410 });
    expect(parseTimeRange("11a - 1130a")).toEqual({ start: 660, end: 690 });
    expect(parseTimeRange("9a - 2p")).toEqual({ start: 540, end: 840 });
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

describe("findInlineTime", () => {
  it("finds ranges at the start, middle, and end of the text", () => {
    expect(findInlineTime("8am - 10am deep work")).toMatchObject({
      range: { start: 480, end: 600 }, title: "deep work",
    });
    expect(findInlineTime("what if 11pm - 12am you have a long task")).toMatchObject({
      range: { start: 1380, end: 1440 }, title: "what if you have a long task",
    });
    expect(findInlineTime("learn about tiblo 10am - 11am")).toMatchObject({
      range: { start: 600, end: 660 }, title: "learn about tiblo",
    });
  });
  it("strips at and from prefixes from the title", () => {
    expect(findInlineTime("wash laundry at 8am - 10am")?.title).toBe("wash laundry");
    expect(findInlineTime("gym from 5pm to 6:15pm today")).toMatchObject({
      range: { start: 1020, end: 1095 }, title: "gym today",
    });
  });
  it("parses to-form, en dash, spaced meridiems, and 24 hour inline", () => {
    expect(findInlineTime("focus 8 to 10am")?.range).toEqual({ start: 480, end: 600 });
    expect(findInlineTime("focus 8–10am")?.range).toEqual({ start: 480, end: 600 });
    expect(findInlineTime("focus 8 am - 10 am")?.range).toEqual({ start: 480, end: 600 });
    expect(findInlineTime("deploy 14:00-15:30 window")?.range).toEqual({ start: 840, end: 930 });
    expect(findInlineTime("call 9a - 2 please")?.range).toEqual({ start: 540, end: 840 });
  });
  it("a lone am/pm start schedules one hour, earliest expression wins", () => {
    expect(findInlineTime("call mom 3pm")).toMatchObject({
      range: { start: 900, end: 960 }, title: "call mom",
    });
    expect(findInlineTime("3pm call then 5pm - 6pm gym")?.range).toEqual({ start: 900, end: 960 });
    expect(findInlineTime("gym 5pm - 6pm then 3pm call")?.range).toEqual({ start: 1020, end: 1080 });
  });
  it("parses compact times without a colon", () => {
    expect(findInlineTime("working on vigil 11pm - 1130pm")).toMatchObject({
      range: { start: 1380, end: 1410 }, title: "working on vigil",
    });
    expect(findInlineTime("working on vigil 11pm - 11:30pm")?.range).toEqual({ start: 1380, end: 1410 });
    expect(findInlineTime("gym 930am - 1030am")?.range).toEqual({ start: 570, end: 630 });
    expect(findInlineTime("lunch 1230pm - 115pm")?.range).toEqual({ start: 750, end: 795 });
    expect(findInlineTime("focus 1130 pm - 1159 pm")?.range).toEqual({ start: 1410, end: 1439 });
    expect(findInlineTime("call mom 1130pm")).toMatchObject({
      range: { start: 1410, end: 1440 }, title: "call mom",
    });
    expect(parseTimeRange("11pm - 1130pm")).toEqual({ start: 1380, end: 1410 });
  });
  it("parses single-letter meridiems inline, compact included", () => {
    expect(findInlineTime("finish 11p - 1130p working on vigil")).toMatchObject({
      range: { start: 1380, end: 1410 }, title: "finish working on vigil",
    });
    expect(findInlineTime("standup 11a - 1130a daily")?.range).toEqual({ start: 660, end: 690 });
    expect(findInlineTime("call 9a - 2p please")?.range).toEqual({ start: 540, end: 840 });
    expect(findInlineTime("gym 930p tonight")).toMatchObject({
      range: { start: 1290, end: 1350 }, title: "gym tonight",
    });
    expect(findInlineTime("call mom 3p")).toMatchObject({
      range: { start: 900, end: 960 }, title: "call mom",
    });
    expect(findInlineTime("call mom 3a")).toMatchObject({
      range: { start: 180, end: 240 }, title: "call mom",
    });
  });
  it("rejects invalid compact times and bare compact numbers", () => {
    expect(findInlineTime("working on vigil 11pm - 1160pm")).toBeNull();
    expect(findInlineTime("call mom 1160pm")).toBeNull();
    expect(findInlineTime("call mom 1130")).toBeNull();
    expect(findInlineTime("room 1130 - 1230")).toBeNull();
    expect(findInlineTime("score 1299pm final")).toBeNull();
  });
  it("rejects quantities, dates, versions, and bare numbers", () => {
    expect(findInlineTime("buy 2 - 3 apples")).toBeNull();
    expect(findInlineTime("12 apples - 1")).toBeNull();
    expect(findInlineTime("5 pizzas - 7")).toBeNull();
    expect(findInlineTime("ship 2026-12-22 release")).toBeNull();
    expect(findInlineTime("upgrade 2.5 - 3.5 soon")).toBeNull();
    expect(findInlineTime("call mom 3")).toBeNull();
    expect(findInlineTime("buy 3 apples")).toBeNull();
    expect(findInlineTime("order 5 pizzas")).toBeNull();
    expect(findInlineTime("meet 3pizzas - 5pizzas")).toBeNull();
    expect(findInlineTime("score 8:00-10 final")).toBeNull();
  });
});

describe("eventsFromBlocks", () => {
  const blocks: NoteBlock[] = [
    { id: "1", kind: "task", text: "wash laundry 8am - 10am", done: false },
    { id: "2", kind: "task", text: "heres a task", done: false },
    { id: "3", kind: "bullet", text: "heres a bullet?" },
    { id: "4", kind: "task", text: "deep work 9am - 11am", done: false },
  ];

  it("derives events from inline task times only, sorted by start", () => {
    expect(eventsFromBlocks(blocks)).toEqual([
      { id: "1", title: "wash laundry", start: 480, end: 600 },
      { id: "4", title: "deep work", start: 540, end: 660 },
    ]);
  });
});

describe("legacy time field migration", () => {
  it("appends a stored range when the text has no inline time", () => {
    const migrated = migrateLegacyBlock({
      id: "1", kind: "task", text: "wash laundry", time: "8am - 10am", done: false,
    });
    expect(migrated).toEqual({
      id: "1", kind: "task", text: "wash laundry 8am - 10am", done: false, indent: 0,
    });
    expect(eventsFromBlocks([migrated])).toEqual([
      { id: "1", title: "wash laundry", start: 480, end: 600 },
    ]);
  });
  it("inline time wins and the stored field is dropped", () => {
    expect(migrateLegacyBlock({
      id: "2", kind: "task", text: "gym 5pm - 6pm", time: "7am - 8am", done: false,
    })).toEqual({ id: "2", kind: "task", text: "gym 5pm - 6pm", done: false, indent: 0 });
  });
  it("drops unparseable stored values and non-task times", () => {
    expect(migrateLegacyBlock({
      id: "3", kind: "task", text: "work", time: "whenever", done: false,
    }).text).toBe("work");
    expect(migrateLegacyBlock({
      id: "4", kind: "bullet", text: "note", time: "8am - 10am",
    }).text).toBe("note");
  });
  it("formats migrated minutes only when nonzero", () => {
    expect(migrateLegacyBlock({
      id: "5", kind: "task", text: "work", time: "8:55pm - 10pm", done: false,
    }).text).toBe("work 8:55pm - 10pm");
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
  it("detects checkbox, bullet, and numbered shortcuts only when exact", () => {
    expect(shortcutKind("[]")).toBe("task");
    expect(shortcutKind("-")).toBe("bullet");
    expect(shortcutKind("1.")).toBe("numbered");
    expect(shortcutKind("[] done")).toBeNull();
    expect(shortcutKind("a -")).toBeNull();
    expect(shortcutKind("12.")).toBeNull();
    expect(shortcutKind("a 1.")).toBeNull();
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
    expect(snapDropStart(100, 60)).toBe(105);
    expect(snapDropStart(-100, 60)).toBe(0);
    expect(snapDropStart(1430, 60)).toBe(1380);
  });
  it("maps grid offsets to minutes", () => {
    expect(minutesFromGridOffset(18)).toBe(0);
    expect(minutesFromGridOffset(18 + 36 * 3)).toBe(180);
    expect(minutesFromGridOffset(18 + 36 * 6)).toBe(360);
  });
  it("defaults to one hour and appends the inline range", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work", done: false };
    expect(calendarDropPatch(block, 540)).toEqual({ text: "work 9am - 10am" });
  });
  it("preserves an existing duration including minutes", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work 8:55pm - 10pm", done: false };
    expect(calendarDropPatch(block, 728)).toEqual({ text: "work 12:15pm - 1:20pm" });
  });
  it("replaces a title range in place", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "deep work 9am - 11am", done: false };
    expect(calendarDropPatch(block, 780)).toEqual({ text: "deep work 1pm - 3pm" });
  });
  it("replaces a middle inline range and keeps the tail", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "what if 11pm - 12am long task", done: false };
    expect(calendarDropPatch(block, 780)).toEqual({ text: "what if 1pm - 2pm long task" });
  });
});

describe("calendar reschedule", () => {
  it("snaps pointer starts to 15 minutes inside the day", () => {
    expect(snapRescheduleStart(547, 60)).toBe(540);
    expect(snapRescheduleStart(553, 60)).toBe(555);
    expect(snapRescheduleStart(100, 60)).toBe(105);
    expect(snapRescheduleStart(-100, 60)).toBe(0);
  });
  it("clamps the end to midnight", () => {
    expect(snapRescheduleStart(1430, 60)).toBe(1380);
    expect(snapRescheduleStart(1440, 15)).toBe(1425);
    expect(snapDropStart(1430, 60)).toBe(1380);
  });
  it("clamps without rounding so keyboard moves keep the offset", () => {
    expect(clampRescheduleStart(550, 65)).toBe(550);
    expect(clampRescheduleStart(300, 60)).toBe(300);
    expect(clampRescheduleStart(-30, 60)).toBe(0);
    expect(clampRescheduleStart(1400, 60)).toBe(1380);
  });
  it("pins a duration longer than the day to midnight", () => {
    expect(clampRescheduleStart(600, 1500)).toBe(0);
    expect(snapRescheduleStart(600, 1440)).toBe(0);
  });
  it("preserves duration and offset in the inline text format", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work 8:55pm - 10pm", done: false };
    expect(reschedulePatch(block, 550)).toEqual({ text: "work 9:10am - 10:15am" });
  });
  it("clamps reschedule patches at both day edges", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work 9am - 10am", done: false };
    expect(reschedulePatch(block, -60)).toEqual({ text: "work 12am - 1am" });
    expect(reschedulePatch(block, 1400)).toEqual({ text: "work 11pm - 12am" });
  });
  it("replaces a title range when rescheduling", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "deep work 9am - 11am", done: false };
    expect(reschedulePatch(block, 780)).toEqual({ text: "deep work 1pm - 3pm" });
  });
});

describe("calendar resize", () => {
  it("snaps the dragged edge to 5 minutes", () => {
    expect(resizeRange({ start: 540, end: 600 }, "end", 637)).toEqual({ start: 540, end: 635 });
    expect(resizeRange({ start: 540, end: 600 }, "start", 512)).toEqual({ start: 510, end: 600 });
  });
  it("keeps the other edge exact and enforces 15 minutes", () => {
    expect(resizeRange({ start: 535, end: 600 }, "end", 540)).toEqual({ start: 535, end: 550 });
    expect(resizeRange({ start: 540, end: 602 }, "start", 600)).toEqual({ start: 587, end: 602 });
  });
  it("clamps to the day", () => {
    expect(resizeRange({ start: 60, end: 120 }, "start", -30)).toEqual({ start: 0, end: 120 });
    expect(resizeRange({ start: 1380, end: 1410 }, "end", 1500)).toEqual({ start: 1380, end: 1440 });
  });
  it("writes the resized range into the inline span", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work 9am - 10am", done: false };
    expect(rangePatch(block, 540, 635)).toEqual({ text: "work 9am - 10:35am" });
  });
  it("appends the resized range when no inline span exists", () => {
    const block: NoteBlock = { id: "1", kind: "task", text: "work", done: false };
    expect(rangePatch(block, 1380, 1410)).toEqual({ text: "work 11pm - 11:30pm" });
  });
});

describe("split clamp", () => {
  it("keeps the default two thirds at desktop width", () => {
    expect(clampSplitPercent((2 / 3) * 100, 1440)).toBeCloseTo((2 / 3) * 100);
  });
  it("enforces side minimums", () => {
    expect(clampSplitPercent(10, 1440)).toBeCloseTo((320 / 1440) * 100);
    expect(clampSplitPercent(95, 1440)).toBe(80);
    expect(clampSplitPercent(95, 1000)).toBeCloseTo(((1000 - 260) / 1000) * 100);
  });
  it("falls back on nonsense", () => {
    expect(clampSplitPercent(Number.NaN, 1440)).toBeCloseTo((2 / 3) * 100);
  });
});


describe("splitNoteBlock", () => {
  it("splits Karl's bullet at the cursor, same kind and indent", () => {
    const text = "August 2026: $1,208September 2026: $1,113\nOctober 2026: $567";
    const at = text.indexOf("September");
    const [first, second] = splitNoteBlock(
      { id: "hana", kind: "bullet", text, indent: 1 },
      at,
      at,
    );
    expect(first).toMatchObject({ id: "hana", kind: "bullet", text: "August 2026: $1,208", indent: 1 });
    expect(second).toMatchObject({
      kind: "bullet",
      text: "September 2026: $1,113\nOctober 2026: $567",
      indent: 1,
    });
    expect(second.id).not.toBe("hana");
    expect(second.done).toBeUndefined();
  });

  it("removes selected text and preserves original task done state", () => {
    const [first, second] = splitNoteBlock(
      { id: "task", kind: "task", text: "keep remove keep too", done: true, indent: 2 },
      5,
      12,
    );
    expect(first).toMatchObject({ text: "keep ", done: true, indent: 2 });
    expect(second).toMatchObject({ kind: "task", text: "keep too", done: false, indent: 2 });
  });

  it("handles start, end, empty, multiline, and inline time text", () => {
    const task: NoteBlock = { id: "t", kind: "task", text: "focus 9a - 10a\nnotes", done: false };
    expect(splitNoteBlock(task, 0, 0).map((b) => b.text)).toEqual(["", "focus 9a - 10a\nnotes"]);
    expect(splitNoteBlock(task, task.text.length, task.text.length).map((b) => b.text)).toEqual([
      "focus 9a - 10a\nnotes",
      "",
    ]);
    expect(splitNoteBlock({ id: "e", kind: "bullet", text: "" }, 0, 0).map((b) => b.text)).toEqual(["", ""]);
    const at = task.text.indexOf("\n") + 1;
    expect(splitNoteBlock(task, at, at).map((b) => b.text)).toEqual(["focus 9a - 10a\n", "notes"]);
    expect(eventsFromBlocks([splitNoteBlock(task, 6, 6)[0]])).toEqual([]);
    expect(findInlineTime(splitNoteBlock(task, 6, 6)[1].text)?.range).toEqual({ start: 540, end: 600 });
  });

  it("numbered split recalculates markers", () => {
    const [first, second] = splitNoteBlock(
      { id: "n1", kind: "numbered", text: "one two", indent: 0 },
      4,
      4,
    );
    const blocks = [first, second, { id: "n3", kind: "numbered" as const, text: "three", indent: 0 }];
    expect([...numberedMarkers(blocks).values()]).toEqual([1, 2, 3]);
  });
});

describe("serializeBlocks and parsePastedBlocks", () => {
  const sample: NoteBlock[] = [
    { id: "a", kind: "bullet", text: "Plan", indent: 0 },
    { id: "b", kind: "bullet", text: "Flights https://example.com", indent: 1 },
    { id: "c", kind: "task", text: "Write report 9a - 10a", done: false, indent: 1 },
    { id: "d", kind: "task", text: "Book hotel", done: true, indent: 1 },
    { id: "e", kind: "numbered", text: "First", indent: 0 },
    { id: "f", kind: "numbered", text: "Second\nwith detail", indent: 0 },
    { id: "g", kind: "text", text: "Plain line", indent: 0 },
  ];

  it("serializes hierarchy, task state, numbering, URLs, and times", () => {
    expect(serializeBlocks(sample)).toBe(
      [
        "- Plan",
        "  - Flights https://example.com",
        "  - [ ] Write report 9a - 10a",
        "  - [x] Book hotel",
        "1. First",
        "2. Second",
        "   with detail",
        "Plain line",
      ].join("\n"),
    );
  });

  it("round trips kinds, indent, done, and multiline text", () => {
    const parsed = parsePastedBlocks(serializeBlocks(sample));
    expect(parsed.map(({ kind, text, done, indent }) => ({ kind, text, done, indent }))).toEqual([
      { kind: "bullet", text: "Plan", done: undefined, indent: 0 },
      { kind: "bullet", text: "Flights https://example.com", done: undefined, indent: 1 },
      { kind: "task", text: "Write report 9a - 10a", done: false, indent: 1 },
      { kind: "task", text: "Book hotel", done: true, indent: 1 },
      { kind: "numbered", text: "First", done: undefined, indent: 0 },
      { kind: "numbered", text: "Second\nwith detail", done: undefined, indent: 0 },
      { kind: "text", text: "Plain line", done: undefined, indent: 0 },
    ]);
  });

  it("parses Docs-style tabs, bullet glyphs, checkboxes, and blank lines", () => {
    const parsed = parsePastedBlocks(
      "• Top\n\t• Nested\n\t☐ Open task\n\t☑ Done task\n\n1) One\n2) Two\nJust text",
    );
    expect(parsed.map((b) => [b.kind, b.text, b.indent])).toEqual([
      ["bullet", "Top", 0],
      ["bullet", "Nested", 1],
      ["task", "Open task", 1],
      ["task", "Done task", 1],
      ["numbered", "One", 0],
      ["numbered", "Two", 0],
      ["text", "Just text", 0],
    ]);
    expect(parsed[3].done).toBe(true);
  });

  it("clamps deep indent and keeps empty marker lines", () => {
    const parsed = parsePastedBlocks("        - Deep\n-");
    expect(parsed[0].indent).toBe(3);
    expect(parsed[1]).toMatchObject({ kind: "bullet", text: "" });
    expect(parsePastedBlocks("  \n\n")).toEqual([]);
  });
});
