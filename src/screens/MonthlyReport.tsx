import { useState } from "react";
import { DATA_END, DATA_START, INTENTIONS, SESSIONS, TODAY } from "../data/load";
import { dailySeries, summarize } from "../lib/aggregate";
import { addDays, formatDay, rangeForMonth } from "../lib/dates";
import { fmtDuration } from "../lib/format";
import { monthlyNarrative } from "../lib/narrative";
import { DailyBars } from "../components/charts/Bars";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { IntentionScorecard } from "../components/report/IntentionScorecard";
import { MoversList } from "../components/report/MoversList";
import { PeriodNav } from "../components/report/PeriodNav";
import { usePeriodKeys } from "../lib/use-period-keys";
import { Stat } from "../components/report/Stat";
import { TopSites } from "../components/report/TopSites";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function monthLabel(monthKey: string): string {
  return `${MONTH_NAMES[Number(monthKey.slice(5, 7)) - 1]} ${monthKey.slice(0, 4)}`;
}

function shiftMonth(monthKey: string, n: number): string {
  const y = Number(monthKey.slice(0, 4));
  const m = Number(monthKey.slice(5, 7)) + n;
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function MonthlyReport({ onSelectSite }: { onSelectSite: (domain: string) => void }) {
  const [month, setMonth] = useState("2026-11");
  const range = rangeForMonth(`${month}-15`);
  const prevRange = rangeForMonth(addDays(range.start, -1));
  const summary = summarize(SESSIONS, range);
  const previous = summarize(SESSIONS, prevRange);
  const days = dailySeries(SESSIONS, range);
  const busiest = [...days].sort((a, b) => b.minutes - a.minutes)[0];
  const narrative = monthlyNarrative(summary, previous, SESSIONS, INTENTIONS, TODAY);

  usePeriodKeys(
    () => setMonth(shiftMonth(month, -1)),
    () => setMonth(shiftMonth(month, 1)),
    month > DATA_START.slice(0, 7),
    month < DATA_END.slice(0, 7)
  );

  return (
    <div className="flex flex-col gap-6">
      <PeriodNav
        label={monthLabel(month)}
        onPrev={() => setMonth(shiftMonth(month, -1))}
        onNext={() => setMonth(shiftMonth(month, 1))}
        prevDisabled={month <= DATA_START.slice(0, 7)}
        nextDisabled={month >= DATA_END.slice(0, 7)}
        onLatest={() => setMonth(DATA_END.slice(0, 7))}
        showLatest={month < DATA_END.slice(0, 7)}
      />

      <Card>
        <CardContent className="text-base leading-relaxed">{narrative.join(" ")}</CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total" value={fmtDuration(summary.totalMinutes)} sub={`${fmtDuration(previous.totalMinutes)} last month`} />
        <Stat label="Daily average" value={fmtDuration(summary.dailyAverage)} />
        <Stat
          label="Busiest day"
          value={busiest ? fmtDuration(busiest.minutes) : "None"}
          sub={busiest ? formatDay(busiest.date) : undefined}
        />
        <Stat label="Sessions" value={summary.sessionCount.toLocaleString("en-US")} sub={`across ${summary.activeDays} active days`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Day by day</CardTitle>
        </CardHeader>
        <CardContent>
          <DailyBars days={days} />
          <p className="text-muted-foreground mt-2 text-xs">Weekend days are muted.</p>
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
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top movers vs {monthLabel(prevRange.start.slice(0, 7))}</CardTitle>
          </CardHeader>
          <CardContent>
            <MoversList current={summary} previous={previous} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Intention scorecard</CardTitle>
          </CardHeader>
          <CardContent>
            <IntentionScorecard intentions={INTENTIONS} sessions={SESSIONS} range={range} today={TODAY} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
