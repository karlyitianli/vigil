import { DOMAINS, INTENTIONS, SESSIONS, TODAY } from "../data/load";
import { dailySeries, monthlySeries, siteStats, summarize } from "../lib/aggregate";
import { formatDay, type DateRange } from "../lib/dates";
import { fmtDuration } from "../lib/format";
import { annualNarrative } from "../lib/narrative";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { MonthlyArea } from "../components/charts/MonthlyArea";
import { IntentionScorecard } from "../components/report/IntentionScorecard";
import { Stat } from "../components/report/Stat";
import { TopSites } from "../components/report/TopSites";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const RANGE: DateRange = { start: "2025-12-01", end: "2026-11-30" };

export function AnnualReport({ onSelectSite }: { onSelectSite: (domain: string) => void }) {
  const summary = summarize(SESSIONS, RANGE);
  const narrative = annualNarrative(summary, SESSIONS, INTENTIONS, TODAY);
  const months = monthlySeries(SESSIONS, RANGE);
  const busiestMonth = [...months].sort((a, b) => b.minutes - a.minutes)[0];
  const days = dailySeries(SESSIONS, RANGE);
  const busiestDay = [...days].sort((a, b) => b.minutes - a.minutes)[0];
  const longest = SESSIONS.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  const mostSessions = DOMAINS.map((d) => siteStats(SESSIONS, d.domain)).sort(
    (a, b) => b.sessionCount - a.sessionCount
  )[0];
  const quietestMonth = [...months].sort((a, b) => a.minutes - b.minutes)[0];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">The year in review · December 2025 to November 2026</h2>

      <Card>
        <CardContent className="text-base leading-relaxed">{narrative.join(" ")}</CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Total"
          value={fmtDuration(summary.totalMinutes)}
          sub={`about ${Math.round(summary.totalMinutes / 1440)} full days`}
        />
        <Stat label="Daily average" value={fmtDuration(summary.dailyAverage)} />
        <Stat
          label="Busiest month"
          value={busiestMonth ? fmtDuration(busiestMonth.minutes) : "None"}
          sub={busiestMonth ? busiestMonth.month : undefined}
        />
        <Stat label="Sessions" value={summary.sessionCount.toLocaleString("en-US")} sub={`across ${summary.activeDays} active days`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">The year's shape</CardTitle>
        </CardHeader>
        <CardContent>
          <MonthlyArea months={months} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top sites of the year</CardTitle>
          </CardHeader>
          <CardContent>
            <TopSites summary={summary} limit={10} onSelect={onSelectSite} />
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

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Biggest day"
          value={busiestDay ? fmtDuration(busiestDay.minutes) : "None"}
          sub={busiestDay ? formatDay(busiestDay.date) : undefined}
        />
        <Stat
          label="Longest session"
          value={fmtDuration(longest.minutes)}
          sub={`${longest.domain}, ${formatDay(longest.start.slice(0, 10))}`}
        />
        <Stat
          label="Most sessions"
          value={mostSessions.domain}
          sub={`${mostSessions.sessionCount.toLocaleString("en-US")} sessions`}
        />
        <Stat
          label="Quietest month"
          value={quietestMonth ? fmtDuration(quietestMonth.minutes) : "None"}
          sub={quietestMonth ? quietestMonth.month : undefined}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Intention results</CardTitle>
        </CardHeader>
        <CardContent>
          <IntentionScorecard intentions={INTENTIONS} sessions={SESSIONS} range={RANGE} today={TODAY} />
        </CardContent>
      </Card>
    </div>
  );
}
