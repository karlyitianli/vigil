// Vigil aggregation library.
//
// Pure functions: sessions in, report data out. No fetching, no rendering,
// no hidden state, so every number a report shows can be unit-tested here
// and inspected raw on the app's Data tab. This is the piece of the
// prototype that carries over to the real product unchanged: the Chrome
// extension will feed it real sessions instead of fixtures, behind the
// same Session shape.

import {
  addDays,
  dayOfWeek,
  diffDays,
  eachDay,
  endOfWeek,
  rangeForQuarter,
  startOfWeek,
  type DateKey,
  type DateRange,
} from "./dates";

export interface Session {
  domain: string;
  category: string;
  start: string; // "YYYY-MM-DDTHH:MM:00", local wall clock
  minutes: number;
}

export interface Intention {
  id: string;
  label: string;
  category: string;
  type: "cap" | "increase";
  limitMinutesPerWeek?: number;
  limitMinutesPerDay?: number;
  targetPercent?: number;
  startDate: DateKey;
  baselineNote?: string;
}

export function dayKeyOf(session: Session): DateKey {
  return session.start.slice(0, 10);
}

export function inRange(sessions: Session[], range: DateRange): Session[] {
  return sessions.filter((s) => {
    const d = dayKeyOf(s);
    return d >= range.start && d <= range.end;
  });
}

export function totalMinutes(sessions: Session[]): number {
  return sessions.reduce((sum, s) => sum + s.minutes, 0);
}

export interface DomainRollup {
  domain: string;
  category: string;
  minutes: number;
  sessions: number;
  share: number; // 0..1 of the total
  /** Top page paths behind the domain's time, when known (the hover card). */
  paths?: DomainPath[];
}

export interface DomainPath {
  path: string; // pathname only, never the query string
  minutes: number;
}

export interface CategoryRollup {
  category: string;
  minutes: number;
  sessions: number;
  share: number;
}

export interface Summary {
  range: DateRange;
  totalMinutes: number;
  sessionCount: number;
  activeDays: number;
  dailyAverage: number; // minutes per calendar day in the range
  byDomain: DomainRollup[];
  byCategory: CategoryRollup[];
}

export function summarize(
  sessions: Session[],
  range: DateRange,
  pathsByDomain?: Record<string, DomainPath[]>,
  visitsByDomain?: Record<string, number>,
): Summary {
  const scoped = inRange(sessions, range);
  const total = totalMinutes(scoped);
  const days = diffDays(range.start, range.end) + 1;

  const domainMap = new Map<string, DomainRollup>();
  const categoryMap = new Map<string, CategoryRollup>();
  const activeDaySet = new Set<DateKey>();

  for (const s of scoped) {
    activeDaySet.add(dayKeyOf(s));
    const d = domainMap.get(s.domain) ?? {
      domain: s.domain,
      category: s.category,
      minutes: 0,
      sessions: 0,
      share: 0,
    };
    d.minutes += s.minutes;
    d.sessions += 1;
    domainMap.set(s.domain, d);
    const c = categoryMap.get(s.category) ?? { category: s.category, minutes: 0, sessions: 0, share: 0 };
    c.minutes += s.minutes;
    c.sessions += 1;
    categoryMap.set(s.category, c);
  }

  // The tracker's own visit counts (one per continuous run on a domain)
  // override the session-row count when they are supplied: the extension
  // folds each day into one row, so its row count is days, not visits.
  if (visitsByDomain) {
    for (const d of domainMap.values()) {
      d.sessions = visitsByDomain[d.domain] ?? d.sessions;
    }
  }

  const byDomain = [...domainMap.values()].sort((a, b) => b.minutes - a.minutes);
  for (const d of byDomain) {
    const paths = pathsByDomain?.[d.domain];
    if (paths?.length) {
      d.paths = [...paths].sort((a, b) => b.minutes - a.minutes).slice(0, 6);
    }
  }
  const byCategory = [...categoryMap.values()].sort((a, b) => b.minutes - a.minutes);
  if (total > 0) {
    for (const d of byDomain) d.share = d.minutes / total;
    for (const c of byCategory) c.share = c.minutes / total;
  }

  return {
    range,
    totalMinutes: total,
    sessionCount: scoped.length,
    activeDays: activeDaySet.size,
    dailyAverage: total / days,
    byDomain,
    byCategory,
  };
}

/** Minutes per day across the range, zero-filled, in date order. */
export function dailySeries(sessions: Session[], range: DateRange): { date: DateKey; minutes: number }[] {
  const perDay = new Map<DateKey, number>();
  for (const s of inRange(sessions, range)) {
    const d = dayKeyOf(s);
    perDay.set(d, (perDay.get(d) ?? 0) + s.minutes);
  }
  return eachDay(range).map((date) => ({ date, minutes: perDay.get(date) ?? 0 }));
}

/** Minutes per month across the range, zero-filled, in month order. */
export function monthlySeries(sessions: Session[], range: DateRange): { month: string; minutes: number }[] {
  const perMonth = new Map<string, number>();
  for (const s of inRange(sessions, range)) {
    const m = s.start.slice(0, 7);
    perMonth.set(m, (perMonth.get(m) ?? 0) + s.minutes);
  }
  const months: { month: string; minutes: number }[] = [];
  let cursor = range.start.slice(0, 7);
  const last = range.end.slice(0, 7);
  while (cursor <= last) {
    months.push({ month: cursor, minutes: perMonth.get(cursor) ?? 0 });
    const y = Number(cursor.slice(0, 4));
    const m = Number(cursor.slice(5, 7));
    cursor = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return months;
}

/** Minutes by hour of day (0..23), bucketed by session start. One day's sessions. */
export function hourlyTotals(sessions: Session[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const s of sessions) {
    const h = Number(s.start.slice(11, 13));
    hours[h] += s.minutes;
  }
  return hours;
}

/** First and last session of a set, by start time: the day's bookends. */
export function bookends(sessions: Session[]): { first?: Session; last?: Session } {
  if (sessions.length === 0) return {};
  const sorted = [...sessions].sort((a, b) => (a.start < b.start ? -1 : 1));
  return { first: sorted[0], last: sorted[sorted.length - 1] };
}

/** The median day's total minutes in the range: "a typical day". */
export function medianDailyTotal(sessions: Session[], range: DateRange): number {
  const totals = dailySeries(sessions, range)
    .map((d) => d.minutes)
    .sort((a, b) => a - b);
  if (totals.length === 0) return 0;
  const mid = Math.floor(totals.length / 2);
  return totals.length % 2 === 1 ? totals[mid] : (totals[mid - 1] + totals[mid]) / 2;
}

/** Average minutes per weekday (index 0 = Sunday) across the range. */
export function weekdayAverages(sessions: Session[], range: DateRange): { dow: number; days: number; averageMinutes: number }[] {
  const sums = new Array<number>(7).fill(0);
  const counts = new Array<number>(7).fill(0);
  for (const { date, minutes } of dailySeries(sessions, range)) {
    const dow = dayOfWeek(date);
    sums[dow] += minutes;
    counts[dow] += 1;
  }
  return sums.map((sum, dow) => ({
    dow,
    days: counts[dow],
    averageMinutes: counts[dow] > 0 ? sum / counts[dow] : 0,
  }));
}

export interface Mover {
  domain: string;
  category: string;
  currentMinutes: number;
  previousMinutes: number;
  deltaMinutes: number;
  deltaPct: number | null; // null when previous is 0
}

/** Biggest absolute changes between two summaries, for "top movers" lists. */
export function topMovers(current: Summary, previous: Summary, limit = 5): Mover[] {
  const prevByDomain = new Map(previous.byDomain.map((d) => [d.domain, d]));
  const curByDomain = new Map(current.byDomain.map((d) => [d.domain, d]));
  const domains = new Set([...prevByDomain.keys(), ...curByDomain.keys()]);
  const movers: Mover[] = [];
  for (const domain of domains) {
    const cur = curByDomain.get(domain);
    const prev = prevByDomain.get(domain);
    const currentMinutes = cur?.minutes ?? 0;
    const previousMinutes = prev?.minutes ?? 0;
    movers.push({
      domain,
      category: (cur ?? prev)!.category,
      currentMinutes,
      previousMinutes,
      deltaMinutes: currentMinutes - previousMinutes,
      deltaPct: previousMinutes > 0 ? (currentMinutes - previousMinutes) / previousMinutes : null,
    });
  }
  return movers
    .filter((m) => m.deltaMinutes !== 0)
    .sort((a, b) => Math.abs(b.deltaMinutes) - Math.abs(a.deltaMinutes))
    .slice(0, limit);
}

// ---------- Site detail ----------

export interface SiteStats {
  domain: string;
  category: string;
  totalMinutes: number;
  sessionCount: number;
  activeDays: number;
  shareOfAll: number; // 0..1 of every session in the given set
  firstSeen: DateKey | null;
  lastSeen: DateKey | null;
  longestSession: Session | null;
  medianSessionMinutes: number;
}

export function siteStats(sessions: Session[], domain: string): SiteStats {
  const mine = sessions.filter((s) => s.domain === domain);
  const all = totalMinutes(sessions);
  const days = new Set(mine.map((s) => dayKeyOf(s)));
  const sorted = [...mine].sort((a, b) => (a.start < b.start ? -1 : 1));
  const lengths = mine.map((s) => s.minutes).sort((a, b) => a - b);
  const mid = Math.floor(lengths.length / 2);
  return {
    domain,
    category: mine[0]?.category ?? "",
    totalMinutes: totalMinutes(mine),
    sessionCount: mine.length,
    activeDays: days.size,
    shareOfAll: all > 0 ? totalMinutes(mine) / all : 0,
    firstSeen: sorted[0] ? dayKeyOf(sorted[0]) : null,
    lastSeen: sorted.length ? dayKeyOf(sorted[sorted.length - 1]) : null,
    longestSession: mine.length ? mine.reduce((a, b) => (b.minutes > a.minutes ? b : a)) : null,
    medianSessionMinutes: lengths.length ? (lengths.length % 2 === 1 ? lengths[mid] : (lengths[mid - 1] + lengths[mid]) / 2) : 0,
  };
}

// ---------- Intention grading ----------

export type IntentionStatus = "met" | "missed" | "on-track" | "at-risk" | "not-started";

export interface IntentionGrade {
  intention: Intention;
  status: IntentionStatus;
  periodLabel: string;
  actualMinutes: number;
  targetMinutes: number | null;
  detail: string;
}

function categoryMinutes(sessions: Session[], category: string, range: DateRange): number {
  return totalMinutes(inRange(sessions, range).filter((s) => s.category === category));
}

function categoryDailySeries(sessions: Session[], category: string, range: DateRange) {
  return dailySeries(
    inRange(sessions, range).filter((s) => s.category === category),
    range
  );
}

/** Grade a weekly-cap intention for the week containing `anyDay`. */
export function gradeWeeklyCapForWeek(
  intention: Intention,
  sessions: Session[],
  anyDay: DateKey,
  today: DateKey
): IntentionGrade {
  const limit = intention.limitMinutesPerWeek ?? 0;
  const weekStart = startOfWeek(anyDay);
  const weekEnd = endOfWeek(anyDay);
  const label = `Week of ${weekStart}`;
  // No start-date guard here: grading a week before the intention began is
  // the baseline a scorecard shows ("you were at 7 h before you set the
  // cap"). gradeIntention owns the not-started state for the current week.
  // Note a week that straddles the start date counts its full days.
  const elapsedEnd = today < weekEnd ? today : weekEnd;
  const actual = categoryMinutes(sessions, intention.category, { start: weekStart, end: elapsedEnd });
  const complete = today >= weekEnd;
  if (complete) {
    const met = actual <= limit;
    return {
      intention,
      status: met ? "met" : "missed",
      periodLabel: label,
      actualMinutes: actual,
      targetMinutes: limit,
      detail: `${(actual / 60).toFixed(1)} h against a ${(limit / 60).toFixed(1)} h weekly limit.`,
    };
  }
  const elapsedDays = diffDays(weekStart, elapsedEnd) + 1;
  const projected = (actual / elapsedDays) * 7;
  return {
    intention,
    status: projected <= limit ? "on-track" : "at-risk",
    periodLabel: label,
    actualMinutes: actual,
    targetMinutes: limit,
    detail: `${(actual / 60).toFixed(1)} h so far, on pace for ${(projected / 60).toFixed(1)} h against a ${(limit / 60).toFixed(1)} h limit.`,
  };
}

export function gradeIntention(intention: Intention, sessions: Session[], today: DateKey): IntentionGrade {
  if (today < intention.startDate) {
    return {
      intention,
      status: "not-started",
      periodLabel: `Starts ${intention.startDate}`,
      actualMinutes: 0,
      targetMinutes: intention.limitMinutesPerWeek ?? intention.limitMinutesPerDay ?? null,
      detail: `Starts ${intention.startDate}.`,
    };
  }

  if (intention.type === "cap" && intention.limitMinutesPerWeek != null) {
    return gradeWeeklyCapForWeek(intention, sessions, today, today);
  }

  if (intention.type === "cap" && intention.limitMinutesPerDay != null) {
    const limit = intention.limitMinutesPerDay;
    const monthStart = today.slice(0, 7) + "-01";
    const range: DateRange = { start: intention.startDate > monthStart ? intention.startDate : monthStart, end: today };
    const days = diffDays(range.start, range.end) + 1;
    const scoped = inRange(sessions, range).filter((s) => s.category === intention.category);
    const actual = totalMinutes(scoped);
    const avg = actual / days;
    const daysOver = categoryDailySeries(sessions, intention.category, range).filter((d) => d.minutes > limit).length;
    return {
      intention,
      status: avg <= limit ? "on-track" : "at-risk",
      periodLabel: `Month to date (${range.start} to ${range.end})`,
      actualMinutes: actual,
      targetMinutes: limit,
      detail: `Averaging ${Math.round(avg)} min/day against a ${limit} min/day limit; ${daysOver} of ${days} days over.`,
    };
  }

  if (intention.type === "increase" && intention.targetPercent != null) {
    const pct = intention.targetPercent;
    const quarter = rangeForQuarter(intention.startDate);
    const baselineRange = rangeForQuarter(addDays(quarter.start, -1));
    const baselineDays = diffDays(baselineRange.start, baselineRange.end) + 1;
    const baselineAvg = categoryMinutes(sessions, intention.category, baselineRange) / baselineDays;
    const currentEnd = today < quarter.end ? today : quarter.end;
    const currentRange: DateRange = { start: quarter.start, end: currentEnd };
    const currentDays = diffDays(currentRange.start, currentRange.end) + 1;
    const actual = categoryMinutes(sessions, intention.category, currentRange);
    const currentAvg = actual / currentDays;
    const changePct = baselineAvg > 0 ? ((currentAvg - baselineAvg) / baselineAvg) * 100 : 0;
    const complete = today >= quarter.end;
    const ok = changePct >= pct;
    const targetAvg = Math.round(baselineAvg * (1 + pct / 100));
    return {
      intention,
      status: complete ? (ok ? "met" : "missed") : ok ? "on-track" : "at-risk",
      periodLabel: `Quarter to date (${currentRange.start} to ${currentRange.end})`,
      actualMinutes: actual,
      targetMinutes: targetAvg,
      detail: `Averaging ${Math.round(currentAvg)} min/day vs a ${Math.round(baselineAvg)} min/day baseline (${changePct >= 0 ? "+" : ""}${changePct.toFixed(0)}%, target +${pct}%). Target is ${targetAvg} min/day.`,
    };
  }

  return {
    intention,
    status: "not-started",
    periodLabel: "",
    actualMinutes: 0,
    targetMinutes: null,
    detail: "Unknown intention type.",
  };
}
