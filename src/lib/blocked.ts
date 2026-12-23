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
