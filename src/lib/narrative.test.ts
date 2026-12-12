import { describe, expect, it } from "vitest";
import { INTENTIONS, sessionFixtures } from "../data/load";

const SESSIONS = await sessionFixtures();
import { siteStats, summarize } from "./aggregate";
import { rangeForMonth } from "./dates";
import { annualNarrative, dailyNarrative, monthlyNarrative, weeklyNarrative } from "./narrative";
import { packSessions } from "./timeline";
import type { Session } from "./aggregate";

describe("monthly narrative on the real dataset", () => {
  it("writes November 2026 from the computed facts", () => {
    const nov = summarize(SESSIONS, rangeForMonth("2026-11-15"));
    const oct = summarize(SESSIONS, rangeForMonth("2026-10-15"));
    const text = monthlyNarrative(nov, oct, SESSIONS, INTENTIONS, "2026-11-30").join(" ");
    expect(text).toContain("in November");
    expect(text).toContain("October");
    expect(text).toContain("kept Social under 5 hours");
  });
});

describe("weekly and daily narratives", () => {
  it("names the busiest day of the week", () => {
    const week = summarize(SESSIONS, { start: "2026-11-23", end: "2026-11-29" });
    const prev = summarize(SESSIONS, { start: "2026-11-16", end: "2026-11-22" });
    const text = weeklyNarrative(week, prev, SESSIONS).join(" ");
    expect(text).toContain("this week");
    expect(text).toMatch(/was the biggest day/);
  });
  it("compares a day with the typical day", () => {
    const daySessions = SESSIONS.filter((s) => s.start.startsWith("2026-11-29"));
    const total = daySessions.reduce((sum, s) => sum + s.minutes, 0);
    const text = dailyNarrative(daySessions, total, 320, { start: "2026-11-29", end: "2026-11-29" }).join(" ");
    expect(text).toContain("November 29, 2026");
    expect(text).toContain("typical day");
  });
});

describe("annual narrative and site stats on the real dataset", () => {
  it("writes the year from the computed facts", () => {
    const year = summarize(SESSIONS, { start: "2025-12-01", end: "2026-11-30" });
    const text = annualNarrative(year, SESSIONS, INTENTIONS, "2026-11-30").join(" ");
    expect(text).toContain("full days");
    expect(text).toContain("August 2026 was the quietest month");
    expect(text).toContain("kept it under 5 hours");
  });
  it("pins youtube.com's site stats", () => {
    const stats = siteStats(SESSIONS, "youtube.com");
    expect(stats.totalMinutes).toBe(11618);
    expect(stats.sessionCount).toBe(477);
    expect(stats.category).toBe("Video");
    expect(stats.firstSeen).toBe("2025-12-01");
    expect(stats.longestSession?.minutes).toBeGreaterThan(60);
  });
});

describe("timeline lane packing", () => {
  const s = (start: string, minutes: number): Session => ({
    domain: "a.com",
    category: "Work",
    start: `2026-01-05T${start}:00`,
    minutes,
  });
  it("stacks overlapping sessions and reuses free lanes", () => {
    const { blocks, laneCount } = packSessions([s("09:00", 60), s("09:30", 30), s("10:00", 15), s("09:45", 90)]);
    expect(laneCount).toBe(3);
    expect(blocks.find((b) => b.session.start.includes("10:00"))?.lane).toBe(0);
  });
  it("caps blocks at midnight", () => {
    const { blocks } = packSessions([s("23:30", 90)]);
    expect(blocks[0].endMin).toBe(1440);
  });
});
