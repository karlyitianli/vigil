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

/**
 * The 12 fixture month files, about 1.5 MB combined, sit behind dynamic
 * imports so they live in a lazy chunk instead of the main bundle: the
 * extension serves real tracker data and never fetches them, and the web
 * demo loads them only when it actually falls back to fixtures. Before
 * this, every new-tab open parsed the whole year of sample sessions.
 */
let fixtureSessions: Promise<Session[]> | null = null;
export function sessionFixtures(): Promise<Session[]> {
  fixtureSessions ??= Promise.all([
    import("./sessions-2025-12.json"),
    import("./sessions-2026-01.json"),
    import("./sessions-2026-02.json"),
    import("./sessions-2026-03.json"),
    import("./sessions-2026-04.json"),
    import("./sessions-2026-05.json"),
    import("./sessions-2026-06.json"),
    import("./sessions-2026-07.json"),
    import("./sessions-2026-08.json"),
    import("./sessions-2026-09.json"),
    import("./sessions-2026-10.json"),
    import("./sessions-2026-11.json"),
  ]).then((months) => months.flatMap((month) => month.default as Session[]));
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
      local?: { get: (key: string | string[]) => Promise<Record<string, unknown>> };
    };
  };
};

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
      const store = await storage.get(["tracker", "paths", "visits"]);
      const tracker = store.tracker;
      if (tracker && typeof tracker === "object") {
        return {
          sessions: sessionsFromTracker(
            tracker as Record<string, Record<string, number>>,
          ),
          rawPaths: store.paths,
          rawVisits: store.visits,
          pathsByDomain: pathsFromTracker(store.paths),
          visitsByDomain: visitsFromTracker(store.visits),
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
export async function readTrackedMinutes(day: DateKey): Promise<number | null> {
  const storage = trackerStorage();
  if (!storage) return null;
  try {
    const { tracker } = await storage.get("tracker");
    const domains =
      (tracker as Record<string, Record<string, number>> | undefined)?.[day];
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
