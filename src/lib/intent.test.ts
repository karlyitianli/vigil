import { afterEach, describe, expect, it, vi } from "vitest";

import {
  applyPendingPassEnd,
  createPass,
  intentTaskText,
  parsePass,
  parsePassMap,
  parsePendingPassEnds,
  type PendingPassEnd,
} from "@/lib/intent";
import { findInlineTime, loadBlocks, saveBlocks } from "@/lib/notes";

describe("intent task text", () => {
  it("formats start now and end after duration, parser round trip", () => {
    const now = new Date(2026, 11, 23, 12, 32);
    const text = intentTaskText("Check for the reply from Ana", now, 10);
    expect(text).toBe("Check for the reply from Ana 12:32pm - 12:42pm");
    expect(findInlineTime(text)?.range).toEqual({ start: 752, end: 762 });
    expect(findInlineTime(text)?.title).toBe("Check for the reply from Ana");
  });

  it("supports 45 and 60 minute durations", () => {
    const now = new Date(2026, 11, 23, 12, 0);
    expect(intentTaskText("Long check", now, 45)).toBe(
      "Long check 12pm - 12:45pm",
    );
    expect(intentTaskText("Hour check", now, 60)).toBe(
      "Hour check 12pm - 1pm",
    );
    const pass = createPass("x.com", "Hour", now, 60);
    expect(Date.parse(pass.expiry) - Date.parse(pass.start)).toBe(60 * 60_000);
  });

  it("clamps end at midnight", () => {
    const now = new Date(2026, 11, 23, 23, 50);
    const text = intentTaskText("Late check", now, 30);
    expect(text).toBe("Late check 11:50pm - 12am");
    expect(findInlineTime(text)?.range).toEqual({ start: 1430, end: 1440 });
  });
});

describe("pass record", () => {
  it("creates domain, task, start, expiry", () => {
    const now = new Date(2026, 11, 23, 12, 32);
    const pass = createPass("Mail.Google.com", " Check mail ", now, 15);
    expect(pass.domain).toBe("mail.google.com");
    expect(pass.task).toBe("Check mail");
    expect(Date.parse(pass.expiry) - Date.parse(pass.start)).toBe(15 * 60_000);
  });

  it("parse guard rejects corrupt values", () => {
    expect(parsePass(null)).toBeNull();
    expect(parsePass("not json")).toBeNull();
    expect(parsePass(JSON.stringify({ domain: "x.com" }))).toBeNull();
    const pass = createPass("x.com", "Task", new Date(2026, 11, 23), 5);
    expect(parsePass(JSON.stringify(pass))).toEqual(pass);
  });
});

describe("pass map", () => {
  it("migrates the legacy single record and keeps several passes", () => {
    const legacy = createPass("mail.google.com", "Mail", new Date(2026, 11, 23), 10);
    expect(parsePassMap(JSON.stringify(legacy))).toEqual({
      "mail.google.com": legacy,
    });
    const other = createPass("x.com", "Post", new Date(2026, 11, 23), 5);
    const map = parsePassMap(
      JSON.stringify({ "mail.google.com": legacy, "x.com": other, bad: 42 }),
    );
    expect(Object.keys(map).sort()).toEqual(["mail.google.com", "x.com"]);
    expect(parsePassMap("not json")).toEqual({});
  });
});

describe("End early Notes update", () => {
  afterEach(() => vi.unstubAllGlobals());

  function mockNotes() {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
  }

  function update(overrides: Partial<PendingPassEnd> = {}): PendingPassEnd {
    return {
      id: "reddit.com:start:block-1",
      domain: "reddit.com",
      noteDay: "2026-12-26",
      noteBlockId: "block-1",
      start: new Date(2026, 11, 26, 14, 0).toISOString(),
      endedAt: new Date(2026, 11, 26, 14, 2, 20).toISOString(),
      ...overrides,
    };
  }

  it("stores the exact Notes reference on the pass", () => {
    const now = new Date(2026, 11, 26, 14, 0);
    const pass = createPass("reddit.com", "Check replies", now, 5, {
      day: "2026-12-26",
      blockId: "block-1",
    });
    expect(pass.noteDay).toBe("2026-12-26");
    expect(pass.noteBlockId).toBe("block-1");
    expect(parsePass(JSON.stringify(pass))).toEqual(pass);
    expect(parsePassMap(JSON.stringify({ "reddit.com": pass }))).toEqual({
      "reddit.com": pass,
    });
  });

  it("shortens exact duplicate task, preserves edited wording, marks done", () => {
    mockNotes();
    saveBlocks("2026-12-26", [
      {
        id: "block-0",
        kind: "task",
        text: "Check replies 2pm - 2:05pm",
        done: false,
      },
      {
        id: "block-1",
        kind: "task",
        text: "Edited replies wording 2pm - 2:05pm please",
        done: false,
      },
    ]);
    expect(applyPendingPassEnd(update())).toBe(true);
    expect(loadBlocks("2026-12-26")).toEqual([
      {
        id: "block-0",
        kind: "task",
        text: "Check replies 2pm - 2:05pm",
        done: false,
        indent: 0,
      },
      {
        id: "block-1",
        kind: "task",
        text: "Edited replies wording 2pm - 2:02pm please",
        done: true,
        indent: 0,
      },
    ]);
    // Idempotent second apply, same result.
    expect(applyPendingPassEnd(update())).toBe(true);
    expect(loadBlocks("2026-12-26")?.[1].text).toBe(
      "Edited replies wording 2pm - 2:02pm please",
    );
  });

  it("rounds nearest minute and keeps one minute minimum", () => {
    mockNotes();
    saveBlocks("2026-12-26", [
      { id: "block-1", kind: "task", text: "Quick 2pm - 2:05pm", done: false },
    ]);
    applyPendingPassEnd(
      update({ endedAt: new Date(2026, 11, 26, 14, 0, 20).toISOString() }),
    );
    expect(loadBlocks("2026-12-26")?.[0]).toMatchObject({
      text: "Quick 2pm - 2:01pm",
      done: true,
    });
  });

  it("deleted task is not recreated", () => {
    mockNotes();
    saveBlocks("2026-12-26", [
      { id: "other", kind: "task", text: "Other", done: false },
    ]);
    expect(applyPendingPassEnd(update())).toBe(false);
    expect(loadBlocks("2026-12-26")).toHaveLength(1);
    expect(loadBlocks("2026-12-26")?.[0].id).toBe("other");
  });

  it("pending parser rejects corrupt records", () => {
    const good = update();
    expect(parsePendingPassEnds({ [good.id]: good, bad: { id: "bad" } })).toEqual({
      [good.id]: good,
    });
    expect(parsePendingPassEnds("not json")).toEqual({});
  });
});
