import { mirrorToExtension } from "@/lib/extension";

export const BLOCKED_STORAGE_KEY = "vigil.blocked.v1";

/** Normalize a hostname or table domain for storage and matching. */
export function normalizeDomain(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

function isValidDomain(domain: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
    domain,
  );
}

/** Parse persisted blocked domains, tolerating corrupt or legacy values. */
export function parseBlockedDomains(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed
          .filter((value): value is string => typeof value === "string")
          .map(normalizeDomain)
          .filter(isValidDomain),
      ),
    ];
  } catch {
    return [];
  }
}

export function loadBlockedDomains(): string[] {
  try {
    return parseBlockedDomains(window.localStorage.getItem(BLOCKED_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveBlockedDomains(domains: string[]): void {
  // In the extension the worker rebuilds redirect rules from this
  // mirror; on the web demo the call is a no-op.
  mirrorToExtension(BLOCKED_STORAGE_KEY, domains);
  try {
    window.localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(domains));
  } catch {
    // Storage can be unavailable in private contexts. The in-memory
    // toggle still works for the current page.
  }
}

/**
 * A blocked entry covers itself and its subdomains. It does not cover
 * lookalikes: blocking google.com matches mail.google.com, never
 * notgoogle.com or google.com.example.com.
 */
export function isBlockedDomain(host: string, blocked: string[]): boolean {
  const normalized = normalizeDomain(host);
  return blocked.some(
    (entry) => normalized === entry || normalized.endsWith(`.${entry}`),
  );
}

/**
 * Toggle the entry shown for a table row. Allowing a subdomain row that
 * is covered by a parent entry removes that parent entry, so the row
 * does not stay blocked after an explicit Allow click.
 */
export function toggleBlockedDomain(blocked: string[], domain: string): string[] {
  const normalized = normalizeDomain(domain);
  if (!isValidDomain(normalized)) return blocked;
  if (blocked.includes(normalized)) {
    return blocked.filter((entry) => entry !== normalized);
  }
  const covering = blocked.filter((entry) => normalized.endsWith(`.${entry}`));
  if (covering.length > 0) {
    return blocked.filter((entry) => !covering.includes(entry));
  }
  return [...blocked, normalized];
}

export const ATTEMPTS_STORAGE_KEY = "vigil.attempts.v1";

/** Attempts are counted per domain per local day: { "2026-12-23": { "mail.google.com": 2 } }. */
export type AttemptStore = Record<string, Record<string, number>>;

export function parseAttempts(raw: string | null): AttemptStore {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const store: AttemptStore = {};
    for (const [day, domains] of Object.entries(parsed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      if (!domains || typeof domains !== "object" || Array.isArray(domains)) continue;
      const clean: Record<string, number> = {};
      for (const [domain, count] of Object.entries(domains)) {
        const normalized = normalizeDomain(domain);
        if (isValidDomain(normalized) && typeof count === "number" && count > 0) {
          clean[normalized] = Math.floor(count);
        }
      }
      if (Object.keys(clean).length > 0) store[day] = clean;
    }
    return store;
  } catch {
    return {};
  }
}

export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Pure increment, returns the new store and today's count for the domain. */
export function recordAttempt(
  store: AttemptStore,
  domain: string,
  day: string,
): { store: AttemptStore; count: number } {
  const normalized = normalizeDomain(domain);
  const count = (store[day]?.[normalized] ?? 0) + 1;
  return {
    store: { ...store, [day]: { ...store[day], [normalized]: count } },
    count,
  };
}

/** Log one block page view and return today's attempt count for the domain. */
export function logAttempt(domain: string, now: Date = new Date()): number {
  try {
    const store = parseAttempts(window.localStorage.getItem(ATTEMPTS_STORAGE_KEY));
    const result = recordAttempt(store, domain, dayKey(now));
    window.localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(result.store));
    return result.count;
  } catch {
    return 1;
  }
}
