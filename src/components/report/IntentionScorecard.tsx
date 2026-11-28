import {
  dailySeries,
  gradeIntention,
  gradeWeeklyCapForWeek,
  inRange,
  totalMinutes,
  type Intention,
  type IntentionGrade,
  type Session,
} from "../../lib/aggregate";
import { addDays, diffDays, endOfWeek, rangeForQuarter, startOfWeek, type DateRange } from "../../lib/dates";
import { StatusBadge } from "./StatusBadge";

interface Row {
  key: string;
  label: string;
  grade: IntentionGrade;
}

/** Grades every intention that touches the given period. */
export function scorecardRows(
  intentions: Intention[],
  sessions: Session[],
  range: DateRange,
  today: string
): Row[] {
  const rows: Row[] = [];
  for (const intention of intentions) {
    if (intention.type === "cap" && intention.limitMinutesPerWeek != null) {
      if (diffDays(range.start, range.end) > 40) {
        // Long periods (quarter, year): collapse the weekly grades into one
        // summary row instead of a dozen near-identical lines.
        const grades = [];
        for (let monday = startOfWeek(range.start); monday <= range.end; monday = addDays(monday, 7)) {
          grades.push(gradeWeeklyCapForWeek(intention, sessions, monday, today));
        }
        const completed = grades.filter((g) => g.status === "met" || g.status === "missed");
        if (completed.length > 0) {
          const met = completed.filter((g) => g.status === "met").length;
          rows.push({
            key: intention.id,
            label: intention.label,
            grade: {
              intention,
              status: met > completed.length / 2 ? "met" : "missed",
              periodLabel: `${range.start} to ${range.end}`,
              actualMinutes: completed.reduce((sum, g) => sum + g.actualMinutes, 0),
              targetMinutes: intention.limitMinutesPerWeek,
              detail: `Kept under ${(intention.limitMinutesPerWeek / 60).toFixed(0)} hours in ${met} of ${completed.length} completed weeks in this period.`,
            },
          });
        }
        continue;
      }
      for (let monday = startOfWeek(range.start); monday <= range.end; monday = addDays(monday, 7)) {
        const grade = gradeWeeklyCapForWeek(intention, sessions, monday, today);
        const baseline = endOfWeek(monday) < intention.startDate;
        rows.push({
          key: `${intention.id}-${monday}`,
          label: baseline ? `${grade.periodLabel} (before the intention)` : grade.periodLabel,
          grade,
        });
      }
    } else if (intention.type === "cap" && intention.limitMinutesPerDay != null) {
      const start = intention.startDate > range.start ? intention.startDate : range.start;
      const end = range.end < today ? range.end : today;
      if (start <= end) {
        const limit = intention.limitMinutesPerDay;
        const scoped = inRange(sessions, { start, end }).filter((s) => s.category === intention.category);
        const days = diffDays(start, end) + 1;
        const actual = totalMinutes(scoped);
        const avg = actual / days;
        const daysOver = dailySeries(scoped, { start, end }).filter((d) => d.minutes > limit).length;
        const complete = range.end < today;
        rows.push({
          key: intention.id,
          label: intention.label,
          grade: {
            intention,
            status: complete ? (avg <= limit ? "met" : "missed") : avg <= limit ? "on-track" : "at-risk",
            periodLabel: `${start} to ${end}`,
            actualMinutes: actual,
            targetMinutes: limit,
            detail: `Averaging ${Math.round(avg)} min/day against a ${limit} min/day limit; ${daysOver} of ${days} days over.`,
          },
        });
      }
    } else if (intention.type === "increase") {
      const quarter = rangeForQuarter(intention.startDate);
      if (range.start <= quarter.end && range.end >= quarter.start) {
        const asOf = range.end < today ? range.end : today;
        if (asOf >= intention.startDate) {
          rows.push({
            key: intention.id,
            label: intention.label,
            grade: gradeIntention(intention, sessions, asOf),
          });
        }
      }
    }
  }
  return rows;
}

export function IntentionScorecard({
  intentions,
  sessions,
  range,
  today,
}: {
  intentions: Intention[];
  sessions: Session[];
  range: DateRange;
  today: string;
}) {
  const rows = scorecardRows(intentions, sessions, range, today);
  if (rows.length === 0) return <p className="text-muted-foreground text-sm">No intentions cover this period.</p>;
  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">No intentions to grade in this period.</p>;
  }
  return (
    <ul className="flex flex-col divide-y">
      {rows.map((row) => (
        <li key={row.key} className="flex items-start gap-3 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">
              {row.grade.intention.label}
              <span className="text-muted-foreground font-normal"> · {row.label}</span>
            </div>
            <div className="text-muted-foreground text-sm">{row.grade.detail}</div>
          </div>
          <StatusBadge status={row.grade.status} />
        </li>
      ))}
    </ul>
  );
}
