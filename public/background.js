// Vigil background tracker (MV3 service worker).
//
// Records seconds per domain per local day in chrome.storage.local under one
// key per day, "tracker:2026-12-10": { "github.com": 1234.5 }, plus the top
// page paths per domain under "paths:2026-12-10" and a visit count per
// domain under "visits:2026-12-10". Per-day keys keep every write to the
// current day instead of rewriting the whole history object on each wake,
// and days older than KEEP_DAYS are pruned so storage stays bounded. The
// legacy single-bucket layout ("tracker": { day: {...} }) is merged into
// per-day keys on the first wake after an update. A visit is one continuous run on a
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
//
// Simple block flow: the dashboard mirrors the blocked list and intent
// passes into chrome.storage.local under vigil.blocked.v1 and
// vigil.pass.v1. Blocking is a no-prompt tab redirect (Karl, Dec 24,
// 2026, chosen over a broad allow-once host grant and per-site host
// prompts): this worker watches tab URL changes with the tabs
// permission Vigil already has, matches them with block-match.js, and
// sends blocked navigations to the block page. A live pass lets the
// navigation through. Pass expiry redirects the pill's own tab back
// to the normal block page (Karl, Dec 24, 2026); tabs without a
// pill, including denied host access, block on the next navigation.
// Trade-off: tabs.onUpdated fires as the navigation commits, so the
// blocked page can flash briefly first.

import {
  BLOCKED_KEY,
  PASS_KEY,
  PENDING_PASS_END_KEY,
  blockedHostForUrl,
  hasLivePass,
  livePassForUrl,
  parseBlockedValue,
  parsePassMap,
} from "./block-match.js";

const IDLE_SECONDS = 60;
const ALARM_NAME = "vigil-flush";
// Separate key so the dashboard's "tracker" reads stay untouched.
const SESSION_KEY = "activeSession";
// A persisted session older than this is stale (laptop sleep, a missed
// cycle) and gets dropped rather than credited.
const SESSION_MAX_AGE_MS = 120_000;
// Top page paths kept per domain per day, so storage stays bounded.
const PATH_CAP = 8;

// Per-day storage keys: one key per local day per bucket.
const TRACKER_PREFIX = "tracker:";
const PATHS_PREFIX = "paths:";
const VISITS_PREFIX = "visits:";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_KEY_RE = /^(?:tracker|paths|visits):(\d{4}-\d{2}-\d{2})$/;
// The Year view reads 366 days; keep a buffer beyond it, then prune.
const KEEP_DAYS = 400;
const PRUNE_MARK = "lastPruneDay";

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
  // Read and write only this day's keys: the rest of history stays untouched.
  const trackerKey = TRACKER_PREFIX + dayKey;
  const pathsKey = PATHS_PREFIX + dayKey;
  const store = await chrome.storage.local.get(
    path ? [trackerKey, pathsKey] : trackerKey,
  );
  const day = store[trackerKey] ?? {};
  day[domain] = Math.round(((day[domain] ?? 0) + seconds) * 100) / 100;
  const update = { [trackerKey]: day };
  if (path) {
    const pathDay = store[pathsKey] ?? {};
    const tallies = { ...(pathDay[domain] ?? {}) };
    tallies[path] = Math.round(((tallies[path] ?? 0) + seconds) * 100) / 100;
    pathDay[domain] = Object.fromEntries(
      Object.entries(tallies)
        .sort((a, b) => b[1] - a[1])
        .slice(0, PATH_CAP),
    );
    update[pathsKey] = pathDay;
  }
  await chrome.storage.local.set(update);
}

async function addVisit(domain, dayKey) {
  const key = VISITS_PREFIX + dayKey;
  const store = await chrome.storage.local.get(key);
  const day = store[key] ?? {};
  day[domain] = (day[domain] ?? 0) + 1;
  await chrome.storage.local.set({ [key]: day });
}

// Merge two day-shaped maps ({domain: number} or {domain: {path: number}})
// by summing, so a partial migration loses nothing and double-credits nothing.
function mergeDayData(a, b) {
  const out = { ...(a ?? {}) };
  for (const [domain, value] of Object.entries(b ?? {})) {
    if (typeof value === "number") {
      const base = typeof out[domain] === "number" ? out[domain] : 0;
      out[domain] = Math.round((base + value) * 100) / 100;
    } else if (value && typeof value === "object") {
      const tallies = {
        ...(out[domain] && typeof out[domain] === "object" ? out[domain] : {}),
      };
      for (const [path, seconds] of Object.entries(value)) {
        if (typeof seconds !== "number") continue;
        const base = typeof tallies[path] === "number" ? tallies[path] : 0;
        tallies[path] = Math.round((base + seconds) * 100) / 100;
      }
      out[domain] = tallies;
    }
  }
  return out;
}

// Re-apply the per-domain path cap after a merge.
function capPathsDay(dayData) {
  const out = {};
  for (const [domain, tallies] of Object.entries(dayData)) {
    out[domain] =
      tallies && typeof tallies === "object"
        ? Object.fromEntries(
            Object.entries(tallies)
              .sort((a, b) => b[1] - a[1])
              .slice(0, PATH_CAP),
          )
        : tallies;
  }
  return out;
}

// One-time move of the legacy whole-history buckets into per-day keys.
// Merging (not overwriting) keeps a crash mid-migration from losing data;
// a failed pass is retried on the next wake.
let legacyMigrated = false;
async function migrateLegacyBuckets() {
  if (legacyMigrated) return;
  legacyMigrated = true;
  try {
    const all = await chrome.storage.local.get(null);
    if (!("tracker" in all || "paths" in all || "visits" in all)) return;
    const updates = {};
    for (const [prefix, legacy] of [
      [TRACKER_PREFIX, all.tracker],
      [PATHS_PREFIX, all.paths],
      [VISITS_PREFIX, all.visits],
    ]) {
      if (!legacy || typeof legacy !== "object") continue;
      for (const [day, data] of Object.entries(legacy)) {
        if (!DAY_RE.test(day) || !data || typeof data !== "object") continue;
        const key = prefix + day;
        const merged = mergeDayData(updates[key] ?? all[key], data);
        updates[key] =
          prefix === PATHS_PREFIX ? capPathsDay(merged) : merged;
      }
    }
    await chrome.storage.local.set(updates);
    await chrome.storage.local.remove(["tracker", "paths", "visits"]);
  } catch {
    legacyMigrated = false;
  }
}

function dayKeyOf(key) {
  const match = DAY_KEY_RE.exec(key);
  return match ? match[1] : null;
}

function cutoffDayKey(todayKey) {
  const [y, m, d] = todayKey.split("-").map(Number);
  return localDayKey(new Date(y, m - 1, d - KEEP_DAYS).getTime());
}

// Trim day keys older than KEEP_DAYS. Runs at most once per local day; the
// marker is written only after a successful pass so a failure retries.
async function pruneOldDays(todayKey) {
  try {
    const mark = await chrome.storage.local.get(PRUNE_MARK);
    if (mark[PRUNE_MARK] === todayKey) return;
    const all = await chrome.storage.local.get(null);
    const cutoff = cutoffDayKey(todayKey);
    const stale = Object.keys(all).filter((key) => {
      const day = dayKeyOf(key);
      return day !== null && day < cutoff;
    });
    if (stale.length) await chrome.storage.local.remove(stale);
    await chrome.storage.local.set({ [PRUNE_MARK]: todayKey });
  } catch {
    // Housekeeping; a failed pass retries on a later wake.
  }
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
  await migrateLegacyBuckets();
  await pruneOldDays(localDayKey(Date.now()));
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
  // Clear the pass-expiry alarm left by the declarativeNetRequest
  // build; expiry is checked at navigation time now.
  chrome.alarms.clear("vigil-pass-expiry");
}

chrome.runtime.onInstalled.addListener(setUp);
chrome.runtime.onStartup.addListener(setUp);

// No-prompt tab redirect. tabs.onUpdated with a URL change is the
// earliest reliable signal available without host permission or
// webNavigation: it fires for typed URLs, link clicks, back and
// forward, and SPA pushState navigations, and the tabs permission
// already exposes the URL. Stored blocked and pass state is read on
// every navigation, so a suspended or restarted worker needs no
// cache warm-up and storage changes take effect immediately.
const recentRedirects = new Map(); // tabId -> { url, at }
async function redirectIfBlocked(tabId, url) {
  try {
    const store = await chrome.storage.local.get([BLOCKED_KEY, PASS_KEY]);
    const host = blockedHostForUrl(
      url,
      store[BLOCKED_KEY],
      store[PASS_KEY],
      Date.now(),
    );
    if (!host) return;
    // onUpdated can fire more than once for one navigation; a second
    // tabs.update to the same block page would reload it and double
    // count the attempt.
    const recent = recentRedirects.get(tabId);
    if (recent && recent.url === url && Date.now() - recent.at < 2000) return;
    recentRedirects.set(tabId, { url, at: Date.now() });
    await chrome.tabs.update(tabId, {
      url: chrome.runtime.getURL(
        `index.html#blocked?domain=${encodeURIComponent(host)}`,
      ),
    });
  } catch {
    // Tab closed mid-navigation, or storage unavailable: the next
    // navigation retries.
  }
}

chrome.idle.onStateChanged.addListener(() => restart(true));

chrome.tabs.onActivated.addListener(restart);
// Pass pill injection. Host access for the pill is requested at
// Choose intent Continue for that domain only (Karl, Dec 24, 2026:
// blocking itself stays no-prompt, the pill is the one place a
// prompt can appear, and declining it still opens the site with no
// pill). After a pass navigation completes, the worker checks the
// grant and injects public/pass-pill.js. SPA navigations keep the
// same document, so the pill persists; leaving the domain drops it
// with the page. End arrives as a runtime message from the pill.
async function injectPassPill(tabId, url) {
  try {
    const store = await chrome.storage.local.get([BLOCKED_KEY, PASS_KEY]);
    const pass = livePassForUrl(url, store[PASS_KEY], Date.now());
    if (!pass) return;
    const blocked = parseBlockedValue(store[BLOCKED_KEY]);
    const host = new URL(url).hostname.toLowerCase();
    const stillBlocked = blocked.some(
      (entry) => host === entry || host.endsWith(`.${entry}`),
    );
    if (!stillBlocked) return;
    const granted = await chrome.permissions.contains({
      origins: [`*://${pass.domain}/*`, `*://*.${pass.domain}/*`],
    });
    if (!granted) return;
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["pass-pill.js"],
    });
  } catch {
    // No grant, tab closed, or a page Chrome will not inject into:
    // the pass still opens the site, just without the pill.
  }
}

// Pass pill End and expiry. Both land on the normal block page,
// same copy as any blocked navigation (Karl, Dec 24, 2026). Storage is checked
// first so a stale pill cannot kill a pass renewed in another tab,
// and expiry only redirects a host that is still blocked. The
// expired record is left in place so other tabs holding the same
// pass still get their own expiry redirect; navigation checks
// ignore expired passes. Each message redirects only its sender
// tab, background tabs included.
//
// End before expiry also queues one pending Notes update (Karl,
// Dec 26, 2026: shorten the intent task to the actual end and mark
// it done). The worker cannot write Notes localStorage, so the
// pending record rides chrome.storage.local and the extension
// block page applies it to the exact block ID. First End tab wins:
// it clears the pass and queues the update in one storage write.
// Later End tabs for the same pass still redirect, but queue
// nothing. Expiry queues nothing, planned range stays.
chrome.runtime.onMessage.addListener((message, sender) => {
  if (
    message?.type !== "vigil-pass-end" &&
    message?.type !== "vigil-pass-expired"
  )
    return;
  const tabId = sender?.tab?.id;
  const host =
    typeof message.host === "string" && message.host
      ? message.host.toLowerCase()
      : typeof message.domain === "string"
        ? message.domain.toLowerCase()
        : "";
  const domain =
    typeof message.domain === "string" ? message.domain.toLowerCase() : host;
  if (tabId === undefined || !host || !domain) return;
  // The sender tab must still be on the host the pill claims; a tab
  // that already navigated away earns no redirect.
  if (sender?.tab?.url) {
    try {
      if (new URL(sender.tab.url).hostname.toLowerCase() !== host) return;
    } catch {
      return;
    }
  }
  void (async () => {
    try {
      const store = await chrome.storage.local.get([
        BLOCKED_KEY,
        PASS_KEY,
        PENDING_PASS_END_KEY,
      ]);
      const passes = parsePassMap(store[PASS_KEY]);
      const now = Date.now();
      const messageStart = Date.parse(message.start);
      const messageExpiry = Date.parse(message.expiry);
      const covers = (entry) => host === entry || host.endsWith(`.${entry}`);
      const samePass = (pass) =>
        pass.domain === domain &&
        !Number.isNaN(messageExpiry) &&
        Date.parse(pass.expiry) === messageExpiry &&
        (Number.isNaN(messageStart) ||
          Date.parse(pass.start) === messageStart);
      const liveCovering = Object.values(passes).filter(
        (pass) => covers(pass.domain) && Date.parse(pass.expiry) > now,
      );
      // A different live pass covering this host means the pill is
      // stale and a renewed pass owns the site now. No redirect, no
      // Notes update, renewed pass untouched.
      if (liveCovering.some((pass) => !samePass(pass))) return;
      if (message.type === "vigil-pass-expired") {
        // Same pass still live means an early or stale message.
        if (hasLivePass(host, store[PASS_KEY], now)) return;
        const stillBlocked = parseBlockedValue(store[BLOCKED_KEY]).some(
          covers,
        );
        if (!stillBlocked) return;
      } else {
        const stored = passes[domain];
        if (stored && samePass(stored) && Date.parse(stored.expiry) > now) {
          // First End tab for this exact live pass. Clear it and
          // queue the Notes shortening together, before redirect,
          // so the block page can apply it on load. Legacy passes
          // without a Notes reference simply clear and redirect.
          delete passes[domain];
          const values = { [PASS_KEY]: passes };
          if (stored.noteDay && stored.noteBlockId) {
            const pending =
              store[PENDING_PASS_END_KEY] &&
              typeof store[PENDING_PASS_END_KEY] === "object" &&
              !Array.isArray(store[PENDING_PASS_END_KEY])
                ? { ...store[PENDING_PASS_END_KEY] }
                : {};
            const id = `${stored.domain}:${stored.start}:${stored.noteBlockId}`;
            pending[id] = {
              id,
              domain: stored.domain,
              noteDay: stored.noteDay,
              noteBlockId: stored.noteBlockId,
              start: stored.start,
              endedAt: new Date(now).toISOString(),
            };
            values[PENDING_PASS_END_KEY] = pending;
          }
          await chrome.storage.local.set(values);
        }
        // No stored pass means another tab already ended it, or it
        // expired. This tab still returns to the block page, but
        // queues no second update and expiry keeps planned range.
      }
      await chrome.tabs.update(tabId, {
        url: chrome.runtime.getURL(
          `index.html#blocked?domain=${encodeURIComponent(host)}`,
        ),
      });
    } catch {
      // Tab already gone; the next navigation still blocks.
    }
  })();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    // Blocked navigations go to the block page, whichever tab they are in.
    redirectIfBlocked(tabId, changeInfo.url);
    // URL changes on the active tab can switch domains (SPA navigations too).
    restart();
  }
  if (changeInfo.status === "complete" && tab?.url) {
    injectPassPill(tabId, tab.url);
  }
});
chrome.tabs.onRemoved.addListener((tabId) => {
  recentRedirects.delete(tabId);
});
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId !== chrome.windows.WINDOW_ID_NONE) restart();
});

// While the user keeps browsing, close and re-open the session every minute
// so each minute lands in storage even if the worker is suspended right after.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) restart();
});
