// Vigil background tracker (MV3 service worker).
//
// Records seconds per domain per local day in chrome.storage.local under
// "tracker": { "2026-12-10": { "github.com": 1234.5 }, ... }. The dashboard
// reads the same buckets through loadDataset() in src/data/load.ts.
//
// Rules that match the dashboard:
// - Time belongs to the day it happened in: a session crossing local
//   midnight is split at 00:00:00.
// - Idle (no input for 60s) and locked stop accrual; activity resumes it.
// - Only http/https pages count. chrome:// pages, and Vigil's own new-tab
//   page, never accrue.

const IDLE_SECONDS = 60;
const ALARM_NAME = "vigil-flush";

// In-memory state. A suspended service worker loses it; the alarm below
// bounds that loss to under a minute of unrecorded time.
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

function domainOf(url) {
  try {
    if (!url || !/^https?:/i.test(url)) return null;
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

async function activeTabDomain() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });
    return tab ? domainOf(tab.url) : null;
  } catch {
    return null;
  }
}

async function addSeconds(domain, dayKey, seconds) {
  if (seconds < 1) return;
  const store = await chrome.storage.local.get("tracker");
  const tracker = store.tracker ?? {};
  const day = tracker[dayKey] ?? {};
  day[domain] = Math.round(((day[domain] ?? 0) + seconds) * 100) / 100;
  tracker[dayKey] = day;
  await chrome.storage.local.set({ tracker });
}

// Close the open session, splitting its time across the days it spans.
async function accrueAndClose(now) {
  if (!active) return;
  const { domain, startedAt } = active;
  active = null;
  if (!domain) return;
  let remaining = Math.max(0, (now - startedAt) / 1000);
  let at = startedAt;
  while (remaining > 0) {
    const midnight = nextLocalMidnight(at);
    const slice = Math.min(remaining, (midnight - at) / 1000);
    await addSeconds(domain, localDayKey(at), slice);
    remaining -= slice;
    at = midnight;
  }
}

// Start accruing the currently focused tab, if the user is active.
async function arm() {
  if (!(await userIsActive())) return;
  const domain = await activeTabDomain();
  if (domain) active = { domain, startedAt: Date.now() };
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

async function restart() {
  await accrueAndClose(Date.now());
  await arm();
}

function setUp() {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
}

chrome.runtime.onInstalled.addListener(setUp);
chrome.runtime.onStartup.addListener(setUp);

chrome.idle.onStateChanged.addListener(() => restart());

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
