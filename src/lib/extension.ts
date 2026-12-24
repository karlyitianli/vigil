// Storage bridge between the dashboard and the extension service
// worker. In the extension origin, blocked domains and intent passes
// mirror into chrome.storage.local, where background.js listens and
// rebuilds the declarativeNetRequest rules. On the web demo there is
// no chrome API and every call is a no-op, so localStorage behavior
// stays exactly as before.

interface ChromeLike {
  runtime?: { id?: string };
  storage?: {
    local?: {
      set: (items: Record<string, unknown>) => Promise<void> | void;
    };
  };
  permissions?: {
    request: (permissions: { origins: string[] }) => Promise<boolean>;
    contains: (permissions: { origins: string[] }) => Promise<boolean>;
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
 * Redirect rules need host access to the blocked domain. It is an
 * optional permission, requested per domain at block time from the
 * click gesture, so install asks for nothing broad. Returns true on
 * the web demo and when access is already granted. A declined prompt
 * still records the block; the rule simply cannot redirect until
 * access is granted, which a later block click re-requests.
 */
export async function requestBlockHostAccess(domain: string): Promise<boolean> {
  const api = chromeApi();
  if (!api?.permissions) return true;
  const origins = [`*://${domain}/*`, `*://*.${domain}/*`];
  try {
    if (await api.permissions.contains({ origins })) return true;
    return await api.permissions.request({ origins });
  } catch {
    return false;
  }
}
