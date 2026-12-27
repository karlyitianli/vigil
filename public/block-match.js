// Shared blocked-domain matcher for the simple block flow.
// Imported by the MV3 service worker (background.js, module worker) and
// unit-tested from src/lib/block-match.test.ts, so the tested logic is
// the shipped logic, not a copy.
//
// Blocking is a no-prompt tab redirect (Karl, Dec 24, 2026): the worker
// watches tab URL changes with the tabs permission Vigil already has
// and sends blocked navigations to the block page. No host permission,
// no declarativeNetRequest, so blocking a site never prompts. The
// trade-off against request-level redirect is timing: tabs.onUpdated
// fires as the navigation commits, so the blocked page can flash
// briefly before the block page replaces it.
//
// A blocked entry covers itself and its subdomains, preserving the
// matched host for the block page: mail.google.com blocked via a
// google.com entry lands on #blocked?domain=mail.google.com.
// Lookalikes never match: notgoogle.com and google.com.example.com
// stay untouched. A live intent pass for the host (or a parent of it)
// lets the navigation through; an expired pass does not, and expiry
// needs no alarm because the check runs at navigation time.
//
// karls.design is excluded: it hosts the Vigil web demo, and blocking
// it would loop the dashboard into its own block page. Extension
// pages and non-http(s) schemes never match.

export const BLOCKED_KEY = "vigil.blocked.v1";
export const PASS_KEY = "vigil.pass.v1";
export const PENDING_PASS_END_KEY = "vigil.pendingPassEnd.v1";
export const OWN_DOMAIN = "karls.design";

export function normalizeDomain(value) {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

export function isValidDomain(domain) {
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
    domain,
  );
}

function isOwnDomain(domain) {
  return domain === OWN_DOMAIN || domain.endsWith(`.${OWN_DOMAIN}`);
}

/** Accept the array the dashboard mirrors, or a JSON string of it. */
export function parseBlockedValue(value) {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return [
    ...new Set(
      parsed
        .map(normalizeDomain)
        .filter((domain) => isValidDomain(domain) && !isOwnDomain(domain)),
    ),
  ].sort();
}

function cleanPass(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const domain = normalizeDomain(raw.domain);
  if (!isValidDomain(domain) || isOwnDomain(domain)) return null;
  if (typeof raw.task !== "string") return null;
  if (Number.isNaN(Date.parse(raw.start)) || Number.isNaN(Date.parse(raw.expiry)))
    return null;
  return {
    domain,
    task: raw.task,
    start: raw.start,
    expiry: raw.expiry,
    ...(typeof raw.noteDay === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.noteDay)
      ? { noteDay: raw.noteDay }
      : {}),
    ...(typeof raw.noteBlockId === "string" && raw.noteBlockId
      ? { noteBlockId: raw.noteBlockId }
      : {}),
  };
}

/**
 * Pass store shape: a map keyed by domain, { "mail.google.com": pass }.
 * The legacy single-record shape (one pass object) migrates into a
 * one-entry map. Accepts the object or a JSON string of either shape.
 */
export function parsePassMap(value) {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const legacy = cleanPass(parsed);
  if (legacy) return { [legacy.domain]: legacy };
  const out = {};
  for (const raw of Object.values(parsed)) {
    const pass = cleanPass(raw);
    if (pass) out[pass.domain] = pass;
  }
  return out;
}

/** True when host equals entry or sits under it. */
function covers(entry, host) {
  return host === entry || host.endsWith(`.${entry}`);
}

/** True when a live pass covers this host. */
export function hasLivePass(host, passes, now) {
  return Object.values(parsePassMap(passes)).some(
    (pass) => covers(pass.domain, host) && Date.parse(pass.expiry) > now,
  );
}

/** The live pass covering a URL's host, or null. Used by the worker
    to decide whether to inject the pass pill after navigation. */
export function livePassForUrl(url, passes, now) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const host = normalizeDomain(parsed.hostname);
  if (!isValidDomain(host) || isOwnDomain(host)) return null;
  return (
    Object.values(parsePassMap(passes)).find(
      (pass) => covers(pass.domain, host) && Date.parse(pass.expiry) > now,
    ) ?? null
  );
}

/**
 * Decide a navigation: returns the matched host to show on the block
 * page, or null to let the navigation through. Only http(s) URLs are
 * considered; the path is dropped, Continue anyway returns to the
 * domain root through Choose intent.
 */
export function blockedHostForUrl(url, blocked, passes, now) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const host = normalizeDomain(parsed.hostname);
  if (!isValidDomain(host) || isOwnDomain(host)) return null;
  if (!parseBlockedValue(blocked).some((entry) => covers(entry, host))) {
    return null;
  }
  if (hasLivePass(host, passes, now)) return null;
  return host;
}
