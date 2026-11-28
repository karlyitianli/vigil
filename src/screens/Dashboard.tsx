import { INTENTIONS, SESSIONS, TODAY } from "../data/load";
import { inRange, medianDailyTotal, summarize } from "../lib/aggregate";
import { addDays, formatDay, rangeForDay, rangeForWeek } from "../lib/dates";
import { fmtDelta, fmtDuration } from "../lib/format";
import { CategoryDonut } from "../components/charts/CategoryDonut";
import { SessionTimeline } from "../components/charts/SessionTimeline";
import { IntentionScorecard } from "../components/report/IntentionScorecard";
import { Stat } from "../components/report/Stat";
import { TopSites } from "../components/report/TopSites";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function Dashboard({ onSelectSite }: { onSelectSite: (domain: string) => void }) {
  const range = rangeForDay(TODAY);
  const daySessions = inRange(SESSIONS, range);
  const summary = summarize(SESSIONS, range);
  const typical = medianDailyTotal(SESSIONS, { start: addDays(TODAY, -28), end: addDays(TODAY, -1) });
  const top = summary.byDomain[0];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">{formatDay(TODAY)}</h2>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Total today"
          value={fmtDuration(summary.totalMinutes)}
          sub={`${fmtDelta(summary.totalMinutes - typical)} vs a typical day`}
        />
        <Stat label="Sessions" value={String(summary.sessionCount)} />
        <Stat label="Top site" value={top?.domain ?? "None"} sub={top ? fmtDuration(top.minutes) : undefined} />
        <Stat
          label="Categories"
          value={String(summary.byCategory.length)}
          sub={summary.byCategory[0] ? `${summary.byCategory[0].category} leads` : undefined}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Intention pace</CardTitle>
        </CardHeader>
        <CardContent>
          <IntentionScorecard intentions={INTENTIONS} sessions={SESSIONS} range={rangeForWeek(TODAY)} today={TODAY} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Today so far</CardTitle>
        </CardHeader>
        <CardContent>
          <SessionTimeline sessions={daySessions} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top sites today</CardTitle>
          </CardHeader>
          <CardContent>
            <TopSites summary={summary} limit={5} onSelect={onSelectSite} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Category mix today</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryDonut categories={summary.byCategory} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
