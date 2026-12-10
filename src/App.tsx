import { useMemo, useState } from "react";

import PeriodSelector from "@/components/newtab/PeriodSelector";
import TimeCard from "@/components/newtab/TimeCard";
import TopSites from "@/components/newtab/TopSites";
import { SESSIONS, TODAY } from "@/data/load";
import { summarize } from "@/lib/aggregate";
import {
  rangeForDay,
  rangeForMonth,
  rangeForQuarter,
  rangeForWeek,
  rangeForYear,
} from "@/lib/dates";

export type PeriodId = "today" | "week" | "month" | "quarter" | "year";

const PERIODS: { id: PeriodId; label: string; range: { start: string; end: string } }[] = [
  { id: "today", label: "Today", range: rangeForDay(TODAY) },
  { id: "week", label: "Week", range: rangeForWeek(TODAY) },
  { id: "month", label: "Month", range: rangeForMonth(TODAY) },
  { id: "quarter", label: "Quarter", range: rangeForQuarter(TODAY) },
  { id: "year", label: "Year", range: rangeForYear(TODAY) },
];

export default function App() {
  const [period, setPeriod] = useState<PeriodId>("today");
  const active = PERIODS.find((p) => p.id === period) ?? PERIODS[0];
  const summary = useMemo(() => summarize(SESSIONS, active.range), [active]);

  return (
    <main className="min-h-screen bg-white font-sans text-[#18181B] antialiased">
      <div className="mx-auto flex max-w-[920px] flex-col px-6 pb-24 pt-12">
        <PeriodSelector
          periods={PERIODS.map(({ id, label }) => ({ id, label }))}
          value={period}
          onChange={(id: string) => setPeriod(id as PeriodId)}
        />
        <TimeCard minutes={summary.totalMinutes} />
        <h2 className="mt-12 text-[24px] font-semibold tracking-[-0.01em]">Top sites</h2>
        <div className="mt-4">
          <TopSites rollups={summary.byDomain} />
        </div>
      </div>
    </main>
  );
}
