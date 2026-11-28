import type { ReactNode } from "react";
import { DATA_END, DATA_START, INTENTIONS, SESSIONS, TODAY } from "../data/load";
import {
  bookends,
  dailySeries,
  gradeIntention,
  gradeWeeklyCapForWeek,
  hourlyTotals,
  inRange,
  medianDailyTotal,
  monthlySeries,
  summarize,
  topMovers,
  type IntentionStatus,
  type Summary,
} from "../lib/aggregate";
import {
  addDays,
  formatDay,
  formatRange,
  previousRange,
  rangeForDay,
  rangeForMonth,
  rangeForQuarter,
  rangeForWeek,
  type DateRange,
} from "../lib/dates";
import { fmtDelta, fmtDeltaPct, fmtDuration, fmtPct } from "../lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function StatusBadge({ status }: { status: IntentionStatus }) {
  const variant = status === "met" || status === "on-track" ? "default" : status === "missed" ? "destructive" : status === "at-risk" ? "secondary" : "outline";
  return <Badge variant={variant}>{status}</Badge>;
}

function DomainTable({ summary, limit = 10 }: { summary: Summary; limit?: number }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Site</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Time</TableHead>
          <TableHead className="text-right">Sessions</TableHead>
          <TableHead className="text-right">Share</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {summary.byDomain.slice(0, limit).map((d) => (
          <TableRow key={d.domain}>
            <TableCell className="font-medium">{d.domain}</TableCell>
            <TableCell>{d.category}</TableCell>
            <TableCell className="text-right">{fmtDuration(d.minutes)}</TableCell>
            <TableCell className="text-right">{d.sessions}</TableCell>
            <TableCell className="text-right">{fmtPct(d.share)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CategoryTable({ summary }: { summary: Summary }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Time</TableHead>
          <TableHead className="text-right">Sessions</TableHead>
          <TableHead className="text-right">Share</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {summary.byCategory.map((c) => (
          <TableRow key={c.category}>
            <TableCell className="font-medium">{c.category}</TableCell>
            <TableCell className="text-right">{fmtDuration(c.minutes)}</TableCell>
            <TableCell className="text-right">{c.sessions}</TableCell>
            <TableCell className="text-right">{fmtPct(c.share)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function MoversTable({ current, previous }: { current: Summary; previous: Summary }) {
  const movers = topMovers(current, previous, 5);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Top movers</TableHead>
          <TableHead className="text-right">Now</TableHead>
          <TableHead className="text-right">Before</TableHead>
          <TableHead className="text-right">Change</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {movers.map((m) => (
          <TableRow key={m.domain}>
            <TableCell className="font-medium">{m.domain}</TableCell>
            <TableCell className="text-right">{fmtDuration(m.currentMinutes)}</TableCell>
            <TableCell className="text-right">{fmtDuration(m.previousMinutes)}</TableCell>
            <TableCell className="text-right">
              {fmtDelta(m.deltaMinutes)} ({fmtDeltaPct(m.deltaPct)})
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ReportSection({
  title,
  range,
  children,
}: {
  title: string;
  range: DateRange;
  children?: ReactNode;
}) {
  const summary = summarize(SESSIONS, range);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {title} <span className="text-muted-foreground font-normal">· {formatRange(range)}</span>
        </CardTitle>
        <CardDescription>
          Total {fmtDuration(summary.totalMinutes)} · {summary.sessionCount} sessions ·{" "}
          {fmtDuration(summary.dailyAverage)} per day · {summary.activeDays} active days
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {children}
        <DomainTable summary={summary} />
        <CategoryTable summary={summary} />
      </CardContent>
    </Card>
  );
}

export function DataDebug() {
  const yesterday = addDays(TODAY, -1);
  const lastWeek = rangeForWeek(yesterday);
  const month = rangeForMonth(TODAY);
  const prevMonth = rangeForMonth(addDays(month.start, -1));
  const quarterToDate: DateRange = { start: rangeForQuarter(TODAY).start, end: TODAY };
  const yearRange: DateRange = { start: DATA_START, end: DATA_END };

  const daySessions = inRange(SESSIONS, rangeForDay(yesterday));
  const { first, last } = bookends(daySessions);
  const typical = medianDailyTotal(SESSIONS, { start: addDays(yesterday, -28), end: addDays(yesterday, -1) });
  const dayTotal = summarize(SESSIONS, rangeForDay(yesterday)).totalMinutes;
  const hours = hourlyTotals(daySessions);
  const peakHour = hours.indexOf(Math.max(...hours));

  const social = INTENTIONS.find((i) => i.id === "social-cap-2026-03")!;
  const scorecardWeeks = ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"].map((monday) =>
    gradeWeeklyCapForWeek(social, SESSIONS, monday, TODAY)
  );

  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted-foreground text-sm">
        Every number the report views will show, computed by the aggregation library from the
        synthetic dataset (reference day: {formatDay(TODAY)}). If a number is wrong, it is visible
        here before a chart can hide it.
      </p>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Intentions, graded as of {formatDay(TODAY)}</CardTitle>
          <CardDescription>
            Weekly pace on the first day of a week is noisy by construction; completed weeks are
            graded met or missed.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Intention</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {INTENTIONS.map((intention) => {
                const grade = gradeIntention(intention, SESSIONS, TODAY);
                return (
                  <TableRow key={intention.id}>
                    <TableCell className="font-medium">{intention.label}</TableCell>
                    <TableCell>{grade.periodLabel}</TableCell>
                    <TableCell>
                      <StatusBadge status={grade.status} />
                    </TableCell>
                    <TableCell className="whitespace-normal">{grade.detail}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Social scorecard, recent completed weeks</TableHead>
                <TableHead className="text-right">Actual</TableHead>
                <TableHead className="text-right">Limit</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scorecardWeeks.map((g) => (
                <TableRow key={g.periodLabel}>
                  <TableCell className="font-medium">{g.periodLabel}</TableCell>
                  <TableCell className="text-right">{fmtDuration(g.actualMinutes)}</TableCell>
                  <TableCell className="text-right">{fmtDuration(g.targetMinutes ?? 0)}</TableCell>
                  <TableCell>
                    <StatusBadge status={g.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ReportSection title="Dashboard (today)" range={rangeForDay(TODAY)} />

      <ReportSection title="Daily report" range={rangeForDay(yesterday)}>
        <p className="text-sm">
          Total {fmtDuration(dayTotal)} vs a typical day of {fmtDuration(typical)}. First session{" "}
          {first ? `${first.start.slice(11, 16)} (${first.domain})` : "none"}, last session{" "}
          {last ? `${last.start.slice(11, 16)} (${last.domain})` : "none"}. Peak hour{" "}
          {String(peakHour).padStart(2, "0")}:00 with {fmtDuration(hours[peakHour])}.
        </p>
      </ReportSection>

      <ReportSection title="Weekly report" range={lastWeek}>
        <MoversTable current={summarize(SESSIONS, lastWeek)} previous={summarize(SESSIONS, previousRange(lastWeek))} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Day</TableHead>
              <TableHead className="text-right">Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dailySeries(SESSIONS, lastWeek).map((d) => (
              <TableRow key={d.date}>
                <TableCell className="font-medium">{formatDay(d.date)}</TableCell>
                <TableCell className="text-right">{fmtDuration(d.minutes)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ReportSection>

      <ReportSection title="Monthly report" range={month}>
        <MoversTable current={summarize(SESSIONS, month)} previous={summarize(SESSIONS, prevMonth)} />
      </ReportSection>

      <ReportSection title="Quarterly report (Q4 to date)" range={quarterToDate}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {monthlySeries(SESSIONS, quarterToDate).map((m) => (
              <TableRow key={m.month}>
                <TableCell className="font-medium">{m.month}</TableCell>
                <TableCell className="text-right">{fmtDuration(m.minutes)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ReportSection>

      <ReportSection title="Annual report" range={yearRange}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {monthlySeries(SESSIONS, yearRange).map((m) => (
              <TableRow key={m.month}>
                <TableCell className="font-medium">{m.month}</TableCell>
                <TableCell className="text-right">{fmtDuration(m.minutes)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ReportSection>
    </div>
  );
}
