import { describe, expect, it } from "vitest";

import { createPass, intentTaskText, parsePass, parsePassMap } from "@/lib/intent";
import { findInlineTime } from "@/lib/notes";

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
