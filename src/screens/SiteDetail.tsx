import { ArrowLeft } from "lucide-react";
import { SESSIONS, TODAY } from "../data/load";
import { dailySeries, hourlyTotals, monthlySeries, siteStats } from "../lib/aggregate";
import { addDays, formatDay } from "../lib/dates";
import { fmtDuration, fmtPct } from "../lib/format";
import { DailyBars, MinuteBars, type BarDatum } from "../components/charts/Bars";
import { Stat } from "../components/report/Stat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function SiteDetail({ domain, onBack }: { domain: string; onBack: () => void }) {
  const stats = siteStats(SESSIONS, domain);
  const mine = SESSIONS.filter((s) => s.domain === domain);
  const months = monthlySeries(mine, { start: "2025-12-01", end: "2026-11-30" });
  const monthBars: BarDatum[] = months.map((m) => ({
    label: `${MONTH_SHORT[Number(m.month.slice(5, 7)) - 1]} ${m.month.slice(2, 4)}`,
    minutes: m.minutes,
    tooltipLabel: m.month,
  }));
  const hours = hourlyTotals(mine);
  const hourBars: BarDatum[] = hours.map((minutes, h) => ({
    label: String(h).padStart(2, "0"),
    minutes,
    tooltipLabel: `${String(h).padStart(2, "0")}:00`,
  }));
  const last30 = dailySeries(mine, { start: addDays(TODAY, -29), end: TODAY });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <h2 className="text-xl font-semibold">{domain}</h2>
        <Badge variant="secondary">{stats.category}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Total time"
          value={fmtDuration(stats.totalMinutes)}
          sub={`${fmtPct(stats.shareOfAll)} of all tracked time`}
        />
        <Stat
          label="Sessions"
          value={stats.sessionCount.toLocaleString("en-US")}
          sub={`across ${stats.activeDays} active days`}
        />
        <Stat
          label="Typical session"
          value={fmtDuration(stats.medianSessionMinutes)}
          sub={stats.longestSession ? `longest ${fmtDuration(stats.longestSession.minutes)}` : undefined}
        />
        <Stat
          label="First to last seen"
          value={stats.firstSeen ? formatDay(stats.firstSeen).split(", ").slice(1).join(", ") : "None"}
          sub={stats.lastSeen ? `last ${formatDay(stats.lastSeen)}` : undefined}
        />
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
            <CardTitle className="text-lg">Time of day</CardTitle>
          </CardHeader>
          <CardContent>
            <MinuteBars data={hourBars} height={200} />
            <p className="text-muted-foreground mt-2 text-xs">All sessions across the year, by start hour.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Last 30 days</CardTitle>
        </CardHeader>
        <CardContent>
          <DailyBars days={last30} height={180} />
        </CardContent>
      </Card>
    </div>
  );
}
