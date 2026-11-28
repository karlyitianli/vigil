// Vigil synthetic data generator.
//
// Generates one fictional persona's session-level browsing for Dec 2025 to
// Nov 2026, with a fixed seed so the numbers are stable between runs.
// Run with: node scripts/generate-data.ts
//
// Output: src/data/sessions-YYYY-MM.json (one file per month),
//         src/data/domains.json, src/data/intentions.json
//
// The persona's story, baked into the numbers:
// - Weekday-heavy work use, lighter and later weekends
// - A late-night video habit that grows in the winter months
// - A Social intention from Mar 1, 2026 (under 5h/week): social time ramps
//   down across March and stays down
// - A News intention from Jun 1, 2026 (under 30 min/day)
// - A Reading intention for Q4 2026 (up 20% vs Q3)
// - A two-week vacation dip, Aug 8-21, 2026
// - A holiday shopping spike in November (and a smaller one in December)

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SEED = 42;
const OUT_DIR = fileURLToPath(new URL("../src/data/", import.meta.url));

// ---------- Seeded RNG (mulberry32) ----------
let state = SEED >>> 0;
function rng(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rand(min: number, max: number): number {
  return min + rng() * (max - min);
}
function normal(): number {
  // Box-Muller
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function noise(scale: number): number {
  return Math.exp(normal() * scale);
}

// ---------- Domain catalog ----------
type Profile = "work" | "morning" | "day" | "evening" | "latenight" | "anytime";

interface DomainDef {
  domain: string;
  category: string;
  base: number; // typical weekday minutes before persona scale
  lo: number; // typical session minutes, low
  hi: number; // typical session minutes, high
  profile: Profile;
  weekend: number; // weekend multiplier
}

const DOMAINS: DomainDef[] = [
  // Work
  { domain: "figma.com", category: "Work", base: 45, lo: 15, hi: 90, profile: "work", weekend: 0.12 },
  { domain: "notion.so", category: "Work", base: 25, lo: 5, hi: 40, profile: "work", weekend: 0.2 },
  { domain: "github.com", category: "Work", base: 20, lo: 5, hi: 35, profile: "work", weekend: 0.25 },
  { domain: "linear.app", category: "Work", base: 8, lo: 2, hi: 10, profile: "work", weekend: 0.1 },
  { domain: "docs.google.com", category: "Work", base: 15, lo: 5, hi: 30, profile: "work", weekend: 0.15 },
  { domain: "miro.com", category: "Work", base: 5, lo: 10, hi: 45, profile: "work", weekend: 0.05 },
  { domain: "loom.com", category: "Work", base: 4, lo: 3, hi: 15, profile: "work", weekend: 0.05 },
  { domain: "claude.ai", category: "Work", base: 15, lo: 3, hi: 20, profile: "day", weekend: 0.5 },
  { domain: "chatgpt.com", category: "Work", base: 10, lo: 2, hi: 15, profile: "day", weekend: 0.5 },
  // Communication
  { domain: "mail.google.com", category: "Communication", base: 12, lo: 1, hi: 8, profile: "day", weekend: 0.4 },
  { domain: "slack.com", category: "Communication", base: 25, lo: 1, hi: 12, profile: "work", weekend: 0.3 },
  { domain: "zoom.us", category: "Communication", base: 15, lo: 20, hi: 60, profile: "work", weekend: 0.05 },
  { domain: "discord.com", category: "Communication", base: 8, lo: 3, hi: 20, profile: "evening", weekend: 1.1 },
  { domain: "web.whatsapp.com", category: "Communication", base: 6, lo: 1, hi: 8, profile: "anytime", weekend: 1.0 },
  // Social
  { domain: "x.com", category: "Social", base: 22, lo: 2, hi: 15, profile: "anytime", weekend: 1.2 },
  { domain: "instagram.com", category: "Social", base: 18, lo: 3, hi: 18, profile: "evening", weekend: 1.25 },
  { domain: "reddit.com", category: "Social", base: 25, lo: 3, hi: 25, profile: "anytime", weekend: 1.2 },
  { domain: "facebook.com", category: "Social", base: 6, lo: 2, hi: 10, profile: "day", weekend: 1.1 },
  { domain: "linkedin.com", category: "Social", base: 5, lo: 2, hi: 10, profile: "work", weekend: 0.3 },
  // Video
  { domain: "youtube.com", category: "Video", base: 35, lo: 5, hi: 45, profile: "evening", weekend: 1.35 },
  { domain: "netflix.com", category: "Video", base: 22, lo: 25, hi: 95, profile: "evening", weekend: 1.4 },
  { domain: "twitch.tv", category: "Video", base: 8, lo: 10, hi: 60, profile: "evening", weekend: 1.3 },
  { domain: "vimeo.com", category: "Video", base: 3, lo: 3, hi: 20, profile: "day", weekend: 0.8 },
  { domain: "disneyplus.com", category: "Video", base: 7, lo: 25, hi: 90, profile: "evening", weekend: 1.4 },
  // News
  { domain: "nytimes.com", category: "News", base: 16, lo: 2, hi: 12, profile: "morning", weekend: 0.9 },
  { domain: "theguardian.com", category: "News", base: 11, lo: 2, hi: 12, profile: "day", weekend: 0.9 },
  { domain: "bbc.com", category: "News", base: 10, lo: 2, hi: 10, profile: "day", weekend: 0.9 },
  { domain: "cbc.ca", category: "News", base: 7, lo: 2, hi: 10, profile: "morning", weekend: 0.9 },
  { domain: "wsj.com", category: "News", base: 7, lo: 2, hi: 12, profile: "morning", weekend: 0.7 },
  // Reading
  { domain: "medium.com", category: "Reading", base: 10, lo: 3, hi: 15, profile: "day", weekend: 1.15 },
  { domain: "substack.com", category: "Reading", base: 12, lo: 3, hi: 18, profile: "morning", weekend: 1.15 },
  { domain: "theatlantic.com", category: "Reading", base: 6, lo: 4, hi: 15, profile: "day", weekend: 1.1 },
  { domain: "newyorker.com", category: "Reading", base: 5, lo: 4, hi: 18, profile: "evening", weekend: 1.2 },
  { domain: "feedly.com", category: "Reading", base: 8, lo: 3, hi: 12, profile: "morning", weekend: 1.0 },
  { domain: "aeon.co", category: "Reading", base: 4, lo: 5, hi: 20, profile: "evening", weekend: 1.2 },
  // Shopping
  { domain: "amazon.ca", category: "Shopping", base: 8, lo: 3, hi: 15, profile: "day", weekend: 1.2 },
  { domain: "amazon.com", category: "Shopping", base: 5, lo: 3, hi: 15, profile: "day", weekend: 1.2 },
  { domain: "ebay.com", category: "Shopping", base: 4, lo: 3, hi: 12, profile: "evening", weekend: 1.2 },
  { domain: "etsy.com", category: "Shopping", base: 4, lo: 3, hi: 12, profile: "evening", weekend: 1.2 },
  { domain: "bestbuy.ca", category: "Shopping", base: 3, lo: 2, hi: 10, profile: "day", weekend: 1.2 },
  // Reference
  { domain: "stackoverflow.com", category: "Reference", base: 8, lo: 2, hi: 10, profile: "work", weekend: 0.4 },
  { domain: "developer.mozilla.org", category: "Reference", base: 5, lo: 2, hi: 8, profile: "work", weekend: 0.4 },
  { domain: "wikipedia.org", category: "Reference", base: 9, lo: 2, hi: 12, profile: "anytime", weekend: 1.0 },
  { domain: "maps.google.com", category: "Reference", base: 4, lo: 1, hi: 5, profile: "day", weekend: 1.1 },
  { domain: "translate.google.com", category: "Reference", base: 3, lo: 1, hi: 4, profile: "day", weekend: 0.8 },
  // Other
  { domain: "open.spotify.com", category: "Other", base: 20, lo: 15, hi: 90, profile: "day", weekend: 0.9 },
  { domain: "strava.com", category: "Other", base: 3, lo: 1, hi: 5, profile: "evening", weekend: 1.3 },
  { domain: "weather.gc.ca", category: "Other", base: 2, lo: 1, hi: 3, profile: "morning", weekend: 1.0 },
  { domain: "archive.org", category: "Other", base: 3, lo: 3, hi: 15, profile: "evening", weekend: 1.1 },
];

const PERSONA_SCALE = 0.72;
const INTENTIONS = [
  {
    id: "social-cap-2026-03",
    label: "Social under 5 hours a week",
    category: "Social",
    type: "cap",
    limitMinutesPerWeek: 300,
    startDate: "2026-03-01",
  },
  {
    id: "news-cap-2026-06",
    label: "News under 30 minutes a day",
    category: "News",
    type: "cap",
    limitMinutesPerDay: 30,
    startDate: "2026-06-01",
  },
  {
    id: "reading-up-q4-2026",
    label: "Reading up 20 percent in Q4",
    category: "Reading",
    type: "increase",
    targetPercent: 20,
    startDate: "2026-10-01",
    baselineNote: "Baseline is the Q3 2026 daily average.",
  },
];

// ---------- Date helpers ----------
function fmtDate(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function dateKey(y: number, m: number, d: number): number {
  return y * 10000 + (m + 1) * 100 + d;
}

// ---------- Session start windows (minutes from midnight) ----------
function sampleStart(profile: Profile, weekend: boolean, winterLateNight: boolean): number {
  let p = profile;
  if (weekend && p === "work") p = "day";
  if (winterLateNight && p === "evening" && rng() < 0.35) p = "latenight";
  switch (p) {
    case "work":
      return rand(540, 1020);
    case "morning":
      return rand(390, 545);
    case "day":
      return rand(480, 1200);
    case "evening":
      return rand(1080, 1410);
    case "latenight":
      return rng() < 0.8 ? rand(1290, 1439) : rand(0, 60);
    default:
      return rand(420, 1439);
  }
}

// ---------- Generation ----------
interface Session {
  domain: string;
  category: string;
  start: string;
  minutes: number;
}

const byMonth = new Map<string, Session[]>();
let totalSessions = 0;
let totalMinutes = 0;

const start = new Date(Date.UTC(2025, 11, 1));
const end = new Date(Date.UTC(2026, 10, 30));

for (let t = start.getTime(); t <= end.getTime(); t += 86400000) {
  const dt = new Date(t);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth();
  const d = dt.getUTCDate();
  const dow = dt.getUTCDay();
  const weekend = dow === 0 || dow === 6;
  const key = dateKey(y, m, d);
  const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
  const winter = m === 11 || m === 0 || m === 1;
  const vacation = key >= 20260808 && key <= 20260821;
  const dayNoise = noise(0.15);

  if (!byMonth.has(monthKey)) byMonth.set(monthKey, []);
  const sessions = byMonth.get(monthKey)!;

  for (const def of DOMAINS) {
    // Skip probability: small-base domains do not appear every day.
    const skipProb = Math.min(0.8, Math.max(0, 0.9 - def.base / 12));
    if (rng() < skipProb) continue;

    let factor = PERSONA_SCALE * dayNoise * noise(0.35);
    if (weekend) factor *= def.weekend;
    if (vacation) factor *= def.category === "Work" ? 0.04 : 0.35;
    if (winter && def.category === "Video") factor *= 1.25;

    // Intention effects
    if (def.category === "Social" && key >= 20260301) {
      const ramp = key < 20260401 ? 1 - 0.45 * ((d - 1) / 31) : 0.55;
      factor *= ramp;
    }
    if (def.category === "News" && key >= 20260601) factor *= 0.75;
    if (def.category === "Reading" && key >= 20261001) factor *= 1.22;

    // Shopping seasonality
    if (def.category === "Shopping") {
      if (m === 10) factor *= 2.2;
      else if (m === 11) factor *= 1.4;
    }

    const target = def.base * factor;
    if (target < 1) continue;

    const avgSession = (def.lo + def.hi) / 2;
    const count = Math.max(1, Math.round(target / avgSession));
    // Scale sampled durations so the day's realised total tracks the target;
    // without this, long-session domains ignore the factor changes entirely.
    const correction = target / (count * avgSession);
    for (let i = 0; i < count; i++) {
      const minutes = Math.max(1, Math.min(120, Math.round(rand(def.lo, def.hi) * noise(0.2) * correction)));
      const startMin = Math.floor(sampleStart(def.profile, weekend, winter));
      const hh = String(Math.floor(startMin / 60)).padStart(2, "0");
      const mm = String(startMin % 60).padStart(2, "0");
      sessions.push({
        domain: def.domain,
        category: def.category,
        start: `${fmtDate(y, m, d)}T${hh}:${mm}:00`,
        minutes,
      });
      totalSessions++;
      totalMinutes += minutes;
    }
  }
}

// ---------- Write output ----------
mkdirSync(OUT_DIR, { recursive: true });
for (const [month, sessions] of [...byMonth.entries()].sort()) {
  sessions.sort((a, b) => (a.start < b.start ? -1 : 1));
  writeFileSync(`${OUT_DIR}sessions-${month}.json`, JSON.stringify(sessions, null, 1) + "\n");
}
writeFileSync(
  `${OUT_DIR}domains.json`,
  JSON.stringify(
    DOMAINS.map(({ domain, category }) => ({ domain, category })),
    null,
    1
  ) + "\n"
);
writeFileSync(`${OUT_DIR}intentions.json`, JSON.stringify(INTENTIONS, null, 1) + "\n");
console.log(`Wrote ${byMonth.size} monthly files to ${OUT_DIR}`);
console.log(`Sessions: ${totalSessions}, total ${(totalMinutes / 60).toFixed(1)} hours over 365 days`);

// ---------- Verification stats ----------
function* allSessions(): Generator<Session> {
  for (const sessions of byMonth.values()) yield* sessions;
}
function sumWhere(fn: (s: Session) => boolean): number {
  let sum = 0;
  for (const s of allSessions()) if (fn(s)) sum += s.minutes;
  return sum;
}
function monthOf(s: Session): string {
  return s.start.slice(0, 7);
}
function inRange(s: Session, from: string, to: string): boolean {
  const d = s.start.slice(0, 10);
  return d >= from && d <= to;
}

const catTotals = new Map<string, number>();
for (const s of allSessions()) catTotals.set(s.category, (catTotals.get(s.category) ?? 0) + s.minutes);
console.log("\nCategory share of the year:");
for (const [c, mins] of [...catTotals.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${c.padEnd(14)} ${(mins / 60).toFixed(0).padStart(5)} h  ${((mins / totalMinutes) * 100).toFixed(1)}%`);
}

const monthly = new Map<string, number>();
for (const s of allSessions()) monthly.set(monthOf(s), (monthly.get(monthOf(s)) ?? 0) + s.minutes);
console.log("\nMonthly totals (hours):");
for (const [mo, mins] of [...monthly.entries()].sort()) {
  console.log(`  ${mo}  ${(mins / 60).toFixed(1)}`);
}

const socialFeb = sumWhere((s) => s.category === "Social" && inRange(s, "2026-02-01", "2026-02-28")) / 4;
const socialMay = sumWhere((s) => s.category === "Social" && inRange(s, "2026-05-01", "2026-05-31")) / 4.43;
console.log(`\nSocial per week: Feb 2026 ${(socialFeb / 60).toFixed(1)} h, May 2026 ${(socialMay / 60).toFixed(1)} h (intention: under 5 h)`);
const newsMay = sumWhere((s) => s.category === "News" && inRange(s, "2026-05-01", "2026-05-31")) / 31;
const newsJul = sumWhere((s) => s.category === "News" && inRange(s, "2026-07-01", "2026-07-31")) / 31;
console.log(`News per day: May 2026 ${newsMay.toFixed(0)} min, Jul 2026 ${newsJul.toFixed(0)} min (intention: under 30)`);
const readQ3 = sumWhere((s) => s.category === "Reading" && inRange(s, "2026-07-01", "2026-09-30")) / 92;
const readQ4 = sumWhere((s) => s.category === "Reading" && inRange(s, "2026-10-01", "2026-11-30")) / 61;
console.log(`Reading per day: Q3 2026 ${readQ3.toFixed(0)} min, Oct-Nov 2026 ${readQ4.toFixed(0)} min (${(((readQ4 - readQ3) / readQ3) * 100).toFixed(0)}% change, intention: +20%)`);
const augDip = sumWhere((s) => inRange(s, "2026-08-08", "2026-08-21")) / 14;
const augNorm = sumWhere((s) => inRange(s, "2026-07-20", "2026-08-02")) / 14;
console.log(`Vacation check, total per day: Jul 20-Aug 2 ${(augNorm / 60).toFixed(1)} h, Aug 8-21 ${(augDip / 60).toFixed(1)} h`);
