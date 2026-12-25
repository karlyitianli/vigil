// Storage bridge between the dashboard and the extension service
// worker. In the extension origin, blocked domains and intent passes
// mirror into chrome.storage.local, where background.js reads them at
// navigation time for the no-prompt tab redirect. On the web demo
// there is no chrome API and every call is a no-op, so localStorage
// behavior stays exactly as before. Blocking never requests a
// permission: the worker watches tab URLs with the tabs permission
// Vigil already has (Karl, Dec 24, 2026). The pass pill is the one
// exception, host access for that domain at intent Continue.

interface ChromeLike {
  runtime?: { id?: string };
  storage?: {
    local?: {
      set: (items: Record<string, unknown>) => Promise<void> | void;
    };
  };
  permissions?: {
    request: (permissions: { origins: string[] }) => Promise<boolean>;
  };
}

function chromeApi(): ChromeLike | null {
  const candidate = (globalThis as { chrome?: ChromeLike }).chrome;
  return candidate?.runtime?.id ? candidate : null;
}

export function inExtension(): boolean {
  return chromeApi() !== null;
}

/** Mirror one key into chrome.storage.local when in the extension. */
export function mirrorToExtension(key: string, value: unknown): void {
  try {
    void chromeApi()?.storage?.local?.set({ [key]: value });
  } catch {
    // A failed mirror retries on the next save; the dashboard state
    // in localStorage stays the source the user sees.
  }
}

/**
 * Ask for host access for the pass pill, one domain only. Called
 * from the Choose intent Continue click, a user gesture, never from
 * the block toggle: blocking stays no-prompt (Karl, Dec 24, 2026),
 * the pill is the one prompt in the flow. Already-granted access
 * resolves true with no prompt. Declining returns false and the
 * pass still opens the site, just without the pill. Web demo has
 * no chrome API and returns false.
 */
export function requestPassPillHostAccess(domain: string): Promise<boolean> {
  const permissions = chromeApi()?.permissions;
  if (!permissions || !domain) return Promise.resolve(false);
  try {
    return permissions
      .request({ origins: [`*://${domain}/*`, `*://*.${domain}/*`] })
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}
