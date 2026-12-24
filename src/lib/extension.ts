// Storage bridge between the dashboard and the extension service
// worker. In the extension origin, blocked domains and intent passes
// mirror into chrome.storage.local, where background.js reads them at
// navigation time for the no-prompt tab redirect. On the web demo
// there is no chrome API and every call is a no-op, so localStorage
// behavior stays exactly as before. Blocking never requests a
// permission: the worker watches tab URLs with the tabs permission
// Vigil already has (Karl, Dec 24, 2026).

interface ChromeLike {
  runtime?: { id?: string };
  storage?: {
    local?: {
      set: (items: Record<string, unknown>) => Promise<void> | void;
    };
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
