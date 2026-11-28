import { useState } from "react";
import { DATA_START, INTENTIONS, SESSIONS, TODAY } from "../data/load";
import { dailySeries, summarize, weekdayAverages } from "../lib/aggregate";
import { addDays, formatDay, previousRange, startOfWeek } from "../lib/dates";
import { fmtDelta, fmtDuration } from "../lib/format";
import { weeklyNarrative } from "../lib/narrative";
import { DailyBars, MinuteBars, type BarDatum } from "../components/charts/Bars";
import { IntentionScorecard } from "../components/report/IntentionScorecard";
import { MoversList } from "../components/report/MoversList";
import { PeriodNav } from "../components/report/PeriodNav";
import { usePeriodKeys } from "../lib/use-period-keys";
import { Stat } from "../components/report/Stat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function WeeklyReport() {
  const [weekStart, setWeekStart] = useState("2026-11-23");
  const range = { start: weekStart, end: addDays(weekStart, 6) };
  const prev = previousRange(range);
  const summary = summarize(SESSIONS, range);
  const previous = summarize(SESSIONS, prev);
  const days = dailySeries(SESSIONS, range);
  const busiest = [...days].sort((a, b) => b.minutes - a.minutes)[0];
  const narrative = weeklyNarrative(summary, previous, SESSIONS);

  const typicalRange = { start: addDays(range.end, -83), end: range.end };
  const averages = weekdayAverages(SESSIONS, typicalRange);
  const weekdayData: BarDatum[] = [1, 2, 3, 4, 5, 6, 0].map((dow, i) => ({
    label: DAY_LABELS[i],
    minutes: Math.round(averages[dow].averageMinutes),
    muted: dow === 0 || dow === 6,
    tooltipLabel: `Typical ${DAY_NAMES[i]}`,
  }));

  usePeriodKeys(
    () => setWeekStart(addDays(weekStart, -7)),
    () => setWeekStart(addDays(weekStart, 7)),
    weekStart > startOfWeek(DATA_START),
    weekStart < startOfWeek(TODAY)
  );

  return (
    <div className="flex flex-col gap-6">
      <PeriodNav
        label={`${formatDay(range.start)} to ${formatDay(range.end)}`}
        onPrev={() => setWeekStart(addDays(weekStart, -7))}
        onNext={() => setWeekStart(addDays(weekStart, 7))}
        prevDisabled={weekStart <= startOfWeek(DATA_START)}
        nextDisabled={weekStart >= startOfWeek(TODAY)}
        onLatest={() => setWeekStart(startOfWeek(TODAY))}
        showLatest={weekStart < startOfWeek(TODAY)}
      />

      <Card>
        <CardContent className="text-base leading-relaxed">{narrative.join(" ")}</CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Total"
          value={fmtDuration(summary.totalMinutes)}
          sub={`${fmtDelta(summary.totalMinutes - previous.totalMinutes)} vs last week`}
        />
        <Stat label="Daily average" value={fmtDuration(summary.dailyAverage)} />
        <Stat
          label="Busiest day"
          value={busiest ? fmtDuration(busiest.minutes) : "None"}
          sub={busiest ? formatDay(busiest.date) : undefined}
        />
        <Stat label="Sessions" value={summary.sessionCount.toLocaleString("en-US")} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Day by day</CardTitle>
          </CardHeader>
          <CardContent>
            <DailyBars days={days} height={200} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Typical weekday, last 12 weeks</CardTitle>
          </CardHeader>
          <CardContent>
            <MinuteBars data={weekdayData} height={200} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top movers vs last week</CardTitle>
          </CardHeader>
          <CardContent>
            <MoversList current={summary} previous={previous} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Intention pace</CardTitle>
          </CardHeader>
          <CardContent>
            <IntentionScorecard intentions={INTENTIONS} sessions={SESSIONS} range={range} today={TODAY} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
