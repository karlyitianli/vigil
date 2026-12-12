// Vigil background tracker (MV3 service worker).
//
// Records seconds per domain per local day in chrome.storage.local under
// "tracker": { "2026-12-10": { "github.com": 1234.5 }, ... }, plus the top
// page paths per domain per day under "paths":
// { "2026-12-10": { "github.com": { "/karlyitianli/vigil": 900.5 } } }, and a
// visit count per domain per day under "visits":
// { "2026-12-10": { "github.com": 4 } }. A visit is one continuous run on a
// domain: it counts when the session starts on a domain the user was not just
// on, so minute-by-minute alarm wakes on the same site stay one visit.
// Paths are pathname only (never the query string or fragment), and only the
// top few per domain-day survive, capped by PATH_CAP. The dashboard reads
// the same buckets through loadDataset() in src/data/load.ts.
//
// Rules that match the dashboard:
// - Time belongs to the day it happened in: a session crossing local
//   midnight is split at 00:00:00.
// - Idle (no input for 60s) and locked stop accrual, unless a tab in the
//   focused window is playing audio: media watching and listening have no
//   input, and the audible tab's domain earns the time. Activity resumes
//   normal accrual.
// - Only http/https pages count. chrome:// pages, and Vigil's own new-tab
//   page, never accrue.

const IDLE_SECONDS = 60;
const ALARM_NAME = "vigil-flush";
// Separate key so the dashboard's "tracker" reads stay untouched.
const SESSION_KEY = "activeSession";
// A persisted session older than this is stale (laptop sleep, a missed
// cycle) and gets dropped rather than credited.
const SESSION_MAX_AGE_MS = 120_000;
// Top page paths kept per domain per day, so storage stays bounded.
const PATH_CAP = 8;

// In-memory state. A suspended service worker loses it, so every armed
// session is mirrored to storage: a later wake adopts the persisted one
// and closes it, which keeps time parked on a single site from being
// lost between alarm wakes.
let active = null; // { domain, startedAt } for the tab accruing right now

function localDayKey(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function nextLocalMidnight(ms) {
  const d = new Date(ms);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

// The tab's target: its domain plus the page path (pathname only). The
// query string and fragment are dropped on purpose: URLs' queries carry
// tokens, searches, and session ids, and the dashboard only needs the path.
function targetOf(url) {
  try {
    if (!url || !/^https?:/i.test(url)) return null;
    const parsed = new URL(url);
    const domain = parsed.hostname.replace(/^www\./, "") || null;
    if (!domain) return null;
    const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : null;
    return { domain, path };
  } catch {
    return null;
  }
}

async function activeTabTarget() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });
    return tab ? targetOf(tab.url) : null;
  } catch {
    return null;
  }
}

async function addSeconds(domain, dayKey, seconds, path) {
  if (seconds < 1) return;
  const store = await chrome.storage.local.get(["tracker", "paths"]);
  const tracker = store.tracker ?? {};
  const day = tracker[dayKey] ?? {};
  day[domain] = Math.round(((day[domain] ?? 0) + seconds) * 100) / 100;
  tracker[dayKey] = day;
  const update = { tracker };
  if (path) {
    const paths = store.paths ?? {};
    const pathDay = paths[dayKey] ?? {};
    const tallies = { ...(pathDay[domain] ?? {}) };
    tallies[path] = Math.round(((tallies[path] ?? 0) + seconds) * 100) / 100;
    pathDay[domain] = Object.fromEntries(
      Object.entries(tallies)
        .sort((a, b) => b[1] - a[1])
        .slice(0, PATH_CAP),
    );
    paths[dayKey] = pathDay;
    update.paths = paths;
  }
  await chrome.storage.local.set(update);
}

async function addVisit(domain, dayKey) {
  const store = await chrome.storage.local.get("visits");
  const visits = store.visits ?? {};
  const day = visits[dayKey] ?? {};
  day[domain] = (day[domain] ?? 0) + 1;
  visits[dayKey] = day;
  await chrome.storage.local.set({ visits });
}

// Close the open session, splitting its time across the days it spans.
async function accrueAndClose(now) {
  if (!active) return;
  const { domain, path, startedAt } = active;
  active = null;
  if (!domain) return;
  let remaining = Math.max(0, (now - startedAt) / 1000);
  let at = startedAt;
  while (remaining > 0) {
    const midnight = nextLocalMidnight(at);
    const slice = Math.min(remaining, (midnight - at) / 1000);
    await addSeconds(domain, localDayKey(at), slice, path);
    remaining -= slice;
    at = midnight;
  }
}

// Start accruing the currently focused tab, if the user is active.
// A tab playing audio keeps accrual alive while the user is idle or the
// machine is locked: passive watching (Netflix, YouTube) and listening
// involve no input, but the time is real. The audible tab's own domain
// earns it; the focused window's audible tab wins if there are several.
async function audibleTarget() {
  try {
    const tabs = await chrome.tabs.query({ audible: true });
    if (tabs.length === 0) return null;
    const focused = await chrome.windows
      .getLastFocused()
      .catch(() => null);
    const inFocused = focused
      ? tabs.filter((tab) => tab.windowId === focused.id)
      : [];
    return targetOf((inFocused[0] ?? tabs[0]).url);
  } catch {
    return null;
  }
}

async function arm() {
  const target = (await userIsActive())
    ? await activeTabTarget()
    : await audibleTarget();
  if (target) {
    active = { ...target, startedAt: Date.now() };
  } else {
    active = null;
  }
  await persistSession();
}

async function persistSession() {
  if (active) {
    await chrome.storage.local.set({ [SESSION_KEY]: active });
  } else {
    await chrome.storage.local.remove(SESSION_KEY);
  }
}

// Ask Chrome for the live idle state at every wake instead of trusting an
// in-memory flag: a suspended service worker loses its memory, and assuming
// "active" after a wake would keep crediting minutes the user spent away.
async function userIsActive() {
  try {
    const state = await chrome.idle.queryState(IDLE_SECONDS);
    return state === "active";
  } catch {
    return false;
  }
}

async function restart(idleTransition = false) {
  if (!(await userIsActive()) && !idleTransition && !(await audibleTarget())) {
    // Woke up idle or locked (an alarm after a suspension, say): time we
    // cannot vouch for stays uncounted, so drop the persisted session.
    active = null;
    await persistSession();
    return;
  }
  if (!active) {
    // The worker was suspended and lost the in-memory session; adopt the
    // persisted one so the parked minutes since it started still land.
    const store = await chrome.storage.local.get(SESSION_KEY);
    const saved = store[SESSION_KEY];
    if (
      saved?.domain &&
      saved?.startedAt &&
      Date.now() - saved.startedAt < SESSION_MAX_AGE_MS
    ) {
      active = saved;
    }
  }
  const prevDomain = active?.domain ?? null;
  await accrueAndClose(Date.now());
  await arm();
  if (active?.domain && active.domain !== prevDomain) {
    await addVisit(active.domain, localDayKey(Date.now()));
  }
}

function setUp() {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
}

chrome.runtime.onInstalled.addListener(setUp);
chrome.runtime.onStartup.addListener(setUp);

chrome.idle.onStateChanged.addListener(() => restart(true));

chrome.tabs.onActivated.addListener(restart);
chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  // URL changes on the active tab can switch domains (SPA navigations too).
  if (changeInfo.url) restart();
});
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId !== chrome.windows.WINDOW_ID_NONE) restart();
});

// While the user keeps browsing, close and re-open the session every minute
// so each minute lands in storage even if the worker is suspended right after.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) restart();
});
