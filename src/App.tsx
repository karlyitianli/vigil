import { useEffect, useMemo, useRef, useState } from "react";

import PeriodSelector from "@/components/newtab/PeriodSelector";
import Candle from "@/components/newtab/Candle";
import TimeCard from "@/components/newtab/TimeCard";
import TopSites from "@/components/newtab/TopSites";
import TasksCard from "@/components/newtab/TasksCard";
import {
  loadDataset,
  pathsFromTracker,
  readTrackedMinutes,
  visitsFromTracker,
  type Dataset,
} from "@/data/load";
import { summarize } from "@/lib/aggregate";
import {
  rangeForDay,
  rangeForMonth,
  rangeForQuarter,
  rangeForWeek,
  rangeForYear,
} from "@/lib/dates";
import { eachDay } from "@/lib/dates";

export type PeriodId = "today" | "week" | "month" | "quarter" | "year";

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [period, setPeriod] = useState<PeriodId>("today");
  // The bottom carousel pages between exactly two views (Karl, Dec 15).
  const [view, setView] = useState<"timer" | "tasks">("timer");

  // One read at startup picks the data source: the extension serves the
  // tracker's real sessions, the web keeps the sample fixtures.
  useEffect(() => {
    let alive = true;
    loadDataset()
      // One retry: a site deploy swaps the asset set for a moment and a
      // failed first load used to leave the dashboard blank.
      .catch(() => new Promise((resolve) => setTimeout(resolve, 1000)).then(loadDataset))
      .then((loaded) => {
        if (alive) setData(loaded);
      })
      .catch(() => {
        // Both attempts failed; the empty state is at least not a fake page.
      });
    return () => {
      alive = false;
    };
  }, []);

  const today = data?.today ?? null;
  const periods = useMemo(() => {
    if (!today) return null;
    return [
      { id: "today" as const, label: "Today", range: rangeForDay(today) },
      { id: "week" as const, label: "Week", range: rangeForWeek(today) },
      { id: "month" as const, label: "Month", range: rangeForMonth(today) },
      {
        id: "quarter" as const,
        label: "Quarter",
        range: rangeForQuarter(today),
      },
      { id: "year" as const, label: "Year", range: rangeForYear(today) },
    ];
  }, [today]);

  const active = periods?.find((p) => p.id === period) ?? periods?.[0] ?? null;
  const summary = useMemo(() => {
    if (!data || !active) return null;
    // The tracker buckets visits and paths per day, so both scope to the
    // selected period; the fixtures have no buckets and keep their static data.
    const days = eachDay(active.range);
    const visits =
      data.rawVisits !== undefined
        ? visitsFromTracker(data.rawVisits, new Set(days))
        : data.visitsByDomain;
    const paths =
      data.rawPaths !== undefined
        ? pathsFromTracker(data.rawPaths, new Set(days))
        : data.pathsByDomain;
    return summarize(data.sessions, active.range, paths, visits);
  }, [data, active]);

  // In the extension every clock reads the tracker live: each period's
  // base carries today's tracked minutes and all five accrue from the same
  // focus gate (the tracker does not count the dashboard itself), so they
  // tick together while you are elsewhere and freeze together here.
  const isExtension = data?.source === "extension";
  const [liveMinutes, setLiveMinutes] = useState<number | null>(null);
  const [liveAsOfMs, setLiveAsOfMs] = useState<number | null>(null);
  const lastLiveRef = useRef<number | null>(null);
  // Today's minutes inside the same snapshot the summaries come from, so
  // every period can carry the minutes tracked since that snapshot and the
  // clocks stay in lockstep (Week minus Today = the days before today).
  const todaySnapshotMinutes = useMemo(
    () =>
      data && today
        ? summarize(data.sessions, rangeForDay(today)).totalMinutes
        : 0,
    [data, today],
  );
  useEffect(() => {
    if (!isExtension || !today) {
      setLiveMinutes(null);
      setLiveAsOfMs(null);
      lastLiveRef.current = null;
      return;
    }
    let alive = true;
    const poll = () => {
      readTrackedMinutes(today).then((minutes) => {
        if (!alive || minutes === null) return;
        // Re-anchor only when the stored value changed: the new total
        // already includes everything up to now, so the clock's local
        // accrual restarts from this read instead of double-counting.
        if (lastLiveRef.current !== minutes) {
          lastLiveRef.current = minutes;
          setLiveMinutes(minutes);
          setLiveAsOfMs(Date.now());
        }
      });
    };
    poll();
    const id = window.setInterval(poll, 1000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [isExtension, today]);

  // Keyboard pagination (Karl, Dec 15): ArrowLeft/f goes to the previous
  // page, ArrowRight/j to the next. Skipped while typing in any editable
  // surface so arrows keep their caret behavior and letters stay letters.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "f") setView("timer");
      else if (event.key === "ArrowRight" || event.key === "j") setView("tasks");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!data || !active || !summary) {
    return <main className="min-h-screen bg-white" />;
  }

  const minutes =
    isExtension && liveMinutes !== null
      ? period === "today"
        ? liveMinutes
        : summary.totalMinutes + (liveMinutes - todaySnapshotMinutes)
      : summary.totalMinutes;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-[1024px] flex-col gap-6 px-5 pb-5 pt-14 md:px-14 lg:px-5">
        <Candle />
        <PeriodSelector
          periods={periods!.map(({ id, label }) => ({ id, label }))}
          value={period}
          onChange={(id: string) => setPeriod(id as PeriodId)}
        />
        {view === "tasks" ? <TasksCard /> : <TimeCard
          minutes={minutes}
          showDays={period !== "today"}
          resetAtMidnight={period === "today"}
          live={isExtension}
          asOfMs={liveAsOfMs ?? undefined}
        />}
        <div className="flex items-center justify-center gap-2">
          <CarouselDot
            active={view === "timer"}
            label="Timer page"
            onClick={() => setView("timer")}
          />
          <CarouselDot
            active={view === "tasks"}
            label="Tasks page"
            onClick={() => setView("tasks")}
          />
        </div>
        {view === "timer" ? (
          <>
            <h2 className="text-[18px] font-medium leading-[18px] text-foreground">
              Top sites
            </h2>
            <TopSites rollups={summary.byDomain} />
          </>
        ) : null}
      </div>
    </main>
  );
}

function CarouselDot({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`h-2 w-2 cursor-pointer rounded-full transition-colors ${
        active ? "bg-foreground/50" : "bg-muted hover:bg-muted-foreground/40"
      }`}
    />
  );
}
