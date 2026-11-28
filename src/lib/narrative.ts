// Narrative summaries: deterministic templates over computed facts.
// No language model, no invention: every sentence is a number or a name
// that came out of the aggregation library, phrased plainly. This is the
// prototype's stand-in for the annual report's written summary, and the
// templates are a product artifact in their own right (they carry over).

import {
  bookends,
  dailySeries,
  gradeWeeklyCapForWeek,
  type Intention,
  type Session,
  type Summary,
  topMovers,
} from "./aggregate";
import { addDays, formatDay, startOfWeek, type DateRange } from "./dates";
import { fmtDuration } from "./format";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function monthName(range: DateRange): string {
  return MONTH_NAMES[Number(range.start.slice(5, 7)) - 1];
}

function changePhrase(current: number, previous: number): string {
  if (previous <= 0) return "with no previous period to compare with";
  const pct = Math.round(Math.abs((current - previous) / previous) * 100);
  if (pct === 0) return "about the same as";
  return current > previous ? `${pct}% more than` : `${pct}% less than`;
}

export function monthlyNarrative(
  current: Summary,
  previous: Summary,
  sessions: Session[],
  intentions: Intention[],
  today: string
): string[] {
  const sentences: string[] = [];
  const top = current.byDomain[0];
  const topCategory = current.byCategory[0];
  sentences.push(
    `You spent ${fmtDuration(current.totalMinutes)} online in ${monthName(current.range)}, ${changePhrase(current.totalMinutes, previous.totalMinutes)} ${monthName(previous.range)}.`
  );
  if (top && topCategory) {
    sentences.push(
      `Your biggest site was ${top.domain} at ${fmtDuration(top.minutes)}, and ${topCategory.category} took the largest share of the month.`
    );
  }
  const mover = topMovers(current, previous, 1)[0];
  if (mover && Math.abs(mover.deltaMinutes) >= 60) {
    sentences.push(
      `${mover.domain} moved the most, ${mover.deltaMinutes > 0 ? "up" : "down"} ${fmtDuration(Math.abs(mover.deltaMinutes))} from last month.`
    );
  }
  for (const intention of intentions) {
    if (
      intention.type === "cap" &&
      intention.limitMinutesPerWeek != null &&
      current.range.start >= intention.startDate
    ) {
      const mondays: string[] = [];
      for (let m = startOfWeek(current.range.start); m <= current.range.end; m = addDays(m, 7)) {
        mondays.push(m);
      }
      const grades = mondays
        .map((m) => gradeWeeklyCapForWeek(intention, sessions, m, today))
        .filter((g) => g.status === "met" || g.status === "missed");
      if (grades.length > 0) {
        const met = grades.filter((g) => g.status === "met").length;
        sentences.push(
          `You kept ${intention.category} under ${(intention.limitMinutesPerWeek / 60).toFixed(0)} hours in ${met} of ${grades.length} completed weeks this month.`
        );
      }
    }
  }
  return sentences;
}

export function weeklyNarrative(current: Summary, previous: Summary, sessions: Session[]): string[] {
  const sentences: string[] = [];
  sentences.push(
    `You spent ${fmtDuration(current.totalMinutes)} online this week, ${changePhrase(current.totalMinutes, previous.totalMinutes)} last week.`
  );
  const days = dailySeries(sessions, current.range);
  const busiest = [...days].sort((a, b) => b.minutes - a.minutes)[0];
  if (busiest && busiest.minutes > 0) {
    sentences.push(`${formatDay(busiest.date)} was the biggest day at ${fmtDuration(busiest.minutes)}.`);
  }
  const mover = topMovers(current, previous, 1)[0];
  if (mover && Math.abs(mover.deltaMinutes) >= 30) {
    sentences.push(
      `${mover.domain} moved the most, ${mover.deltaMinutes > 0 ? "up" : "down"} ${fmtDuration(Math.abs(mover.deltaMinutes))}.`
    );
  }
  return sentences;
}

export function dailyNarrative(
  daySessions: Session[],
  dayTotal: number,
  typicalDay: number,
  range: DateRange
): string[] {
  const sentences: string[] = [];
  const diff = dayTotal - typicalDay;
  const comparison =
    Math.abs(diff) < 15
      ? "about your typical day"
      : diff > 0
        ? `${fmtDuration(diff)} more than your typical day`
        : `${fmtDuration(-diff)} less than your typical day`;
  sentences.push(`On ${formatDay(range.start)} you spent ${fmtDuration(dayTotal)} online, ${comparison}.`);
  const { first, last } = bookends(daySessions);
  if (first && last) {
    sentences.push(
      `The day ran from ${first.start.slice(11, 16)} (${first.domain}) to ${last.start.slice(11, 16)} (${last.domain}).`
    );
  }
  const byCategory = new Map<string, number>();
  for (const s of daySessions) byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + s.minutes);
  const topCat = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topCat) sentences.push(`${topCat[0]} was the biggest part of the day at ${fmtDuration(topCat[1])}.`);
  return sentences;
}
