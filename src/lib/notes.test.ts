import { describe, expect, it } from "vitest";

import { eventsFromBlocks, parseTimeRange, type NoteBlock } from "@/lib/notes";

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
