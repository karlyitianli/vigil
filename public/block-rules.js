// Shared declarativeNetRequest rule builder for the simple block flow.
// Imported by the MV3 service worker (background.js, module worker) and
// unit-tested from src/lib/rules.test.ts, so the tested logic is the
// shipped logic, not a copy.
//
// One redirect rule per blocked entry. The regex captures the matched
// host so subdomains keep their own name on the block page:
// mail.google.com blocked via a google.com entry lands on
// #blocked?domain=mail.google.com. The path is dropped on purpose:
// preserving it would need URL encoding inside regexSubstitution, and
// Continue anyway already returns to the domain root. Lookalikes never
// match: the host must equal the entry or end with "." plus the entry,
// anchored at the scheme, so notgoogle.com and
// google.com.example.com stay untouched.
//
// A live intent pass becomes an allow rule at higher priority for the
// pass domain. Expired passes produce no rule, so the block resumes on
// the next navigation after the expiry alarm rebuilds the rule set.
//
// karls.design is excluded: it hosts the Vigil web demo, and a redirect
// rule there would loop the dashboard into its own block page. The
// extension pages themselves are chrome-extension:// URLs, which the
// https? regex never matches.

export const BLOCKED_KEY = "vigil.blocked.v1";
export const PASS_KEY = "vigil.pass.v1";
export const OWN_DOMAIN = "karls.design";

const BLOCK_ID_BASE = 1000;
const PASS_ID_BASE = 2000;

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
  return { domain, task: raw.task, start: raw.start, expiry: raw.expiry };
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

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Build the full dynamic rule set from stored state. Ids are assigned
 * in sorted domain order, so the same stored state always produces the
 * same rules; the worker replaces the whole set atomically on change.
 */
export function buildBlockRules({ blocked, passes, now, extensionId }) {
  const rules = [];
  parseBlockedValue(blocked).forEach((domain, index) => {
    rules.push({
      id: BLOCK_ID_BASE + index,
      priority: 1,
      action: {
        type: "redirect",
        redirect: {
          regexSubstitution: `chrome-extension://${extensionId}/index.html#blocked?domain=\\1`,
        },
      },
      condition: {
        regexFilter: `^https?://((?:[a-z0-9-]+\\.)*${escapeRegExp(domain)})(?::\\d+)?(?:[/?#].*)?$`,
        resourceTypes: ["main_frame"],
      },
    });
  });
  const livePasses = Object.values(parsePassMap(passes))
    .filter((pass) => Date.parse(pass.expiry) > now)
    .sort((a, b) => a.domain.localeCompare(b.domain));
  livePasses.forEach((pass, index) => {
    rules.push({
      id: PASS_ID_BASE + index,
      priority: 2,
      action: { type: "allow" },
      condition: {
        requestDomains: [pass.domain],
        resourceTypes: ["main_frame"],
      },
    });
  });
  return rules;
}

/** Earliest future pass expiry in ms, or null when no pass is live. */
export function nextPassExpiry(passes, now) {
  const expiries = Object.values(parsePassMap(passes))
    .map((pass) => Date.parse(pass.expiry))
    .filter((expiry) => expiry > now);
  return expiries.length ? Math.min(...expiries) : null;
}
