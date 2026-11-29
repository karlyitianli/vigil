import { useState } from "react";
import { DATA_END, DATA_START, INTENTIONS, SESSIONS, TODAY } from "../data/load";
import { bookends, hourlyTotals, inRange, medianDailyTotal, summarize } from "../lib/aggregate";
import { addDays, formatDay, rangeForDay, rangeForWeek } from "../lib/dates";
import { fmtDelta, fmtDuration } from "../lib/format";
import { dailyNarrative } from "../lib/narrative";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { SessionTimeline } from "../components/charts/SessionTimeline";
import { IntentionScorecard } from "../components/report/IntentionScorecard";
import { PeriodNav } from "../components/report/PeriodNav";
import { usePeriodKeys } from "../lib/use-period-keys";
import { Stat } from "../components/report/Stat";
import { WeekStrip } from "../components/report/WeekStrip";
import { TopSites } from "../components/report/TopSites";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function DailyReport({ onSelectSite }: { onSelectSite: (domain: string) => void }) {
  const [date, setDate] = useState(TODAY);
  const range = rangeForDay(date);
  const daySessions = inRange(SESSIONS, range);
  const summary = summarize(SESSIONS, range);
  const typical = medianDailyTotal(SESSIONS, { start: addDays(date, -28), end: addDays(date, -1) });
  const narrative = dailyNarrative(daySessions, summary.totalMinutes, typical, range);
  const { first, last } = bookends(daySessions);
  const hours = hourlyTotals(daySessions);
  const peakHour = hours.indexOf(Math.max(...hours));

  usePeriodKeys(
    () => setDate(addDays(date, -1)),
    () => setDate(addDays(date, 1)),
    date > DATA_START,
    date < DATA_END
  );

  return (
    <div className="flex flex-col gap-6">
      <PeriodNav
        label={formatDay(date)}
        onPrev={() => setDate(addDays(date, -1))}
        onNext={() => setDate(addDays(date, 1))}
        prevDisabled={date <= DATA_START}
        nextDisabled={date >= DATA_END}
        onLatest={() => setDate(DATA_END)}
        showLatest={date < DATA_END}
      />

      <Card>
        <CardContent className="text-base leading-relaxed">{narrative.join(" ")}</CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Total"
          value={fmtDuration(summary.totalMinutes)}
          sub={`${fmtDelta(summary.totalMinutes - typical)} vs a typical day`}
        />
        <Stat label="Sessions" value={String(summary.sessionCount)} />
        <Stat
          label="Peak hour"
          value={`${String(peakHour).padStart(2, "0")}:00`}
          sub={fmtDuration(hours[peakHour])}
        />
        <Stat
          label="Day span"
          value={first && last ? `${first.start.slice(11, 16)} to ${last.start.slice(11, 16)}` : "None"}
          sub={first ? `first ${first.domain}, last ${last?.domain}` : undefined}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">This week</CardTitle>
        </CardHeader>
        <CardContent>
          <WeekStrip sessions={SESSIONS} date={date} onSelect={setDate} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Intention pace</CardTitle>
        </CardHeader>
        <CardContent>
          <IntentionScorecard intentions={INTENTIONS} sessions={SESSIONS} range={rangeForWeek(date)} today={date} />
          <p className="text-muted-foreground mt-2 text-xs">
            Pace for the week containing this day, graded as of this day.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Session timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <SessionTimeline sessions={daySessions} />
          <p className="text-muted-foreground mt-2 text-xs">
            Each block is a session, colored by category. Hover a block for the site and length.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top sites</CardTitle>
          </CardHeader>
          <CardContent>
            <TopSites summary={summary} onSelect={onSelectSite} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Category mix</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryDonut categories={summary.byCategory} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
