import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import PeriodSelector from "@/components/newtab/PeriodSelector";
import TimeCard from "@/components/newtab/TimeCard";
import TopSites from "@/components/newtab/TopSites";
import TopNav, { type Destination } from "@/components/shell/TopNav";
import ShortcutsModal from "@/components/shell/ShortcutsModal";
import BlockedView from "@/components/blocked/BlockedView";
import IntentView from "@/components/blocked/IntentView";

// Notes and About are code-split out of the initial bundle: Time is the
// default destination, so its first load should not carry the notes
// editor, calendar, and about page. Each chunk loads on first visit.
const NotesView = lazy(() => import("@/components/notes/NotesView"));
const AboutView = lazy(() => import("@/components/about/AboutView"));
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
import { watchPendingPassEnds } from "@/lib/intent";

export type PeriodId = "today" | "week" | "month" | "quarter" | "year";

export type Theme = "dark" | "light";

/** Persisted theme choice. Dark is the default for new visitors; the
    candle in the nav toggles. The inline script in index.html reads
    the same key before first paint, so reloads do not flash. */
export const THEME_STORAGE_KEY = "vigil.theme.v1";

function initialTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [period, setPeriod] = useState<PeriodId>("today");
  // Top-level destinations from the Dec 22 frames: Time, Notes, About.
  // Hash routing keeps each view linkable and screenshot-able.
  const [destination, setDestination] = useState<Destination>(() =>
    destinationFromHash(),
  );
  // Simple block flow route, outside the nav destinations:
  // #blocked?domain=mail.google.com.
  const [flowRoute, setFlowRoute] = useState(() => flowRouteFromHash());
  // End early queues a Notes update in chrome.storage.local because
  // the worker cannot write extension localStorage. Every extension
  // page applies it, including the block page End lands on and an
  // already-open Notes dashboard. Web demo storage watch is a no-op.
  useEffect(() => watchPendingPassEnds(), []);
  useEffect(() => {
    const onHash = () => {
      setDestination(destinationFromHash());
      setFlowRoute(flowRouteFromHash());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [theme, setTheme] = useState<Theme>(() => initialTheme());
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage can be unavailable (private mode); the toggle still works
      // for the session, it just does not persist.
    }
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#101012" : "#FFFFFF");
  }, [theme]);
  const toggleTheme = () =>
    setTheme((current) => (current === "dark" ? "light" : "dark"));

  // Keyboard shortcuts dialog: the question icon in Notes opens it,
  // Cmd+/ or Ctrl+/ toggles it from anywhere in the app, including
  // while editing, so the slash never lands in the text.
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "/") {
        event.preventDefault();
        setShortcutsOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const goTo = (next: Destination) => {
    setDestination(next);
    window.location.hash = next;
  };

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

  const shell = (children: ReactNode) => (
    <div className="min-h-screen bg-background text-foreground">
      <TopNav
        value={destination}
        onChange={goTo}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <main>{children}</main>
      {shortcutsOpen ? (
        <ShortcutsModal onClose={() => setShortcutsOpen(false)} />
      ) : null}
    </div>
  );

  // Fallback matches the Time loading placeholder height, so the shell
  // does not jump while a destination chunk loads.
  const destinationFallback = <div className="min-h-[calc(100vh-72px)]" />;
  if (flowRoute?.kind === "blocked")
    return (
      <BlockedView
        key={flowRoute.domain}
        domain={flowRoute.domain}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  if (flowRoute?.kind === "intent")
    return (
      <IntentView
        key={flowRoute.domain}
        domain={flowRoute.domain}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  if (destination === "notes")
    return shell(
      <Suspense fallback={destinationFallback}>
        <NotesView onOpenShortcuts={() => setShortcutsOpen(true)} />
      </Suspense>,
    );
  if (destination === "about")
    return shell(
      <Suspense fallback={destinationFallback}>
        <AboutView />
      </Suspense>,
    );

  if (!data || !active || !summary) {
    return shell(<div className="min-h-[calc(100vh-72px)]" />);
  }

  const minutes =
    isExtension && liveMinutes !== null
      ? period === "today"
        ? liveMinutes
        : summary.totalMinutes + (liveMinutes - todaySnapshotMinutes)
      : summary.totalMinutes;

  return shell(
    <div className="mx-auto flex w-full max-w-[1024px] flex-col gap-4 px-5 pb-16 pt-5 md:px-14 lg:px-5">
      <h1 className="sr-only">Screen time</h1>
      <PeriodSelector
        periods={periods!.map(({ id, label }) => ({ id, label }))}
        value={period}
        onChange={(id: string) => setPeriod(id as PeriodId)}
      />
      <TimeCard
        minutes={minutes}
        showDays={period !== "today"}
        resetAtMidnight={period === "today"}
        live={isExtension}
        asOfMs={liveAsOfMs ?? undefined}
      />
      <h2 className="mt-2 text-[18px] font-medium leading-[18px] text-foreground">
        Top sites
      </h2>
      <TopSites rollups={summary.byDomain} />
    </div>,
  );
}

function destinationFromHash(): Destination {
  const hash = window.location.hash.replace(/^#\/?/, "");
  return hash === "notes" || hash === "about" ? hash : "time";
}

function flowRouteFromHash(): {
  kind: "blocked" | "intent";
  domain: string;
} | null {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [path, query] = hash.split("?");
  if (path !== "blocked" && path !== "intent") return null;
  const params = new URLSearchParams(query ?? "");
  const domain = params.get("domain") ?? "";
  return { kind: path, domain };
}
