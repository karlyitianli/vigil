import { describe, expect, it } from "vitest";

import {
  localDayKey,
  pathsFromTracker,
  readTrackedMinutes,
  sessionsFromTracker,
  splitDayKeys,
  visitsFromTracker,
} from "./load";

describe("sessionsFromTracker", () => {
  it("converts tracker buckets into categorized sessions", () => {
    const sessions = sessionsFromTracker({
      "2026-12-10": { "github.com": 3600, "some-unknown.site": 120 },
      "2026-12-09": { "figma.com": 60 },
    });

    expect(sessions).toHaveLength(3);
    const byDomain = new Map(sessions.map((s) => [s.domain, s]));
    expect(byDomain.get("github.com")).toMatchObject({
      category: "Work",
      start: "2026-12-10T00:00:00",
      minutes: 60,
    });
    // Unknown domains fall back to the Other category.
    expect(byDomain.get("some-unknown.site")?.category).toBe("Other");
    // Seconds keep sub-minute precision in the minutes field.
    expect(byDomain.get("some-unknown.site")?.minutes).toBe(2);
  });

  it("skips malformed days and empty or non-numeric buckets", () => {
    const sessions = sessionsFromTracker({
      "not-a-day": { "github.com": 60 },
      "2026-12-10": { "github.com": 0, "figma.com": "oops" },
    } as unknown as Record<string, Record<string, number>>);

    expect(sessions).toHaveLength(0);
  });
});

describe("localDayKey", () => {
  it("formats the local calendar day with zero padding", () => {
    expect(localDayKey(new Date(2026, 11, 10, 23, 59))).toBe("2026-12-10");
    expect(localDayKey(new Date(2026, 0, 5, 0, 0))).toBe("2026-01-05");
  });
});

describe("pathsFromTracker", () => {
  it("aggregates path seconds into ranked per-domain minutes", () => {
    const paths = {
      "2026-12-10": { "github.com": { "/a": 60, "/b": 30 } },
      "2026-12-11": { "github.com": { "/a": 120 } },
      "bad-day": { "github.com": { "/x": 5 } },
    };
    const out = pathsFromTracker(paths);
    expect(out["github.com"]).toEqual([
      { path: "/a", minutes: 3 },
      { path: "/b", minutes: 0.5 },
    ]);
    expect(Object.keys(out)).toEqual(["github.com"]);
  });
  it("returns nothing for malformed buckets", () => {
    expect(pathsFromTracker(undefined)).toEqual({});
    expect(pathsFromTracker({ "2026-12-10": { "github.com": "/a" } })).toEqual({});
  });
});

describe("visitsFromTracker", () => {
  it("totals visits per domain across days, skipping malformed entries", () => {
    const out = visitsFromTracker({
      "2026-12-10": { "github.com": 3 },
      "2026-12-11": { "github.com": 2, "netflix.com": 1 },
      "bad-day": { "github.com": 5 },
      "2026-12-12": { "github.com": 0 },
    });
    expect(out).toEqual({ "github.com": 5, "netflix.com": 1 });
  });

  it("counts only the days inside the given range", () => {
    const out = visitsFromTracker(
      {
        "2026-12-10": { "github.com": 3 },
        "2026-12-11": { "github.com": 2, "netflix.com": 1 },
      },
      new Set(["2026-12-11"]),
    );
    expect(out).toEqual({ "github.com": 2, "netflix.com": 1 });
  });
});

describe("pathsFromTracker range", () => {
  it("skips days outside the given range", () => {
    const paths = {
      "2026-12-10": { "github.com": { "/a": 60 } },
      "2026-12-11": { "github.com": { "/b": 120 } },
    };
    expect(pathsFromTracker(paths, new Set(["2026-12-11"]))).toEqual({
      "github.com": [{ path: "/b", minutes: 2 }],
    });
  });
});

describe("splitDayKeys", () => {
  it("reassembles per-day storage keys into the whole-history shape", () => {
    const days = splitDayKeys({
      "tracker:2026-12-11": { "github.com": 600 },
      "paths:2026-12-11": { "github.com": { "/a": 400 } },
      "visits:2026-12-11": { "github.com": 3 },
      "tracker:2026-12-10": { "figma.com": 60 },
      "tracker:not-a-day": { "x.com": 1 },
      activeSession: { domain: "github.com", startedAt: 1 },
      lastPruneDay: "2026-12-12",
    });
    expect(days.tracker).toEqual({
      "2026-12-11": { "github.com": 600 },
      "2026-12-10": { "figma.com": 60 },
    });
    expect(days.paths).toEqual({
      "2026-12-11": { "github.com": { "/a": 400 } },
    });
    expect(days.visits).toEqual({ "2026-12-11": { "github.com": 3 } });
  });
});

describe("readTrackedMinutes", () => {
  it("reads only the requested day's key once the legacy bucket is gone", async () => {
    const requested: (string | string[] | null)[] = [];
    (globalThis as unknown as { chrome?: unknown }).chrome = {
      storage: {
        local: {
          get: async (key: string | string[] | null) => {
            requested.push(key);
            if (key === "tracker:2026-12-12") {
              return { "tracker:2026-12-12": { "github.com": 120, "figma.com": 60 } };
            }
            return {};
          },
        },
      },
    };
    try {
      // A day with data reads exactly one key; an empty day probes the
      // legacy bucket once and then reads only its own key.
      expect(await readTrackedMinutes("2026-12-12")).toBe(3);
      expect(await readTrackedMinutes("2026-12-13")).toBe(0);
      expect(await readTrackedMinutes("2026-12-14")).toBe(0);
      expect(requested).toEqual([
        "tracker:2026-12-12",
        "tracker:2026-12-13",
        "tracker",
        "tracker:2026-12-14",
      ]);
    } finally {
      delete (globalThis as unknown as { chrome?: unknown }).chrome;
    }
  });
});
