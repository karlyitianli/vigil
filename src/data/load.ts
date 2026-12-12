// Loads the synthetic fixtures into typed constants.
//
// The prototype's "today" is the last day in the dataset (Nov 30, 2026),
// so every report has complete, stable data to show. When real tracking
// arrives, this module is the seam: it gets replaced by reads from the
// extension's storage, behind the same Session shape.

import type { DomainPath, Intention, Session } from "../lib/aggregate";
import type { DateKey } from "../lib/dates";
import domainPathsJson from "./domainPaths.json";
import domainsJson from "./domains.json";
import intentionsJson from "./intentions.json";

export const DOMAINS: { domain: string; category: string }[] = domainsJson;

type MonthModule = { default: Session[] };

/**
 * The 12 fixture month files, about 1.5 MB combined, sit behind dynamic
 * imports so they live in a lazy chunk instead of the main bundle: the
 * extension serves real tracker data and never fetches them, and the web
 * demo loads them only when it actually falls back to fixtures. Before
 * this, every new-tab open parsed the whole year of sample sessions.
 *
 * Each import is a thunk retried once: during a site deploy the asset set
 * is swapped, a chunk can 404 for a moment, and an unhandled failure there
 * left the dashboard permanently blank.
 */
const MONTH_IMPORTS: (() => Promise<MonthModule>)[] = [
  () => import("./sessions-2025-12.json"),
  () => import("./sessions-2026-01.json"),
  () => import("./sessions-2026-02.json"),
  () => import("./sessions-2026-03.json"),
  () => import("./sessions-2026-04.json"),
  () => import("./sessions-2026-05.json"),
  () => import("./sessions-2026-06.json"),
  () => import("./sessions-2026-07.json"),
  () => import("./sessions-2026-08.json"),
  () => import("./sessions-2026-09.json"),
  () => import("./sessions-2026-10.json"),
  () => import("./sessions-2026-11.json"),
];

function importMonthWithRetry(
  load: () => Promise<MonthModule>,
): Promise<MonthModule> {
  return load().catch(
    () =>
      new Promise<MonthModule>((resolve, reject) => {
        setTimeout(() => load().then(resolve, reject), 400);
      }),
  );
}

let fixtureSessions: Promise<Session[]> | null = null;
export function sessionFixtures(): Promise<Session[]> {
  fixtureSessions ??= Promise.all(MONTH_IMPORTS.map(importMonthWithRetry))
    .then((months) => months.flatMap((month) => month.default as Session[]))
    .catch((error) => {
      // Drop the failed cache so a later call can try the whole batch again.
      fixtureSessions = null;
      throw error;
    });
  return fixtureSessions;
}

/**
 * Demo paths behind each domain's time, in the shape the tracker's "paths"
 * bucket aggregates to. Period totals: the hover card shows them whatever
 * range is active, which is fine for the prototype's fixed dataset.
 */
export const DOMAIN_PATHS = domainPathsJson as unknown as Record<string, DomainPath[]>;

/** Tracker visit buckets -> visits per domain, summed across the given days. */
export function visitsFromTracker(
  visits: unknown,
  days?: Set<DateKey>,
): Record<string, number> {
  if (!visits || typeof visits !== "object") return {};
  const out: Record<string, number> = {};
  for (const [day, domains] of Object.entries(visits as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !domains || typeof domains !== "object") continue;
    if (days && !days.has(day)) continue;
    for (const [domain, count] of Object.entries(domains as Record<string, unknown>)) {
      if (typeof count !== "number" || !(count > 0)) continue;
      out[domain] = (out[domain] ?? 0) + count;
    }
  }
  return out;
}

/** Tracker path buckets -> top paths per domain, in minutes (given days only). */
export function pathsFromTracker(
  paths: unknown,
  days?: Set<DateKey>,
): Record<string, DomainPath[]> {
  if (!paths || typeof paths !== "object") return {};
  const totals = new Map<string, Map<string, number>>();
  for (const [day, domains] of Object.entries(paths as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !domains || typeof domains !== "object") continue;
    if (days && !days.has(day)) continue;
    for (const [domain, pathTallies] of Object.entries(domains as Record<string, unknown>)) {
      if (!pathTallies || typeof pathTallies !== "object") continue;
      for (const [path, seconds] of Object.entries(pathTallies as Record<string, unknown>)) {
        if (typeof seconds !== "number" || !(seconds > 0)) continue;
        const perDomain = totals.get(domain) ?? new Map<string, number>();
        perDomain.set(path, (perDomain.get(path) ?? 0) + seconds);
        totals.set(domain, perDomain);
      }
    }
  }
  const out: Record<string, DomainPath[]> = {};
  for (const [domain, perPath] of totals) {
    out[domain] = [...perPath.entries()]
      .map(([path, seconds]) => ({ path, minutes: seconds / 60 }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 6);
  }
  return out;
}

export const INTENTIONS: Intention[] = intentionsJson as unknown as Intention[];

export const DATA_START = "2025-12-01";
export const DATA_END = "2026-11-30";

/** The prototype's "today": the last day in the dataset. */
export const TODAY = DATA_END;

export interface Dataset {
  sessions: Session[];
  pathsByDomain?: Record<string, DomainPath[]>;
  visitsByDomain?: Record<string, number>;
  /** The tracker's raw per-day buckets, so callers can scope to a period. */
  rawPaths?: unknown;
  rawVisits?: unknown;
  today: DateKey;
  source: "extension" | "fixtures";
}

/** Local calendar day key, matching the tracker's storage buckets. */
export function localDayKey(d: Date): DateKey {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Tracker buckets -> Session rows, categorized via the domains map. */
export function sessionsFromTracker(
  tracker: Record<string, Record<string, number>>,
): Session[] {
  const categoryOf = new Map(DOMAINS.map((d) => [d.domain, d.category]));
  const sessions: Session[] = [];
  for (const [day, domains] of Object.entries(tracker)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    for (const [domain, seconds] of Object.entries(domains)) {
      if (typeof seconds !== "number" || !(seconds > 0)) continue;
      sessions.push({
        domain,
        category: categoryOf.get(domain) ?? "Other",
        start: `${day}T00:00:00`,
        minutes: seconds / 60,
      });
    }
  }
  return sessions;
}

type TrackerStorage = {
  chrome?: {
    storage?: {
      local?: {
        get: (key: string | string[] | null) => Promise<Record<string, unknown>>;
      };
    };
  };
};

// Per-day storage keys: the tracker writes one key per local day
// ("tracker:2026-12-12") so each write touches only the current day.
const TRACKER_PREFIX = "tracker:";
const PATHS_PREFIX = "paths:";
const VISITS_PREFIX = "visits:";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Reassemble the per-day storage keys into the whole-history shape the
 * converters expect. Keys that do not name a bucket and a day (the active
 * session, the prune marker) are ignored.
 */
export function splitDayKeys(all: Record<string, unknown>): {
  tracker: Record<string, Record<string, number>>;
  paths: Record<string, Record<string, Record<string, number>>>;
  visits: Record<string, Record<string, number>>;
} {
  const tracker: Record<string, Record<string, number>> = {};
  const paths: Record<string, Record<string, Record<string, number>>> = {};
  const visits: Record<string, Record<string, number>> = {};
  for (const [key, value] of Object.entries(all)) {
    if (!value || typeof value !== "object") continue;
    if (key.startsWith(TRACKER_PREFIX) && DAY_RE.test(key.slice(TRACKER_PREFIX.length))) {
      tracker[key.slice(TRACKER_PREFIX.length)] = value as Record<string, number>;
    } else if (key.startsWith(PATHS_PREFIX) && DAY_RE.test(key.slice(PATHS_PREFIX.length))) {
      paths[key.slice(PATHS_PREFIX.length)] = value as Record<
        string,
        Record<string, number>
      >;
    } else if (key.startsWith(VISITS_PREFIX) && DAY_RE.test(key.slice(VISITS_PREFIX.length))) {
      visits[key.slice(VISITS_PREFIX.length)] = value as Record<string, number>;
    }
  }
  return { tracker, paths, visits };
}

function asBucket(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined;
}

function trackerStorage() {
  return (globalThis as TrackerStorage).chrome?.storage?.local;
}

/**
 * In the extension, serve the tracker's real data; on the web, the fixtures.
 * The tracker keys time by the day it happened, so "today" is the device's
 * local day rather than the dataset's last day. Empty extension data renders
 * the honest empty state rather than sample numbers.
 */
export async function loadDataset(): Promise<Dataset> {
  const storage = trackerStorage();
  if (storage) {
    try {
      const all = await storage.get(null);
      const days = splitDayKeys(all);
      // Prefer the per-day layout; fall back to the legacy single buckets
      // until the background's first migration wake. A mixed state (a crash
      // mid-migration) prefers the per-day copy, which is the merged one.
      const tracker = Object.keys(days.tracker).length
        ? days.tracker
        : asBucket(all.tracker);
      if (tracker) {
        const rawPaths = Object.keys(days.paths).length
          ? days.paths
          : asBucket(all.paths);
        const rawVisits = Object.keys(days.visits).length
          ? days.visits
          : asBucket(all.visits);
        return {
          sessions: sessionsFromTracker(
            tracker as Record<string, Record<string, number>>,
          ),
          rawPaths,
          rawVisits,
          pathsByDomain: pathsFromTracker(rawPaths),
          visitsByDomain: visitsFromTracker(rawVisits),
          today: localDayKey(new Date()),
          source: "extension",
        };
      }
    } catch {
      // Storage read failed (built page opened outside the extension):
      // fall through to the fixtures.
    }
  }
  return {
    sessions: await sessionFixtures(),
    pathsByDomain: DOMAIN_PATHS,
    today: TODAY,
    source: "fixtures",
  };
}

/** Minutes tracked so far for a local day, or null outside the extension. */
let legacyTrackerExhausted = false;
export async function readTrackedMinutes(day: DateKey): Promise<number | null> {
  const storage = trackerStorage();
  if (!storage) return null;
  try {
    // The live clock polls this every second, so it reads exactly one key
    // (the day) rather than deserializing the whole history each tick.
    const key = `${TRACKER_PREFIX}${day}`;
    const store = await storage.get(key);
    let domains = store[key] as Record<string, number> | undefined;
    if (!domains && !legacyTrackerExhausted) {
      // Legacy layout, before the background's first migration wake; probed
      // once, then skipped for the rest of the page's life.
      const legacy = await storage.get("tracker");
      const bucket = asBucket(legacy.tracker) as
        | Record<string, Record<string, number>>
        | undefined;
      domains = bucket?.[day];
      if (!bucket) legacyTrackerExhausted = true;
    }
    if (!domains) return 0;
    const seconds = Object.values(domains).reduce(
      (sum, value) => sum + (typeof value === "number" ? value : 0),
      0,
    );
    return seconds / 60;
  } catch {
    return null;
  }
}
