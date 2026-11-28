import { useState } from "react";
import { DATA_END, DATA_START, INTENTIONS, SESSIONS, TODAY } from "../data/load";
import { dailySeries, monthlySeries, summarize } from "../lib/aggregate";
import { formatRange, rangeForQuarter, type DateRange } from "../lib/dates";
import { fmtDuration } from "../lib/format";
import { MinuteBars, type BarDatum } from "../components/charts/Bars";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { CategoryDrift } from "../components/charts/CategoryDrift";
import { Heatmap } from "../components/charts/Heatmap";
import { IntentionScorecard } from "../components/report/IntentionScorecard";
import { PeriodNav } from "../components/report/PeriodNav";
import { usePeriodKeys } from "../lib/use-period-keys";
import { Stat } from "../components/report/Stat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const QUARTERS = ["2025-Q4", "2026-Q1", "2026-Q2", "2026-Q3", "2026-Q4"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function quarterRange(key: string): DateRange {
  const [y, q] = key.split("-Q").map(Number);
  const full = rangeForQuarter(`${y}-${String((q - 1) * 3 + 1).padStart(2, "0")}-15`);
  return {
    start: full.start < DATA_START ? DATA_START : full.start,
    end: full.end > DATA_END ? DATA_END : full.end,
  };
}

export function QuarterlyReport() {
  const [quarter, setQuarter] = useState("2026-Q4");
  const index = QUARTERS.indexOf(quarter);
  const range = quarterRange(quarter);
  const summary = summarize(SESSIONS, range);
  const months = monthlySeries(SESSIONS, range);
  const busiestMonth = [...months].sort((a, b) => b.minutes - a.minutes)[0];
  const monthBars: BarDatum[] = months.map((m) => ({
    label: `${MONTH_SHORT[Number(m.month.slice(5, 7)) - 1]} ${m.month.slice(2, 4)}`,
    minutes: m.minutes,
    tooltipLabel: m.month,
  }));

  usePeriodKeys(
    () => setQuarter(QUARTERS[index - 1]),
    () => setQuarter(QUARTERS[index + 1]),
    index > 0,
    index < QUARTERS.length - 1
  );

  return (
    <div className="flex flex-col gap-6">
      <PeriodNav
        label={`${quarter.replace("-", " ")} · ${formatRange(range)}`}
        onPrev={() => setQuarter(QUARTERS[index - 1])}
        onNext={() => setQuarter(QUARTERS[index + 1])}
        prevDisabled={index <= 0}
        nextDisabled={index >= QUARTERS.length - 1}
        onLatest={() => setQuarter(QUARTERS[QUARTERS.length - 1])}
        showLatest={index < QUARTERS.length - 1}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total" value={fmtDuration(summary.totalMinutes)} />
        <Stat label="Daily average" value={fmtDuration(summary.dailyAverage)} />
        <Stat
          label="Busiest month"
          value={busiestMonth ? fmtDuration(busiestMonth.minutes) : "None"}
          sub={busiestMonth ? busiestMonth.month : undefined}
        />
        <Stat label="Sessions" value={summary.sessionCount.toLocaleString("en-US")} sub={`across ${summary.activeDays} active days`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Monthly trend</CardTitle>
          </CardHeader>
          <CardContent>
            <MinuteBars data={monthBars} height={200} />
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

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Rhythm heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          <Heatmap days={dailySeries(SESSIONS, range)} />
          <p className="text-muted-foreground mt-2 text-xs">One cell per day, darker means more time. Hover for the day's total.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Category drift</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryDrift sessions={SESSIONS} range={range} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Intention results</CardTitle>
        </CardHeader>
        <CardContent>
          <IntentionScorecard intentions={INTENTIONS} sessions={SESSIONS} range={range} today={TODAY} />
        </CardContent>
      </Card>
    </div>
  );
}
