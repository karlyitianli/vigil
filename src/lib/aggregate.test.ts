import { describe, expect, it } from "vitest";
import { INTENTIONS, sessionFixtures } from "../data/load";

const SESSIONS = await sessionFixtures();
import {
  bookends,
  dailySeries,
  gradeIntention,
  gradeWeeklyCapForWeek,
  hourlyTotals,
  medianDailyTotal,
  summarize,
  topMovers,
  totalMinutes,
  weekdayAverages,
  type Session,
} from "./aggregate";
import { addDays, previousRange, rangeForQuarter, rangeForWeek, startOfWeek, type DateRange } from "./dates";

const fixture: Session[] = [
  { domain: "a.com", category: "Work", start: "2026-01-05T09:00:00", minutes: 30 },
  { domain: "a.com", category: "Work", start: "2026-01-05T10:00:00", minutes: 10 },
  { domain: "b.com", category: "Social", start: "2026-01-05T21:00:00", minutes: 20 },
  { domain: "b.com", category: "Social", start: "2026-01-06T08:00:00", minutes: 40 },
];

describe("dates", () => {
  it("finds the Sunday of a week", () => {
    expect(startOfWeek("2026-11-28")).toBe("2026-11-22"); // a Saturday
    expect(startOfWeek("2026-11-29")).toBe("2026-11-29"); // a Sunday
    expect(rangeForWeek("2026-11-28")).toEqual({ start: "2026-11-22", end: "2026-11-28" });
  });
  it("computes quarters and previous ranges", () => {
    expect(rangeForQuarter("2026-11-30")).toEqual({ start: "2026-10-01", end: "2026-12-31" });
    expect(previousRange({ start: "2026-11-23", end: "2026-11-29" })).toEqual({
      start: "2026-11-16",
      end: "2026-11-22",
    });
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
  });
});

describe("summarize on a handcrafted fixture", () => {
  const range = { start: "2026-01-05", end: "2026-01-06" };
  const summary = summarize(fixture, range);

  it("totals and ranks domains", () => {
    expect(summary.totalMinutes).toBe(100);
    expect(summary.sessionCount).toBe(4);
    expect(summary.activeDays).toBe(2);
    expect(summary.byDomain[0]).toMatchObject({ domain: "b.com", minutes: 60, sessions: 2 });
    expect(summary.byDomain[0].share).toBeCloseTo(0.6);
    expect(summary.byCategory[0]).toMatchObject({ category: "Social", minutes: 60 });
  });

  it("builds zero-filled daily series, hourly totals, and bookends", () => {
    expect(dailySeries(fixture, range)).toEqual([
      { date: "2026-01-05", minutes: 60 },
      { date: "2026-01-06", minutes: 40 },
    ]);
    const day = fixture.filter((s) => s.start.startsWith("2026-01-05"));
    const hours = hourlyTotals(day);
    expect(hours[9]).toBe(30);
    expect(hours[10]).toBe(10);
    expect(hours[21]).toBe(20);
    expect(bookends(day).first?.start).toBe("2026-01-05T09:00:00");
    expect(bookends(day).last?.start).toBe("2026-01-05T21:00:00");
  });

  it("computes typical day, weekday pattern, and movers", () => {
    expect(medianDailyTotal(fixture, range)).toBe(50);
    const weekdays = weekdayAverages(fixture, range);
    expect(weekdays.find((w) => w.dow === 1)?.averageMinutes).toBe(60); // Monday
    expect(weekdays.find((w) => w.dow === 2)?.averageMinutes).toBe(40); // Tuesday
    const day1 = summarize(fixture, { start: "2026-01-05", end: "2026-01-05" });
    const day2 = summarize(fixture, { start: "2026-01-06", end: "2026-01-06" });
    const movers = topMovers(day2, day1);
    expect(movers[0]).toMatchObject({ domain: "a.com", deltaMinutes: -40 });
    expect(movers[1]).toMatchObject({ domain: "b.com", deltaMinutes: 20 });
  });
});

describe("the real synthetic dataset", () => {
  it("matches the generator's pinned totals", () => {
    expect(SESSIONS.length).toBe(14402);
    expect(totalMinutes(SESSIONS)).toBe(117119);
    const year = summarize(SESSIONS, { start: "2025-12-01", end: "2026-11-30" });
    expect(year.byCategory.find((c) => c.category === "Work")?.minutes).toBe(29018);
    expect(year.byCategory.find((c) => c.category === "Video")?.minutes).toBe(22408);
    expect(year.byDomain).toHaveLength(49);
  });

  it("grades the three intentions the way the dataset story says", () => {
    const social = INTENTIONS.find((i) => i.id === "social-cap-2026-03")!;
    const news = INTENTIONS.find((i) => i.id === "news-cap-2026-06")!;
    const reading = INTENTIONS.find((i) => i.id === "reading-up-q4-2026")!;

    // A February week (before the intention) busts the 5 h cap; a May week meets it.
    expect(gradeWeeklyCapForWeek(social, SESSIONS, "2026-02-11", "2026-02-28").status).toBe("missed");
    expect(gradeWeeklyCapForWeek(social, SESSIONS, "2026-05-13", "2026-05-31").status).toBe("met");

    // News is not started in May, and on track once July is in.
    expect(gradeIntention(news, SESSIONS, "2026-05-20").status).toBe("not-started");
    expect(gradeIntention(news, SESSIONS, "2026-07-31").status).toBe("on-track");

    // Reading beats its +20% target by the end of November.
    expect(gradeIntention(reading, SESSIONS, "2026-11-30").status).toBe("on-track");
  });
});

describe("domain paths", () => {
  const range = { start: "2026-01-05", end: "2026-01-06" };
  it("attaches ranked, capped paths to domain rollups", () => {
    const paths = {
      "b.com": Array.from({ length: 8 }, (_, i) => ({ path: `/p${i}`, minutes: 8 - i })),
    };
    const s = summarize(fixture, range, paths);
    expect(s.byDomain[0].domain).toBe("b.com");
    expect(s.byDomain[0].paths?.[0]).toEqual({ path: "/p0", minutes: 8 });
    expect(s.byDomain[0].paths).toHaveLength(6);
    expect(s.byDomain[1].paths).toBeUndefined();
  });
  it("omits paths when none are supplied", () => {
    expect(summarize(fixture, range).byDomain[0].paths).toBeUndefined();
  });
});

it("uses the tracker's visit counts when they are supplied", () => {
  const sessions: Session[] = [
    { domain: "a.com", category: "Work", start: "2026-01-01T10:00:00", minutes: 30 },
    { domain: "a.com", category: "Work", start: "2026-01-01T11:00:00", minutes: 15 },
    { domain: "b.com", category: "Social", start: "2026-01-01T12:00:00", minutes: 10 },
  ];
  const range: DateRange = { start: "2026-01-01", end: "2026-01-01" };
  const withVisits = summarize(sessions, range, undefined, { "a.com": 7 });
  expect(withVisits.byDomain.find((d) => d.domain === "a.com")?.sessions).toBe(7);
  // Domains without a count keep the session-row fallback.
  expect(withVisits.byDomain.find((d) => d.domain === "b.com")?.sessions).toBe(1);
  const withoutVisits = summarize(sessions, range);
  expect(withoutVisits.byDomain.find((d) => d.domain === "a.com")?.sessions).toBe(2);
});
