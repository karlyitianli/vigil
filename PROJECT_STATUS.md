# Vigil — PROJECT_STATUS

Last updated: December 22, 2026

Keeping watch over your screen time. A screen-time dashboard designed as a browser
new-tab experience, built from Karl's Figma frame (file `A4CsGQTAvsSevONxVLFbNj`,
node `69:7245`). Live at https://karls.design/vigil.

## Stack

- Vite + React + TypeScript, Tailwind v4, shadcn/ui (repo's existing primitives)
- IBM Plex Sans throughout
- Vitest (17 passing)
- Deploy: `main` → GitHub Actions → `gh-pages` → karls.design/vigil
- Data: generated dataset in `src/data/load.ts` (365 days of sessions), aggregated by `src/lib/aggregate.ts`

## Milestones

1. **Frontend rebuild from the Figma frame.** Replaced the repo's previous screens with
   the new-tab dashboard: period selector (Today / Week / Month / Quarter / Year),
   time card, top-sites table (Rank, Website, Category, Time spent, Share) with
   rows-per-page pagination (10/25/50).
2. **Typography one-to-one.** IBM Plex Sans matched to the frame: digits 80/600,
   tab labels 20/500, "Top sites" 18/500, table rows 14, header row 12.
3. **shadcn/ui alignment.** Rebuilt on the repo's existing shadcn primitives
   (Tabs, Card, Table, Badge, Button) instead of hand-rolled markup.
4. **Digit overflow fix.** Digit-pair columns hold the frame's fixed 112px and grow
   only when 3-digit hours need it; 2-digit views stay pixel-identical. Table rows
   tightened to the frame's 34px.
5. **Tab interaction: sliding pill.** Labels are fixed; the active pill background
   slides under the active tab (200ms ease). Pill sits 24px from neighbor labels
   (frame specifies 32; tuned per Karl, the design counterpart).
6. **Favicon.** Solid cobalt `#1F53FF` circle (`public/favicon.svg`).
7. **Sortable table columns.** Every column header sorts on click (Phosphor
   `ArrowsDownUp` when unsorted, `ArrowUp`/`ArrowDown` when sorted). First click
   applies the column's natural direction (numbers big-to-small, words a-to-z), then
   toggles, then back to default. Rank shows each site's true rank; pagination resets
   on sort; the share bar scale stays anchored to the busiest site.
8. **Row hover.** Hovering a row tints it `#EEEEF0`; hovering the website cell
   underlines the domain with a dotted gray (`#A1A1AA`, 2px) underline and shows the
   pointer cursor, per frame "Vigil / 02 · Domain hover".
9. **Live timer.** Seconds tick up from each period's total from page load; one
   shared clock across tab switches. Colons pulse on a 1s cycle
   (`prefers-reduced-motion` respected).

## Tasks

### Done
- [x] Replace the existing frontend with the Figma frame; deploy to karls.design/vigil
- [x] IBM Plex Sans, type scale matched one-to-one to the frame
- [x] Rebuild on shadcn primitives
- [x] Fix hour digits bleeding into the colon (grow-on-demand columns)
- [x] Fix tab jumpiness (fixed labels + sliding pill)
- [x] Tune pill-to-neighbor gap to 24px
- [x] Cobalt #1F53FF circle favicon
- [x] Blinking colons + live seconds accrual
- [x] Sortable column headers (Phosphor sort icons)
- [x] Row hover: row tint + dotted underline on the website cell
- [x] Header sort v2: no default icon, full-cell hover fill (#EEEEF0), full-width click target
- [x] Time logic rules (Karl's Dec 9 spec): Today resets to 00:00:00 when the
      local day rolls over (accrual re-anchors to midnight); Week/Month/Quarter/
      Year show a days unit up front (DD:HH:MM:SS); weeks now start Sunday
      (dates.ts startOfWeek, tests updated)
- [x] README extension section now covers getting the code (Download ZIP or
      clone) and Node/npm install, so it is self-contained for a fresh machine
- [x] Theme pinned to light in src/main.tsx: the OS dark preference was
      flipping the document to .dark on dark-mode systems (Brave new-tab
      included), putting light shadcn foreground text on the pinned white
      layout and washing out the active tab. Dark mode returns only after it
      is designed.
- [x] Fonts bundled locally: IBM Plex Sans 400/500/600 now ships inside the
      build via @fontsource/ibm-plex-sans; index.html no longer pulls the
      Google Fonts stylesheet. MV3 extension pages cannot fetch remote
      resources, so the new-tab page silently fell back to system-ui.
      Bundled woff2 files render identically in the web app and the extension,
      offline included.
- [x] Background tracker (MV3 service worker, public/background.js): records
      seconds per domain per local day in chrome.storage.local under
      "tracker". Tab switches, URL changes, window focus, and idle state
      (60s threshold; locked also pauses) close and re-open the session;
      time crossing local midnight splits into the day it happened in; a
      1-minute alarm bounds loss if the worker is suspended. Manifest gains
      tabs/idle/storage permissions. Only http/https counts: chrome:// pages
      and Vigil's own new tab never accrue.
- [x] Data seam (load.ts): loadDataset() serves the tracker's real sessions
      in the extension (categories via the domains map, "Other" fallback)
      and the sample fixtures on the web; "today" is the device's local day
      in the extension, so periods key off real dates. The Today clock reads
      the tracker's live total every second and skips page-load accrual, so
      the number is the tracker's truth rather than dashboard dwell time.
      Empty data renders the existing empty state.
- [x] Chrome MV3 extension shell for testing in Brave: root manifest.json
      (new-tab override), `npm run build:extension` -> dist-extension/ with
      relative paths; README "Test as an extension in Brave" section with
      load-unpacked steps
- [x] Share column polish: bar-to-percent gap 12px to 4px (gap-1), header renamed
      "Share of time" for clarity
- [x] Cell padding pass: 16px insets on Rank/Website/Category/Time spent; Share column
      content now sums to exactly its 220px width (was overflowing 16px, pressing the edge)
- [x] PROJECT_STATUS.md (this file)
- [x] Responsive breakpoints per the Figma file (1440 / 1280 / 768 / 390):
      content stays a fixed 984px column down to 1280 (container max 1024px,
      20px gutters); below 1024 it goes fluid with 56px gutters (768 frame
      shows a ~660px column); below 768 the table drops the Category and
      Share-of-time columns, keeping Rank / Website / Time spent, and the
      period tabs and timer digits shrink so nothing overflows at 390px;
      the rows-per-page control hides on phones (page count + arrows stay)
- [x] IBM Plex Sans promoted to the primary font at the Tailwind theme
      level: --font-sans was still the system stack, so the html preflight
      rule and any font-sans utility resolved to system fonts even though
      the body rule carried Plex. The theme variable is now
      "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif, so Plex is
      primary and the system stack is only a fallback everywhere.
- [x] Dark mode by default per the Figma frame (node 86-2): the .dark
      palette replaced with the frame's charcoal set (#111114 field, #1C1C20
      cards, #2E2E34 borders, #F2F2F4 text, #8A8A93 muted, #262A3A active
      tab pill, #8B9CF5 periwinkle share bars, #2D3A6B active page button),
      all hardcoded light utilities moved onto the shadcn tokens, .dark
      pinned in main.tsx (no OS sniffing), theme-color meta set to #111114.
      Light :root tokens kept for the future toggle.
- [x] Repo hygiene: the candle zoom screenshot used for visual verification
      was accidentally committed with the README change; removed it and
      gitignored tmp-view/.
- [x] README: added the karls.design/vigil sample-data preview line to the
      install section (install steps for a friend were already documented).
- [x] Gust interaction ported from Karl's blue-gust.html: a flame-wrap
      wrapper takes a pointer-driven shiver (layered-sine tip jitter, a
      slight scaleY duck, halo flare via filter brightness) whose strength
      follows proximity and pointer speed and eases back on leave; a tap
      on the flame gives one sharp gust. Motion keyframes updated to the
      file's versions: uneven 4.7s height breathing, jittered 6s sway,
      new 3.1s brightness flicker, halo now breathes over 4s instead of
      strobing. Skipped entirely under prefers-reduced-motion. Scale-
      compensated rim/melt-pool weights kept.
- [x] Candle detail weights scale-compensated: at the 80px downscale the
      2px top rim and soft melt pool fell below a pixel, so the top read
      soft instead of flat. Rim bumped to 10px #CFCFD4, top ellipse edge
      darkened, melt pool contrast raised (0.85 center, 30px/0.7 shadow) so
      the small candle reads like the full-size reference.
- [x] Candle pseudo-element fix: the ported CSS set position:absolute but
      not content:"" on the ::before/::after rules (the original demo got it
      from a wildcard), so the top ellipse, melt-pool shadow, flame glow
      ring and glow core never rendered. content:"" added to all four.
- [x] Animated candle component above the tabs (Karl's candle pen: white
      wax, blue flame), CSS in index.css under the .vigil-candle prefix,
      scaled to an 80px slot with a bottom-anchored transform, animations
      disabled under prefers-reduced-motion.
- [x] All five period clocks share the tracker's focus rule: Week/Month/
      Quarter/Year still ran the old unconditional page-load stopwatch, so
      they ticked even while the dashboard was focused. They now accrue from
      the same unfocused-only gate and re-anchor on the same changed tracker
      read as Today, and each period's base carries today's post-snapshot
      tracked minutes, so the clocks freeze together and reconcile
      (Week minus Today stays the days before today).
- [x] Whole-second clock: the tracker hands the dashboard fractional minutes
      (seconds / 60), which TimeCard split into segments without flooring, so
      Today rendered 44.57 and could render a float artifact
      (15.700000000000003) that overflowed the card. The clock now floors its
      total once, so every segment is a whole number.
- [x] Service worker crash fix: manifest.json was missing the "alarms"
      permission, so chrome.alarms was undefined and background.js threw at
      load ("Cannot read properties of undefined (reading 'onAlarm')",
      service worker registration status 15). The tracker never started, so
      the dashboard kept showing the sample data. "alarms" is now in
      permissions; a fresh build registers the worker cleanly.
- [x] Tracker idle fix: the worker kept an in-memory "user is active" flag that
      resets to active every time the suspended service worker wakes, so after
      its first suspension the 1-minute alarm kept crediting ~60s per wake-up
      while the user was away. arm() now asks chrome.idle.queryState for the
      live state at every wake and only arms when the user is genuinely active;
      the in-memory flag is gone.
- [x] Manifest description updated to "Helping you stay watchful of your
      internet time." (Karl's wording)
- [x] Today clock ticks again: the Today card read only the tracker's stored
      minutes, which change only when the service worker flushes, so its seconds
      stood still while the Week/Month/Quarter/Year cards ticked off a local
      page-load stopwatch. The live clock now accrues locally, anchored to the
      timestamp of each changed tracker read (no double-counting), and only
      while the dashboard tab does not have focus, matching the tracker's rule
      that Vigil's own new tab never counts. Wall-clock deltas (not tick
      counts) keep throttled background tabs accurate.
- [x] Parked-time fix in the tracker: the armed session lived only in service
      worker memory, so while the user stayed on one site the suspended worker
      lost it at every wake and the alarm re-armed from zero, recording almost
      nothing. The armed session is now mirrored to chrome.storage
      (activeSession); a wake adopts it, closes it, and re-arms. Wakes that
      find the user idle or locked drop the session rather than credit time we
      cannot vouch for; sessions older than 2 minutes (laptop sleep) are stale
      and dropped.
- [x] Extension icon: manifest.json had no icons key, so brave://extensions
      showed the generic letter tile. Added icon-16/32/48/128.png in public/
      (resized from the flame favicon) and the icons block in manifest.json
      (the first push missed the manifest edit; this commit adds it); the
      new-tab page and card now show the flame.
- [x] Favicon is Karl's blue flame mark: 512px favicon.png plus a 180px
      apple-touch-icon in public/, the old favicon.svg removed. index.html
      links both (relative ./ paths, so the web build under /vigil/ and the
      extension new tab both resolve); extension manifest icons unchanged.
- [x] dist-extension removed from git and gitignored: it is build output, and
      committed hashes kept colliding with local builds on pull (checkout +
      clean of the folder fixes any clone stuck on the old conflict). Clone
      users build it with `npm run build:extension` per the README.

### Open
- [ ] Design call: >99h periods run wider than the frame's fixed digit columns —
      shrink the digits vs let columns grow (pending Karl)
- [ ] Historical backfill for the tracker (it records from install forward; no history before that)
- [ ] Dark mode (theme-color metas already cover both schemes; page styles are light-only)
- [x] README: FAQ section (what Vigil is, who/why, how tracking works, what doesn't count, what's recorded, privacy and data location, Today reset, period displays, web vs extension data, install pointer); refreshed stale Current state / Next up / extension notes to match the shipped tracker

## Publishing to the Chrome Web Store (plan, Dec 10; refreshed Dec 13)

Estimated work: 1 to 2 hours of prep, a one-time $5 developer fee, then a
Google review wait (usually a few days, up to a few weeks for sensitive
permissions; contact developer support if pending over 3 weeks).

Steps:

1. Register as a Chrome Web Store developer at the Developer Dashboard;
   one-time $5 fee, no yearly or per-item fees. Gotchas (checked against
   Google's docs, Nov 2026): the Google account needs 2-Step Verification on
   before publishing; the account email cannot be changed after signup, so
   pick it deliberately (karl.yitian.li@gmail.com or a dedicated address);
   new publishers are capped at two published extensions at first; a trader
   declaration is part of the first-submission flow.
2. Package: zip the contents of `dist-extension/` (manifest.json at the zip
   root). Bump the version in manifest.json per release (currently 0.1.0).
3. Store listing: 128x128 icon (we already build dist-extension/icon-128.png),
   1 to 5 screenshots at 1280x800 (capture them from the dashboard), short and
   detailed descriptions, category (Productivity), language.
4. Privacy tab: data-usage disclosure (Vigil collects nothing; everything stays
   in chrome.storage.local), justifications for the `tabs`, `idle`, and
   `storage` permissions. Because `tabs` reads page URLs, a privacy policy URL
   is likely required; host a short static page at karls.design/vigil/privacy.
5. Submit and wait for review.
6. Republishing after changes (easy, no re-registration): bump the version in
   manifest.json, re-zip `dist-extension/`, upload the zip on the item's
   Package tab, and submit for review again. Update reviews are usually
   quicker than the first (hours to a couple of days); new permissions or a
   large code diff draw a longer look, and adding permissions makes Chrome
   ask users to re-approve them on update. Users keep the last published
   version until the new one passes.

Option: publish as "unlisted" (reachable by link, not searchable) if we want it
off the public store listing; same review.

Sources (official, checked Dec 13):
- Register your developer account: https://developer.chrome.com/docs/webstore/register
- Chrome Web Store publishing overview (submit, privacy practices tab): https://developer.chrome.com/docs/webstore

## Domain hover card with clickable URL paths (Dec 10, late)

Implements Figma frame 75-257 ("Vigil / 02 · Domain hover"):

- Top sites: hovering a domain opens the "URL paths" hover card (shadcn
  hover-card added). Each path is a numbered row with an external-link icon;
  clicking opens https://<domain><path> in a new tab. Domains without path
  data show no card.
- Data: summarize() takes an optional pathsByDomain map and attaches the top
  6 paths per domain. Fixtures add demo paths for linkedin.com, github.com,
  netflix.com, and youtube.com; linkedin matches the frame exactly
  (/feed 38 min, /jobs 20 min of its 58).
- Tracker: the background worker also records pathname-only page paths under
  a separate "paths" bucket (top 8 per domain per day). The query string and
  fragment are never recorded. README's "what it records" copy updated.
- Extension mode: loadDataset() aggregates the paths bucket into the same
  shape (lifetime top paths; period filtering is a possible follow-up).
- Theme note: the Figma frame shows the light theme; the card is built on the
  app's theme tokens, so it renders dark under the dark default pending
  Karl's call.

## Row click-through and hover polish (Dec 10, late, round 2)

Karl's feedback on the hover card:

- Hovered path text goes white in the dark theme (light keeps the frame's
  blue); the row highlight and white icon already carry the hover state.
- Clicking a top-sites row opens that domain's root (https://<domain>) in a
  new tab; the cursor reflects it.
- A 16px Phosphor ArrowUpRight sits right of the domain name, fading in on
  row hover in the foreground color (white under the dark default).

## Visits column (Dec 10, late)

Karl asked for a Visits column on the top-sites table.

- A visit is one continuous run on a domain: the tracker bumps a new
  "visits" bucket ({day: {domain: count}}) only when a session starts on a
  domain the user was not just on, so minute-by-minute alarm wakes on the
  same site stay one visit, and a return after idle counts as a new visit.
- The fixtures already carry one session row per visit, so the column reads
  straight off the rollup there; the extension passes the visits bucket
  through summarize()'s new visitsByDomain argument, because its folded
  one-row-per-day data would otherwise count days, not visits.
- Column placement: between Time spent and Share of time, hidden on mobile,
  sortable like the rest.
- Like the paths hover card, extension visit totals span all recorded days
  rather than the active range, which the prototype accepts.

## Header hover fix (Dec 10, late)

Karl flagged that the table column headers showed no hover state. The
header row is already muted, so the buttons' hover:bg-muted was invisible.
They now hover to foreground/5, the same treatment as the pager buttons.
Karl then caught the pager's own page-number buttons doing the same thing;
they hover to foreground/10 too (the active page keeps its solid pill).
Round three: the carets' shadcn ghost variant carried a dark:hover tint of
its own that was overriding the override, so they showed nothing in the
dark theme; they now set both the light and dark hover keys to
foreground/10. The header and page-number hovers also went from /5 to /10,
which reads over a muted background (a /5 white tint did not).

## Hover-card click fix (Dec 10, late)

Karl hit a two-tab bug: clicking a URL path also fired the row's
open-the-root handler. Radix portals the card into the DOM at <body>, but
React still bubbles its events up the component tree, and the content is
declared inside the row's JSX, so the path click reached the TableRow
onClick. The card content now stops propagation, so clicks inside the card
never open the root.

## Period-scoped visits, paths, and full-width bars (Dec 12)

Karl caught two display bugs from real tracking data. The share-of-time bar
capped the longest bar at 61% of the track, a constant ported from the Figma
mockup (its longest bar filled 78.43px of the 128px track), so a 100.0% share
still showed a 61% fill; the bar now scales the busiest site to the full
track. Visits were aggregated across every day ever recorded, so the Today
view showed all-time counts (64 visits for 4 minutes); visitsFromTracker and
pathsFromTracker now take a set of day keys, and App scopes both to the
selected period. The URL-paths hover card was period-agnostic for the same
reason and now follows the active tab too. The fixtures carry no per-day
buckets and keep their static data. Tracker note, not yet fixed: accrual
stops after 60s without input, so passive video watching (Netflix) is
undercounted; candidate fix is crediting time while a tab in the focused
window is audible, pending Karl's design call.

## Clock holds when the tracker goes quiet (Dec 12, later)

Follow-up from the same audit. The dashboard's live clock accrued wall
clock while its tab was in the background, with no tie to the tracker: if
nothing was being tracked (idle, video, away), the read stopped changing
but the clock kept counting, drifting away from the tracker's own numbers
(the same family of bug as the all-time visits). TimeCard now draws local
accrual from a 120-second budget that starts at the last changed tracker
read, mirroring the tracker's staleness rule: while Karl browses elsewhere
the tracker flushes every minute and the budget keeps refilling, so
nothing changes when data is flowing; when the tracker goes quiet the
clock holds instead of inventing time. Still open as a design call, not
fixed here: the tracker stops accruing after 60 seconds without input, so
passive video watching (Netflix) undercounts; candidate fix is crediting
time while a tab in the focused window is audible.

## Bars are the label; media keeps accrual alive (Dec 12, midday)

Karl redefined the share-of-time bar: the fills should sum to 100%, each
one equal to its row's real share of the period's time (one site on Today
= a full bar). Fo's previous build scaled bars relative to the busiest
site instead, so they did not sum to 100%; the fill is now row.share
directly and the topMinutes scale is gone. And per Karl's go, the tracker
now credits time while a tab is playing audio: when idle or locked, an
audible tab in the last-focused window (else any audible tab) keeps the
session alive and its own domain earns the time, so passive Netflix or
YouTube watching and listening no longer drop off after 60 seconds
without input. Tradeoff to watch: leaving audio playing on a locked
machine keeps crediting that domain until it stops.

## Fixtures moved into a lazy chunk (Dec 12, afternoon)

Karl asked for a staff-engineer pass on architecture and performance. Audit findings: the main bundle was 1.63 MB, and 1.5 MB of it was the 12 fixture month files (sessions-2025-12..2026-11), statically imported and parsed on every new-tab open even in the extension, where fixtures are never used. Fix: `src/data/load.ts` now loads the 12 session files behind dynamic imports (`sessionFixtures()`), so Rolldown emits them as separate lazy chunks fetched only when the dashboard falls back to fixture data. Main bundle: 1.63 MB → 372 KB (gzip 116 KB); the extension now parses only the app + React on open. `SESSIONS` is no longer a static export; tests load fixtures via `await sessionFixtures()`. Verified: 3 test files / 25 tests pass; both web and extension builds green.

## Day-keyed tracker storage; scoped dashboard reads (Dec 12, ~10:45am)

Items 2 and 3 of the performance pass. The tracker previously kept the whole
history in three single buckets ("tracker"/"paths"/"visits"), so every wake
(every minute alarm, every tab URL change, every focus change) read and
rewrote all of it, and the dashboard's one-second clock poll deserialized the
entire history each tick. Now:

- background.js writes one storage key per local day (`tracker:<day>`,
  `paths:<day>`, `visits:<day>`), so each write touches only today.
- The legacy single buckets are merged into per-day keys on the first wake
  (summing, so a partial migration neither loses nor doubles time), then
  removed.
- Days older than 400 (Year view plus buffer) are pruned once per local day
  so storage stays bounded; the marker is written only after a successful
  pass.
- load.ts reassembles per-day keys with splitDayKeys() for the one-time
  initial load, falls back to the legacy buckets until migration runs, and
  readTrackedMinutes() now reads exactly one key per poll instead of the
  full history every second.

Tests: 27 pass (new splitDayKeys and readTrackedMinutes scoping tests). Both
builds green. Extension users: git pull, npm run build:extension, reload in
brave://extensions; existing history migrates automatically.

## Deploy-swap resilience: lazy chunks retry once (Dec 12, ~11am)

During today's deploys the demo went blank for a stretch: a deploy swaps the
asset set, a cached index.html can point at a deleted main bundle, and a
fresh page can 404 a lazy fixture chunk mid-swap. Two small fixes:

- load.ts: each month-file import is a thunk retried once after 400 ms, and
  a failed batch clears the cached promise so a later call retries.
- App.tsx: loadDataset retries once after 1 s before giving up.

27 tests pass; both builds green.

## Tasks page on the carousel (Dec 15, ~10:50am)

Karl's Dec 15 concept, built on the demo first: the bottom carousel now pages
between exactly two views, Timer and Tasks (two dots; period selector and
candle stay put). The Tasks card:

- Same card shell and exact height as the timer card (165px on md), with a
  hidden-scrollbar list that scrolls inside.
- Two flat ongoing columns, Not started and Done, no dates. Checking a task
  moves it into Done (periwinkle circle, white check); unchecking returns it.
- Apple-Notes editing: Enter opens a new checkbox line right below, backspace
  on a completely empty line removes it, clicking the text edits inline, and
  rows grow with wrapped text.
- v1 storage is local only: web demo persists to localStorage
  (`vigil.tasks.v1`), seeded once with the concept frame's sample tasks. The
  extension can swap chrome.storage into the same load/save pair later.

Tests: 32 pass (5 new in src/lib/tasks.test.ts). Both builds green.

Next: interaction/UI review on karls.design/vigil, then port into the
extension with chrome.storage and wire it to the real popup.

## Carousel dots under the card + keyboard pagination (Dec 15, ~11:05am)

Karl's review pass on the tasks build:

- The two carousel dots now sit directly under the card they page (timer card
  or tasks card) instead of at the bottom of the page; Top sites stays on the
  timer page below the dots.
- Keyboard pagination: ArrowLeft and f go to Timer, ArrowRight and j go to
  Tasks. The listener ignores events with modifiers and ignores every
  editable surface (inputs, textareas, selects, contentEditable), so arrows
  keep caret behavior inside a task row and f/j stay letters while typing.

Tests: 32 pass. Both builds green.

## GA4 analytics tag (Dec 18, ~3:15pm)

Added the Google tag (gtag.js) snippet for G-V860QR9DCR right after `<head>` in index.html, matching the rest of karls.design, so visits to karls.design/vigil count in the same GA4 property and show in Reports > Realtime. Deploys out on push to main via the Pages action.

## "Keeping watch" badge count definitions (Dec 22, idea only, do not build)

The Figma top bar badge reads "33 keeping watch". Karl wants the number to be
a real count of people, with two candidate definitions. Feasibility assessed
Dec 22, 2026. Both are feasible, both need a tiny backend Vigil does not have
yet. Stored as ideas only; do not build until Karl picks one.

1. Currently viewing their tab (with Vigil installed): live presence.
   - Mechanism: the Vigil dashboard page opens a WebSocket while visible
     (Page Visibility API join/leave), server counts distinct install IDs
     connected and broadcasts the count. Presence lives in the dashboard
     page, which matches the definition; the MV3 service worker dies after
     about 30 seconds idle and cannot hold a socket. Counting people
     browsing other sites would be a different, heavier build.
   - Caveats: dedupe across tabs/windows by install ID, heartbeat timeouts
     for crashed tabs, reconnect logic, spoofable without per-ID caps.
   - Cost/ops: a stateful service running forever. Cloudflare Durable
     Objects fits, one object holds the presence set. Cheap, but more to
     operate than a stateless ping.
   - Effort: 2 to 4 days with reconnects, visibility handling, dedupe, and
     a threshold rule.
   - Product risk: count is volatile and near zero early on. "1 keeping
     watch" reads lonely. Needs a fallback, hide the badge under about 5 or
     show installs instead.

2. Has Vigil installed: active install census.
   - Mechanism: extension generates a random anonymous install ID on first
     run, pings a server endpoint on browser start or once a day, server
     counts distinct IDs seen in the last 30 days, dashboard fetches the
     count for the badge.
   - Caveats: uninstalls never reliably report back, so "installed" really
     means "active install seen recently"; the decay window handles churn.
     One person with two Chrome profiles counts twice. Chrome Web Store
     install stats lag and are not a live API.
   - Cost/ops: one endpoint plus a key-value store (Cloudflare Worker with
     KV or D1), pennies a month.
   - Effort: about half a day including ID generation, ping, endpoint, and
     badge fetch with caching.
   - Number behavior: slow-moving, credible, only grows. Good social proof
     from day one.

Middle option noted Dec 22, 2026: "keeping watch today," distinct IDs seen
in the last 24 hours. Same ping infrastructure as option 2, no sockets,
number moves daily.

Recommendation recorded Dec 22, 2026: ship option 2 first, add live presence
later once concurrent viewers regularly clear a threshold, or hybrid badge
(installs in the badge, live count in a dot or tooltip). Privacy either way:
random ID, no browsing data, opt-out toggle, stated plainly in the store
listing.

## Organic growth ideas (Dec 22, idea only, do not build)

Brainstormed Dec 22, 2026, prompted by the top bar Share on X / Share on
LinkedIn buttons and a Sundrop referral example Karl attached. Stored as
ideas only; do not build until Karl picks a direction.

### Share buttons: mechanics

- X: full prepopulation. x.com/intent/post?text=...&url=... opens the
  composer with copy and link filled in, user just hits Post. Copy can be
  personal: "Kept watch over my screen time this week: 31h online, down 4h.
  Vigil showed me where it went."
- LinkedIn: URL only. The old prepopulated-text parameter was deprecated
  years ago. linkedin.com/sharing/share-offsite/?url=... opens the composer
  with the link, preview card from the page Open Graph tags, user writes
  their own text. Workaround: copy-to-clipboard "Copy post" button, then
  open LinkedIn for one paste. Or make the OG card carry the message alone.
- Web Share API: navigator.share() native share sheet on supporting
  browsers, one button, user picks destination.
- Personal stat cards: generated image per user, weekly report as a
  designed card, needs server-side image rendering to attach via OG tags.
  Static branded card is the cheap version. Spotify Wrapped is the proof
  this format travels.

### Share buttons: efficacy

- Honest baseline: generic share buttons get clicked by well under 1 percent
  of viewers, most sharing happens by copy-pasting the URL. A permanent top
  bar button is mostly decoration and a signal that sharing is welcome.
- What lifts it: timing and identity. Share prompts at report moments
  (weekly summary, intention met, annual "about 81 full days" line)
  convert because the user has something to say about themselves. Vigil is
  identity-signaling (intentional person, digital wellness), exactly what
  people post on LinkedIn. Audience fit: tech professionals with digital
  burnout, same niche as Circle of Quiet.
- Placement call: keep the top bar buttons, they cost nothing, but the
  growth surface is a share action attached to each report, prewritten in
  first person, with the card image. Measure clicks before investing more.

### Sundrop-style referral, adapted

Sundrop example: earn a free version by sharing an invite link; when 10
friends sign up, free for life; friends who join through the link get their
first month free on the annual plan.

- Why it fits Vigil: double-sided, so inviting is a gift not a pitch. Free
  for life at 10 creates evangelists with a story. The keeping-watch count
  makes every invite visible, a public scoreboard for the loop.
- Prerequisites Vigil lacks today: accounts, attribution (invite link to
  signup to install), a paid plan to give away, anti-gaming rules
  (self-invites, throwaway emails). No pricing decision on record yet, so
  the reward has nothing to attach to until that exists.
- Tuning: 10 is a high bar, most users invite zero people, referral
  programs amplify existing pull rather than create it. Tiered version
  converts better: 3 invites earn a free month, 10 earn lifetime. Progress
  indicator in the dashboard, "7 of 10 keeping watch because of you."
- Cheaper precursor: invite link with no reward, just attribution and the
  counter. Learn whether anyone invites at all before building billing
  around it.

### Other organic channels, ranked

1. Report cards as the share unit, weekly and annual, designed like the
   candle mark, image-first for X and LinkedIn.
2. Build in public: design process, Figma frames, logo story, screen time
   data from Karl's own usage. Karl as first user is the content.
3. Chrome Web Store search: "screen time tracker" and "new tab" keywords
   are a durable organic channel if the extension ships; listing quality
   matters more than buttons.
4. Communities: r/digitalminimalism, r/nosurf, Hacker News Show HN,
   Product Hunt, Indie Hackers. One good Show HN beats a year of share
   buttons.
5. Aggregate stats content: anonymized "average Vigil user" annual report,
   press and newsletter bait, ties to Nineveh Project.
6. Practitioner channel: counsellors and coaches working on digital
   burnout recommend it to clients; Circle of Quiet is the first node.
7. New tab footer: every new tab is a brand impression, one quiet line,
   "33 keeping watch," clickable to invite.

Ranking call recorded Dec 22, 2026: report cards plus build in public first,
referral after pricing exists, top bar buttons stay as cheap plumbing.

## Donate button fee research (Dec 22, idea only, do not build)

Karl wants the top bar Donate button routed to a donation page, originally
Buy Me a Coffee, and asked for the most efficient low-cost route, ideally 0
percent transaction or platform fees. Researched Dec 22, 2026 against vendor
fee pages. Stored as research only; do not build or sign up until Karl picks.

Short version: true 0 percent total exists in exactly one place, GitHub
Sponsors. Everywhere else card processing at about 2.9 percent plus $0.30 is
unavoidable, and the game is avoiding a platform fee on top. Gumroad is the
worst option for donations. Ko-fi with one setting flipped is the efficient
general-purpose answer.

Ranked by what a $5 one-time tip keeps:

1. GitHub Sponsors: keeps $5.00. No fees on sponsorships from personal
   accounts, 100 percent goes to the sponsored developer, GitHub absorbs
   processing. Catches: donor needs a GitHub account, cards only since
   PayPal support ended in 2023, payouts monthly with first payout about
   60 days out. Vigil is a public repo, so eligibility framing fits, and a
   Sponsor button in the repo is free. Friction is the cost: a
   non-developer hitting a GitHub signup wall will mostly bounce, and one
   lost $5 donation outweighs years of 5 percent savings.
2. Ko-fi Free: keeps about $4.55. 0 percent platform fee on one-time tips,
   money goes straight to own PayPal or Stripe account, processor fees
   around 3 percent plus $0.30 still apply. Critical setting: new creators
   start in Standard mode at 5 percent on everything, tips included, until
   switched off in Settings > Payment. Memberships and shop sales stay
   5 percent on Free; Ko-fi Gold removes that for $12/month.
3. Stripe Payment Link: keeps about $4.55. No platform fee, no monthly
   fee, customer-chooses-amount links exist for tips and donations, Canada
   rate 2.9 percent plus C$0.30. Same math as Ko-fi, but no creator page
   and no supporter wall; checkout looks like a payment form. Best if the
   Donate button should feel native to Vigil.
4. Liberapay: keeps about $4.85 on recurring. Nonprofit, takes no cut,
   processing averaged 3 percent via Stripe and 5.1 percent via PayPal over
   the last year. Recurring donations only, one-time not properly
   supported, small donor familiarity. Good second link for
   open-source-minded supporters.
5. Buy Me a Coffee: keeps about $4.28. 5 percent platform fee per
   transaction, plus Stripe 2.9 percent plus $0.30, plus 0.5 percent payout
   processing; on $20 about $18.02 kept. What the 5 percent buys: most
   recognizable tip page, lowest donor friction, memberships and shop
   included. At small volume the absolute difference is tiny, about
   27 cents on a $5 tip versus Ko-fi.
6. Gumroad: keeps $3.56. 10 percent plus $0.50 on direct sales, card
   processing 2.9 percent plus $0.30 on top, about 12.9 percent plus $0.80
   all-in. Built for selling digital products as merchant of record with
   tax handling, which donations do not need. Wrong tool.

Recommendation recorded Dec 22, 2026:

- Donate button to Ko-fi with Standard mode off: 0 percent platform on
  one-time tips, familiar page, instant payout to own Stripe, memberships
  available later at 5 percent if a paid tier never materializes.
- GitHub Sponsors as secondary link in repo and footer for developer
  supporters who already have accounts, true 0 percent there.
- Buy Me a Coffee only if brand recognition is judged worth 5 percent. At
  likely early volume, conversion difference matters more than fee
  difference, and Ko-fi is recognizable enough.
- Canada footnote: Interac e-Transfer is genuinely 0 percent, but manual,
  exposes an email address, and excludes international supporters. Fine for
  friends, not a public button.

## Time / Notes / About shell build (Dec 22, local, pending Karl screenshot approval)

Built from Figma Frame 13 (Time 430:4740, Notes 430:5037) per Karl's Dec 22
decisions: replace shell with Time / Notes / About nav, dark only, Donate
dead button, About placeholder. Time keeps existing tracker storage and
aggregation with period pills; the Top sites table is unchanged from the
deployed implementation (Visits column, "Share of time" header, bar width
equals real share percent), per Karl's Dec 22 tweak call. Notes is an
editable block editor (tasks with square checkboxes and time ranges,
bullets, numbered, links; Enter adds a block, Tab cycles kind) persisted
per day in localStorage under vigil.notes.v1; every fresh day starts
empty with one empty task block, no sample content. Calendar derives
events from timed tasks on a 6 AM to 11 PM grid with a blue now-line on
today; breadcrumb is dynamic (Month / Week N / Weekday, D), Today control
hidden while viewing today. Nav candle is the exact same candle component as the full-size
version, original 80px slot, halo, glow, and gust hover shiver
included, uniformly scaled to 40px height in the nav (no compact
variant, per Karl's Dec 22 correction). Wax rim tab fixed in the
candle CSS at Karl's Dec 22 call: the top ellipse pseudo-element had
no explicit left, so its static position landed at half the candle
width and the rim protruded right; it is now pinned left: 0, top: 0,
flush and symmetric at both sizes. Hash routing: #time, #notes,
#about. That batch pushed Dec 22 as commit 046dfee and deployed live.

Follow-up batch (Dec 22 evening, pushed as commit 6e81f4e): notes list spacing tightened to margin-top
24px and row-gap 8px (mt-6 gap-2, add-task button keeps mt-7); time
parser accepts single-letter meridiems ("9a - 2" derives 9 AM to
2 PM, "5p - 7:25p" works, trailing words like apples or pizzas do
not parse as meridiem). Candle theme toggle built per Karl's Dec 22
calls: clicking the white candle in dark mode flips to light mode
with the original reddish amber candle (original pen colors, same
geometry and gust hover), clicking again flips back; choice persists
in localStorage under vigil.theme.v1, dark stays the default for new
visitors, no OS preference detection, inline script in index.html
sets the class before first paint. Light palette is provisional:
background reset to #FFFFFF at Karl's call, warm cream panels
#FFF3DC, soft tan borders, warm brown text #3E2410, Donate reddish
#A8540F in light mode matching selected pagination, accent blue kept
for share bars, checkbox, and now-line, time labels darker blue
#2447C9. Theme flip fades about 300ms, reduced motion flips
instantly. Semantic ink tokens replace hardcoded dark hex values in
nav, notes, calendar, and About; dark values are exact, so dark
rendering is unchanged apart from notes spacing. Verified locally:
build passes, 38 tests pass, Playwright probe screenshots both
themes and views, toggle both ways, reload persistence, computed
light background rgb(249, 210, 159), gust shiver in both themes,
no horizontal overflow at 390 in light mode.

Drag and editing batch (Dec 22 late evening, pushed as commit
8da8690, with follow-up color fixes pushed as commit 4ea2594):
handle-only drag reorder for every
block kind, bullets drag alone with their own handle, translucent
ghost plus insertion line matching the Tiblo reference, Escape
cancels, keyboard pickup with arrows, touch long-press. Tasks, and
only tasks, can drop onto the calendar: dashed preview snapped to
15 minutes, drop sets the time field preserving existing duration
or defaulting to one hour, list position unchanged. Markdown shortcuts:
"[]" then space creates a checkbox, "-" then space creates a bullet.
Tab indents into sub-bullets up to level 3, Shift+Tab outdents,
replacing Tab kind cycling. Blocks delete via hover x, Delete key
on the handle, or Backspace on an empty block. Candle outline
audit: flame glow pseudo-element pinned left 0 top 0 with explicit
border-box, candle body left pinned, rim and flame centered in
both themes. Light mode fixes: period pill hover warm cream
#fbe9cc instead of grey, timer card and Top sites table white
surfaces via a separate surface token, header and footer very
light warm tint, Notes panels keep cream. Verified locally: build
passes, 48 tests pass, Playwright probe 21 of 21 checks including
reorder persistence, calendar drop, bullet calendar cancel, Escape,
keyboard drag, shortcuts, indent, deletion, candle pinning, and
390 overflow.

Calendar reschedule drag (Dec 22, 2026, local, pending Karl
approval, not pushed): a calendar event block drags vertically
within the day grid to reschedule, the follow-up Karl approved
after the drag batch. Pointer drag snaps to 15 minutes with a
dashed preview at the snapped position showing the prospective
range, the original block dimmed, grab and grabbing cursors, a 4px
pickup threshold so a plain click does nothing, pointer capture,
and Escape to cancel. The block clamps inside the grid, start no
earlier than 6 AM and end no later than 11 PM, duration preserved
exactly; that end clamp is tighter than the task drop from the
list, which still runs to midnight, so reschedule has its own
snap and clamp helpers in notes.ts and drop behavior is unchanged.
Drop writes the task time field in the same format the calendar
drop writes, list order unchanged, overlap with other events
allowed. Touch mirrors the list drag: 250ms long-press to pick
up, scroll prevented while dragging. Keyboard: the block is
focusable with a descriptive aria-label, Space or Enter picks up,
ArrowUp and ArrowDown move by exactly 15 minutes from the current
start so an unsnapped offset like 8:55 survives, Space or Enter
drops, Escape cancels, and aria-live announcements mirror the
list drag. No new animation, so reduced motion needs nothing.
Verified locally: build passes, 55 tests pass (7 new for the
reschedule helpers), Playwright probe 31 of 31 checks including
drag with reload persistence, plain click, Escape for pointer
and keyboard, both grid clamps, keyboard reschedule, touch
long-press, mid-drag screenshots in dark and light, and 390
overflow. Probe: theme-shots/vigil-calendar-reschedule-probe.mjs,
screenshots vigil-figma/calendar-reschedule-drag-dark.png and
calendar-reschedule-drag-light.png.

Bleed layout, draggable divider, 24-hour calendar, edge resize
(Dec 22, 2026, local, pending Karl approval, not pushed): Notes
view only, Time and About unchanged. Notes and calendar bleed to
the viewport edges below the nav, full width and remaining
height, no card fill in either theme, no rounded corners, no
panel borders. The single vertical divider between them is a
draggable edge: 9px hit area, hover and focus turn the line the
theme accent, col-resize cursor, default split 2/3 notes and 1/3
calendar, persisted in localStorage key vigil.notes.split.v1,
clamped to notes at least 320px and calendar at least 260px with
a 20 to 80 percent outer bound, keyboard separator with arrows
and Home, double-click resets. Stacked under 1024px with the
divider hidden and the calendar at 70dvh. Notes header divider
mt-[24px] kept. The calendar is a fixed-height panel with the
date header fixed and the hour grid scrolling internally over
the full 24 hours at 48px per hour, opening scrolled to 6 AM,
scroll position preserved across date changes. Now-line and
events render anywhere in the day, including 1 AM and 10 PM
tasks. Whole-event reschedule drag from the local batch above
keeps its dashed 15-minute preview, keyboard, and Escape, with
clamping adapted to midnight to midnight. Event top and bottom
edges drag to resize: 10px hit zones, ns-resize cursor, 5-minute
snap, 15-minute minimum, clamped to the day, task time field
updates live during the drag and persists on release, Escape
restores the original range, Shift plus arrows resizes the end
from the keyboard. List drag onto the calendar keeps the
15-minute snap and auto-scrolls the grid near its edges.
Verified locally: build passes, 62 tests pass (resize and split
helpers added, day-bound expectations updated), Playwright probe
theme-shots/vigil-bleed-probe.mjs 21 of 21 checks including no
panel fill or border in both themes, divider hover color, drag,
persistence, keyboard, and reset, calendar opening at 6 AM with
fixed header, edge resize both edges with minimum and Escape,
whole-event move, list drop, and 390 overflow. Screenshots
vigil-figma/theme-notes-bleed-light.png,
theme-notes-bleed-dark.png, theme-calendar-resize.png.

## Stacked separator line (Dec 22, local, pending approval)

- Under the lg breakpoint, where notes and calendar stack and the vertical draggable divider hides, a static full-width horizontal hairline now separates the two sections, same border token as the vertical divider at rest, both themes. Desktop layout unchanged, single vertical draggable divider only. Karl request Dec 22, 2026.

## WCAG AA fixes, stacked separator, now scroll (Dec 22, local, pending approval)

- All top 10 WCAG 2.2 AA audit findings fixed. Tab moves focus through the editor, indent and outdent move to Cmd or Ctrl plus bracket keys, documented in the drag handle label. One global 2px focus-visible ring both themes. Muted tokens raised: light ink-faint #7f5c38 (6.02 to 1 on white), ink-fainter #8a653d (5.24), dark ink-faint #8e8e97 (5.85 on background), ink-fainter #85858f (5.2), placeholders full opacity. Domain is a real link. URL paths were initially behind a focusable disclosure button, then returned to mouse hover only at Karl's direction (see below). Hit areas at least 24 by 24 (checkbox, handle, delete, chevrons, divider, nav, Add a task, time input, Open link), resize edges 16 tall with 40px minimum block height, checkbox visual 16px per Karl. aria-sort on the active column, period pills are toggle buttons with aria-pressed in a labelled group, table caption and th scope added. Calendar scroller is a focusable labelled region, event label documents move and Shift plus arrow resize. Non-text contrast: divider token #b58a48 light (3.14) and #60606a dark (3.06) with 3px accent hover and focus, event line alpha 0.72 light (3.15) and 0.45 dark (3.91), checkbox border rides the fainter token. Period pill slide gated on reduced motion. A nav motion pause button and hidden-tab pausing were removed at Karl's direction (see below). Hidden h1 on Time and Notes, header outside main as banner, block and time labels include position and text, timer has a spoken text alternative.
- Stacked horizontal separator below lg kept from the local batch above, verified full width at 390.
- Calendar now scroll: entering Notes on today and switching back to today scrolls so present time is in view, now-line about one third from the top clamped to scroll bounds (late evening clamps at max scroll, now-line near the bottom). The previous open-at-6-AM behavior was a design call in the bleed batch, not Karl's instruction. Other dates keep scroll position, or 6 AM from the top. Manual scrolling during a visit is left alone until the date changes.
- Left as is: Donate still dead, mobile table columns still hidden below md, scrollbars still visible (Karl did not pick the Tiblo hidden style).
- Verified locally: build passes, 62 tests pass, Playwright probe theme-shots/wcag-fix-probe.mjs 27 of 27 checks (tab walk past the editor to calendar and events, chord indent, focus rings, target sizes, semantics, motion pause, stacked divider, 390 and 320 overflow, paths disclosure, reduced motion), now-scroll probe theme-shots/wcag-fix-now-scroll-probe.mjs at mocked 22:09. Screenshots vigil-figma/wcag-fix-notes-light.png, wcag-fix-notes-dark.png, wcag-fix-time-light.png, wcag-fix-stacked-390.png, wcag-fix-checkbox-zoom.png, wcag-fix-now-scroll.png.
- Karl overrides Dec 22, 2026, local pending approval: nav motion pause button removed entirely, including the persisted vigil.motion.v1 toggle, and hidden-tab pausing removed at Karl's direction Dec 22, 2026; candle flame, glow, and timer colon keep animating while the tab is hidden, reduced-motion handling remains, and infinite animation (WCAG 2.2.2) is noted as owner-accepted. URL paths in Top sites returned to mouse hover only, trigger and path links removed from tab order and the accessibility tree. Paths keyboard access was removed at Karl's direction Dec 22, 2026, a known WCAG 2.1.1 exception by owner choice. Domain remains a real focusable link. Period pills confirmed by Karl Dec 22, 2026 as toggle buttons with aria-pressed.

## Divider revert, no Add a task, inline time detection (Dec 22, local, pending approval)

- Vertical divider resting color reverted to the border token in both themes at Karl's direction Dec 22, 2026, hover and focus accent thickening kept. The raised 3 to 1 divider token from the WCAG batch is gone, a known WCAG 1.4.11 exception by owner choice. Stacked horizontal separator unchanged.
- "Add a task" button deleted. Enter creates new blocks, a fresh day still starts with one empty task.
- Focus rings removed from the task text field and the time field only, other controls keep the global ring, a known WCAG 2.4.7 exception by owner choice. "Write a task" placeholder removed, empty tasks show blank, and the time field placeholder removed too so no placeholder text sits in the row. Bullet placeholder kept.
- Inline time detection anywhere in task text, findInlineTime in notes.ts: first valid expression wins, calendar title is the text with the matched span and a leading "at" or "from" removed. Formats include "8am-10am", "8 am - 10 am", "8:00-10:00", "8 to 10am", en dash, "from 8am to 10am", single-letter meridiems, noon and midnight rollover ("11pm - 12am" ends at midnight). A lone start with explicit am/pm ("call mom 3pm") schedules one hour. Strictness rule: a range counts only with at least one meridiem or colon minutes on both sides, and a lone time needs am/pm, so quantities ("2 - 3 apples"), dates, and versions never schedule. The time field wins when filled, including dragged or resized times, and dragging strips the inline span from the text so the two never fight. Inline coloring inside the textarea is a future option, it needs an overlay editor.
- Verified locally: build passes, 69 tests pass (7 new parser and event cases), Playwright probe theme-shots/inline-time-probe.mjs 23 of 23 checks in both themes (divider color equals border token, no Add a task, no placeholders, no ring on the two fields while buttons keep theirs, inline events at start, middle, and end with stripped titles, single time event, false positive derives none, 390 overflow zero). Screenshots vigil-figma/inline-time-notes-light.png and inline-time-notes-dark.png.

## Breadcrumb menus, compact inline time, full-width editing (Dec 22, local, pending approval)

- Breadcrumb Month, Week, and Day segments are buttons with hover pill backgrounds, focus rings, aria-haspopup menu, and aria-expanded. Menus are popover cards that close on select, Escape, outside click, and Tab, with arrow key, Home, and End navigation, Enter to select, and focus returning to the segment. Month menu lists 12 months with previous and next year navigation in the menu header, selecting keeps the day of month clamped to the target month. Week rule: Sunday to Saturday weeks that intersect the viewed month, labelled by the ISO week of their Monday with the full date range, selecting jumps to that Monday. Day menu lists Sunday to Saturday of the viewed week, current day checked, past days muted. The visible "Today" label was removed at Karl's direction Dec 22, 2026 and the day menu shrinks to fit its content, today carries aria-current date and an accessible name instead. Month and Week menus keep their width, week date ranges use it. Today button and previous and next day arrows get hover and pressed pill backgrounds, Today still hidden on today.
- Compact inline times parse without a colon: "1130pm" is 11:30 PM, also "930am", "1230pm", and "1130 pm". Compact form requires a full am or pm, hour 1 to 12, minutes 00 to 59, so plain numbers never schedule. "working on vigil 11pm - 1130pm" now derives a 30 minute block, 11:00 to 11:30 PM, fixing the day-filling block in Karl's screenshot. Invalid "1160pm" derives nothing, and an invalid range does not fall back to its lone start time.
- Inline time coloring: the matched span inside task text renders in the accent color, blue in dark matching the Donate button, reddish in light, through a mirror backdrop behind a transparent textarea with identical font, size, line height, padding, and wrapping, scroll synced, caret and selection visible. Only the matched span colors. Done tasks keep the accent span struck through. When a valid time field override wins, the inline span stays uncolored so it does not imply the inline text is the active schedule. Drag ghost colors the span the same way.
- Light mode block text is near-black through a new scoped --ink-task token, #1c1713 light and #e4e4e7 dark, applied to task, bullet, and numbered text, backdrop, caret, and drag ghost. The brown came from the shared --ink-body token, which only Notes used, but the scoped token leaves timer, table, breadcrumb, and other warm surfaces untouched. Done and muted states keep their muted treatment, dark theme text unchanged.
- Full-width editing: the small click target was caused by field-sizing content hugging the text. Task, bullet, and numbered textareas now span the full row width with flex-1 and min-width 0, clicking empty space right of short text focuses and edits, the mirror overlay matches the full-width box exactly, and long tasks wrap within the panel. The time field sits compact at the row end, content width when filled, zero width when empty so it reserves no dead zone, expanding to 4ch on row hover or focus. Drag handle, checkbox, and delete keep their hit areas.
- Notes panel padding is 24px top and bottom, sides unchanged at 40px desktop and 24px stacked. Stacked mobile uses the same 24px top and bottom, separator spacing intact.
- Verified locally: build passes, 71 tests pass (2 new compact-time cases), lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/breadcrumb-inline-probe.mjs 33 of 33 checks including hover pill computed backgrounds on segments, Today, and arrows, menu open, select, jump, Escape, outside click, and keyboard navigation for month, week, and day, compact block height and label, inline span accent colors in both themes, near-black light task text, overlay box matching the textarea, full-width click and typing, computed padding desktop and 390, and 390 overflow zero with the menu inside the viewport. Screenshots vigil-figma/breadcrumb-menu-light.png, breadcrumb-menu-dark.png, inline-color-dark.png, inline-color-light.png.

## Arrow key days, calendar heading removed (Dec 22, local, pending approval)

- Left and right arrow keys step days in Notes, same as the arrow buttons, including now-scroll landing on today and Today button visibility. Guards: arrows keep native meaning in textareas, inputs, selects, and contenteditable, while a breadcrumb menu is open, during any drag pickup (notes list or calendar event), and on the divider separator. Modifier combos (Cmd, Ctrl, Alt, Shift) are ignored. NotesView only mounts in Notes, so Time and About are untouched. Shortcut documented in the arrow button title and aria-label, date change announced through the existing polite live region.
- Calendar date h2 above the grid deleted at Karl's direction Dec 22, 2026, both themes, desktop and stacked. Grid moves up with a 24px top margin matching the notes panel top padding, first hour label unclipped, internal scroll, now-scroll, and drag auto-scroll edges unchanged in geometry terms. Calendar section aria-label still carries the date, hidden Notes h1 remains.
- Verified locally: build passes, 71 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/arrow-days-probe.mjs 19 of 19 checks (body focus arrows advance and retreat, Today button toggling, polite announcement, modifier arrows ignored, textarea caret movement without day change, menu arrow navigation, divider split adjustment, keyboard drag pickup, Time view inert, no h2 in DOM, aria-label date, first label unclipped, now-scroll in view, 390 overflow zero). Screenshots vigil-figma/arrow-days-light.png and arrow-days-dark.png.

## Inline time only, single-letter meridiems, 8px row gap (Dec 22, local, pending approval)

- Separate time range input at the end of the task row deleted at Karl's direction Dec 22, 2026. The row is drag handle, checkbox, full-width textarea with inline coloring overlay, delete x. Inline time in the task text is the only schedule source.
- Migration on load, storage key vigil.notes.v1 unchanged: a stored legacy time field range is appended to the text in readable format ("wash laundry 8am - 10am") when the text has no inline time, so no schedule is lost. Inline time wins when both exist. The legacy field is always dropped on read and stripped on save, so it is never written back. Unparseable stored values and non-task times are dropped.
- Calendar drop, whole-event move, edge resize, and keyboard move and resize write the range into the task text: the existing inline span is replaced in place, otherwise the range is appended at the end. Written format keeps minutes only when nonzero with a meridiem on both ends ("9am - 10am", "11pm - 11:30pm"). Calendar title stripping unchanged.
- Single-letter meridiems everywhere: "11p - 1130p", "11a - 1130a", "9a - 2p", compact "930p", and a lone "call mom 3p" schedules one hour. Trailing-letter lookahead guards stay, so "3 apples" and "5 pizzas" derive nothing, and compact forms still need a valid hour and minutes. Inline coloring covers the single-letter span.
- Block row gap 11px to 8px at Karl's direction, same row component for task, bullet, and numbered rows, drag ghost matches. Indent offsets unchanged at 28px per level plus bullet base. Checkbox stays 16px visual with a 24px hit area, text baseline alignment verified in screenshots.
- Arrow day navigation and calendar h2 removal from the local batch above stay.
- Verified locally: build passes, 76 tests pass (migration, single-letter, and inline write cases added), lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/inline-only-probe.mjs 15 of 15 checks (no time input in DOM, legacy migration derives event, single-letter range and accent colors both themes, computed 8px gap on all block kinds, checkbox sizes, full-width click editing, calendar drop appends inline range, edge resize updates inline span, stored blocks carry no time field, 390 overflow zero). Screenshots vigil-figma/arrow-days-light.png and arrow-days-dark.png overwritten.

## Textarea radius removed (Dec 22, local, pending approval)

- rounded-sm class removed from the block textareas at Karl's direction Dec 22, 2026, both the plain textarea and the transparent textarea over the inline coloring backdrop. Task, bullet, and numbered rows share the block editor, so all three lose the radius. The mirror backdrop carried no radius class. The drag ghost keeps its rounded-md card container, which is ghost chrome, not a textarea match.

## Body doubling nav name candidates (Dec 22, idea only, do not build)

Future idea from Karl Dec 22, 2026: allow people to book time with a body double, MVP could open a Cal.com link to Karl's calendar. No nav item built, no Cal.com link supplied yet, name undecided. Current nav is Time, Notes, About, Donate, short nouns.

Candidates, saved at Karl's direction Dec 22, 2026:

- Body double: literal, searchable, people who know the term self-select, people who do not may be confused
- Focus together: warm, explains itself, longer
- Cowork: familiar, implies shared workspace more than presence
- Double up: playful, vague
- Book focus: action plus benefit, fits a Cal.com link

Earlier recommendation in chat: Focus together for a broad MVP where Karl hosts, Body double for the ADHD and digital wellness audience that already knows the term. Karl has not picked.

## Caret disappearing on inline time match, fixed (Dec 22, local, pending approval)

- Bug reported by Karl Dec 22, 2026: typing "11p" or "2a" colored the time and derived the calendar block, but the cursor disappeared. Mechanism: BlockRow rendered two different editor structures, a plain textarea with no match and a transparent textarea over a mirror backdrop with a match. The keystroke that completed a match swapped branches, React remounted the textarea, and focus fell to the document body with selection reset to 0. Reproduced by typing live in Playwright: before "p", focused textarea selection 18, after "p", activeElement BODY selection 0, caret-color computed visible in both states, so caret styling was never the cause. Same drop in reverse when deleting back below a match.
- Fix: one stable editor structure for every block, mirror backdrop plus transparent textarea whether or not an inline time matches. Only backdrop text and the colored span change while typing, the textarea element never remounts, so focus, caret, and selection survive transitions in both directions. Backdrop now mirrors all block text, which also gives untimed long tasks the same wrapping height the overlay branch had. Empty bullet and numbered placeholder "Write something" renders in the backdrop, empty tasks stay blank. Done strikethrough, URL underline, selection colors, and caret colors unchanged.
- Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/caret-fix-probe.mjs types character by character, 32 of 32 checks in light and dark: focus and caret index kept after "11p", after "2a", after backspacing to "11", after completing "11p - 1130p" live, mid-text "call 3p later" caret after the p, selection replace crossing out of a match, computed caret-color non-transparent both themes. Screenshot vigil-figma/caret-fix-light.png mid-edit, headless Chromium does not paint the caret in screenshots, focus and selection verified in probe state instead.

## Delete x icon 16px (Dec 22, local, pending approval)

- Delete x icon glyph resized 14px to 16 by 16px at Karl's direction Dec 22, 2026, in src/components/notes/NotesView.tsx. Button hit area stays 24 by 24 (h-6 w-6), icon centered, hover and focus opacity states unchanged. The row delete button is the only X icon in src, the drag ghost carries no delete affordance, so task, bullet, and numbered rows all get the same 16px glyph from the shared row component.
- Verified locally: build passes, 76 tests pass, Playwright probe theme-shots/delete-x-16-probe.mjs 10 of 10 checks, computed icon 16 by 16 and button 24 by 24 centered on task and bullet rows, hovered row x opacity 1. Screenshot vigil-figma/delete-x-16-light.png.

## Performance: code-split Notes and About, latin-only fonts (Dec 23, 2026)

- Investigation ranked by measured impact. Baseline build at 5927567: main JS 405,045 bytes, 122,562 gzipped; CSS 52,007 bytes, 10,240 gzipped; 36 font files, 490,480 bytes. Fixture session chunks were already lazy, no action.
- Shipped item 1: NotesView and AboutView load via React.lazy in src/App.tsx, Suspense fallback matches the Time loading placeholder height. Time is the default destination, so first load no longer carries the notes editor, DayCalendar, notes.ts, or About. Lazy chunks: NotesView 48,053 bytes, 14,048 gzipped; AboutView 887 bytes, 530 gzipped, fetched on first visit to each destination.
- Shipped item 2: src/main.tsx imports latin-only IBM Plex Sans subsets (latin-400/500/600) instead of the full files. Font files in dist drop from 36 files, 490,480 bytes to 6 files, 140,920 bytes. Browsers already downloaded only the latin subset via unicode-range, so transfer is unchanged for latin text; deploy size and CSS shrink. Glyphs outside the latin subset, CJK included, already fell back to system fonts and still do.
- After: main JS 356,447 bytes, 109,307 gzipped, down 48,598 bytes raw (12.0 percent) and 13,255 gzipped (10.8 percent). CSS 46,118 bytes, 9,485 gzipped, down 5,889 raw and 755 gzipped. Total dist 1,993,963 bytes.
- Shipped item 3 at Karl's direction Dec 23: removed the unused recharts dependency via npm uninstall. No import in src, zero bundle effect (main JS hash unchanged), 38 packages removed from node_modules, package-lock.json shrinks by 399 lines, pure deletions with no version bumps. Rejected: timer and polling changes (TimeCard re-renders only itself per second, extension poll setState fires only on change) and TopSites or aggregate memoization (summary already useMemo scoped, table paginates, no measured problem).
- Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/perf-split-probe.mjs against vite preview, 8 of 8 checks: Time renders, NotesView and AboutView chunks not fetched on Time load, only latin fonts fetched, each chunk fetches and renders after hash navigation, back to Time renders. Screenshots vigil-figma/perf-split-time-light.png, perf-split-notes-light.png, perf-split-about-light.png.

## Calendar event height proportional (Dec 23, local, pending approval)

- Bug reported by Karl Dec 23, 2026: "whatsapp apa gate ideas 947a - 10a" (13 minutes) and "push vigil and test browser extension locally 10a - 1030a" (30 minutes) rendered as two nearly hour-tall overlapping blocks. Mechanism measured seeded: grid scale is 48px per hour and tops were already proportional (493.6px and 504px from grid top), but block height had a 40px minimum floor, equal to 50 minutes, so both blocks rendered 40px tall, pure proportional heights 10.4px and 24px, and the 13 minute block bottom overlapped the 10 AM block top by 29.6px despite no time overlap. A 60 minute block measured 48px and 120 minutes 96px, correct, confirming the floor was the whole cause.
- Fix in src/components/notes/DayCalendar.tsx: height strictly proportional to duration with an 18px floor, 22.5 minutes at grid scale, the smallest height fitting one 14px label line plus borders and padding. Short blocks (30 minutes and under) get a compact single-line 11px label with ellipsis, tighter side padding, smaller corner radius, and the label centered vertically. Resize edge zones scale to a third of block height, capped 16px, minimum 6px, so a center strip remains for whole-event move drags on short blocks. Drop preview uses the same height and padding rules, its old 30px floor is gone. Overlap packing columns and tall block labels unchanged.
- Measured after: 13 minutes 18px (floor), 30 minutes 24px, 60 minutes 48px, 120 minutes 96px, tops unchanged and proportional. Back-to-back overlap shrinks from 29.6px to 7.6px, exactly the floor excess over the 10.4px slot, inherent when a label line is taller than the time slot. Edge zones 6px each on the 18px block and 8px each on the 24px block, center strips remain.
- Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/event-height-probe.mjs 17 of 17 checks, seeded 13, 30, 60, and 120 minute events in light and dark with tops and heights against proportional expectation, 390 overflow zero. Screenshot vigil-figma/event-height-light.png.
- Rides along unpushed with the delete x 16px batch above and the Dec 23 performance batch. Nothing pushed.

## Event radius 4px, arrow keys across blocks (Dec 23, local, pending approval)

- Calendar event border radius 12px to 4px at Karl's direction Dec 23, 2026, in src/components/notes/DayCalendar.tsx. Normal blocks were rounded-lg (12px via the radius token) and short compact blocks rounded-md (10px); both now rounded-[4px], resize edge hover zones rounded-t-[4px] and rounded-b-[4px], reschedule preview and list drop preview rounded-[4px]. Both themes share the classes. The notes drag ghost keeps its rounded-md card, it is a note row ghost, not an event surface.
- Arrow Up and Down across blocks. Mechanism before: each block is its own textarea, so native arrows only moved within that textarea, single-line tasks had nowhere to go, and no cross-block handler existed; Left and Right were claimed for day stepping with editing guards, Up and Down were never wired. Now ArrowUp on the first visual line focuses the previous block and ArrowDown on the last visual line focuses the next, in src/components/notes/NotesView.tsx. Inside a wrapping block, native line movement runs first. Caret column is preserved by pixel x, clamped to the target line, landing on the line nearest the source (last line coming from below, first from above). Works across task, bullet, numbered, indented, and empty blocks; first block ArrowUp and last block ArrowDown stay put; modifier combos and Shift selection stay native; menu, drag pickup, and Left Right day stepping guards unchanged. Visual lines are measured with a canvas greedy word wrap at the textarea width and computed font, explicit newlines break, long words break anywhere.
- Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/event-radius-arrow-probe.mjs 21 of 21 checks: computed radius 4px on normal, short, and reschedule preview blocks, down chain through three tasks with column preserved, wrapping block internal lines before crossing, empty and bullet crossing, first and last edges stay, up chain lands on wrap last line, Shift+Down native selection, 390 overflow zero. Screenshot vigil-figma/event-radius-4-light.png.
- Rides along unpushed with the delete x 16px batch, the Dec 23 performance batch, and the event height batch above. Nothing pushed.

## Keyboard shortcuts modal, Cmd+/ (Dec 23, local, pending approval)

- Command icon in the Notes breadcrumb controls is now a button with hover and pressed pill matching Today and the day arrows, focus ring, aria-label "Keyboard shortcuts", title naming Cmd or Ctrl plus slash. Clicking opens a shortcuts modal.
- Modal grouped Editing, Navigation, Drag and calendar, General, label left and kbd chips right, close x 16px top right, Escape, outside click, and Cmd+/ or Ctrl+/ toggle close it, focus trap with focus returning to the opener, aria-modal dialog, internal scroll, both themes, fits 390. Shortcut is app-wide from App, works in Time and About and while editing text, slash never typed. Icon stays in Notes only.
- Inventory verified against handlers in NotesView and DayCalendar, 24 rows: Enter, Shift+Enter, [] Space, - Space, Cmd/Ctrl brackets indent and outdent, Backspace empty, Delete on focused handle, Left Right day stepping outside editing, Up Down across blocks, Tab, menu open and navigation, divider arrows and Home, Space pickup, arrows move block and event, Shift arrows resize event end by 5 minutes, Space drop, Escape cancel and close, Cmd+/ shortcuts. Ctrl works wherever Cmd is shown.
- Phosphor audit Dec 23: NotesView and TopSites sort arrows are Phosphor. Non-Phosphor remaining: lucide-react ChevronDown, ChevronLeft, ChevronRight, ExternalLink in TopSites, lucide Check in unused TasksCard, hand-rolled six-dot drag handle and bullet dot and numbered marker text in NotesView, breadcrumb slash separators as text. Candle is custom artwork, separate. Nothing icon-wise changed pending Karl pick.
- Icon candidates sheet vigil-figma/shortcut-icon-candidates.png renders Command (current), Keyboard, Question, QuestionMark, Info, ListBullets, Sparkle, Lightning at 16px in hover pill plus 32px, light and dark, from the installed Phosphor package. Recommendation: Keyboard, literal for shortcuts and readable at 16px, Command second since it matches the Cmd+/ chord but reads as a modifier key rather than help. No swap until Karl picks.
- Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/shortcuts-modal-probe.mjs 17 of 17 including hover pill computed, click open, 24 rows in 4 groups, focus trap and return, Escape, x, and outside close, Cmd+/ and Ctrl+/ while editing with no slash typed, Cmd+/ in Time view, 390 overflow zero and modal inside viewport. Screenshots vigil-figma/shortcuts-modal-light.png, shortcuts-modal-dark.png, shortcut-icon-candidates.png.

## Question icon, Notes help helper text (Dec 23, local, pending approval)

- Karl picked the Phosphor Question icon Dec 23, 2026 over the Command, Keyboard, and other candidates. Breadcrumb controls button now renders Question at 16px, same hover and pressed pill, aria-label "Notes help and keyboard shortcuts", title keeps the Cmd or Ctrl plus slash hint. Modal title is now "Notes help", dialog aria-label "Notes help and keyboard shortcuts", close button "Close notes help", General shortcut row renamed to match. Cmd+/ and Ctrl+/ toggle, focus trap, and focus return unchanged.
- Helper text added at the top of the modal under "How Notes works", above a "Keyboard shortcuts" heading and the unchanged 24 shortcut rows. Wording as shipped: "Type to create tasks. Start a block with [] and Space for a checkbox, or - and Space for a bullet." / "Put a time in the task, like 9a - 10a or 11p, and it appears on the calendar." / "Drag a task by its handle onto the calendar to schedule it. Drag a calendar block to move it, drag its top or bottom edge to resize." / "Arrow keys change days when not editing. The breadcrumb jumps by month, week, or day." / "Notes save in this browser, separately for each day."
- Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/question-help-probe.mjs 21 of 21 including Question icon 16px, hover pill computed, helper text present, 24 rows, Escape closes with focus return, Cmd+/ opens while editing with no slash typed, dark modal, 390 overflow zero and modal inside viewport. Screenshots vigil-figma/shortcuts-modal-light.png and shortcuts-modal-dark.png overwritten.
- Rides along unpushed with the shortcuts modal batch above. Nothing pushed.

## Help modal pins: heading removed, arrow indent, privacy note (Dec 23, local, pending approval)

- Karl image pins on the Notes help modal Dec 23, 2026: pin 1 on the "Editing" group heading, pin 2 in the Editing shortcut rows, pin 3 on the drag helper bullet, pin 4 on the saving bullet.
- Pin 1: visible "Editing" group heading removed in src/components/shell/ShortcutsModal.tsx. First shortcut rows sit directly under the "Keyboard shortcuts" heading with tightened spacing, other group headings (Navigation, Drag and calendar, General) stay. Section keeps an aria-label for screen readers.
- Pin 2 interpretation: Cmd/Ctrl+Right indents and Cmd/Ctrl+Left outdents while editing a block, alongside the existing Cmd/Ctrl+] and [ chords, in src/components/notes/NotesView.tsx. Handler only runs in the block textarea and day stepping ignores modifier combos, so no day change and no caret word jump, preventDefault on the chord, Shift combos stay native for selection. Modal indent and outdent rows show both chords with an "or" separator, drag handle aria-label names both.
- Pin 3: drag helper bullet split into two bullets, "Drag a task by its handle onto the calendar to schedule it." and "Drag a calendar block to move it, drag its top or bottom edge to resize."
- Pin 4: saving bullet expanded into a privacy note, exact wording: "Your notes and settings are private by default. Notes save separately for each day in this browser, and neither notes nor settings are sent to a server. Clearing site data or cookies for this site can erase them, private browsing may not keep them, and they will not appear in another browser or on another device. There is no account backup yet." Wording scoped to notes and settings after checking storage: notes, theme, and panel split persist in localStorage, extension tracker data is separate in chrome.storage.local, and the page carries Google Analytics, so no blanket nothing leaves the browser claim.
- Helper bullets now six. Verified locally: build passes, 76 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/help-modal-pins-probe.mjs 26 of 26 including no Editing heading, Cmd+Right indent and Cmd+Left outdent with caret kept at index 5, Ctrl bracket chords still work, six helper bullets with split drag bullets, privacy phrases present, both chords in modal rows, Cmd+/ opens while editing with no slash typed, Escape closes with focus return to the textarea, dark modal, 390 overflow zero and modal inside viewport. Screenshots vigil-figma/shortcuts-modal-light.png and shortcuts-modal-dark.png overwritten and read back clean.
- Rides along unpushed with the help modal batches above. Nothing pushed.

## Google Calendar integration plan stored (Dec 23, plan only, do not build)

- Karl asked Dec 23, 2026 whether Google Calendar integration is feasible as a Chrome extension and for a separate plan file. Research written to GOOGLE_CALENDAR_PLAN.md in the repo root, dated Dec 23, 2026, official sources cited. Nothing built, no signup, no credentials, no code changed.
- Verdict: feasible, extension identity API is the clean route, Chrome holds tokens, no backend or refresh token storage. Blocker is Google OAuth verification for sensitive calendar scopes, domain, privacy policy, scope justification, demo video, up to 10 days per Google and longer with revisions. Calendar scopes are sensitive, not restricted, no paid security assessment.
- Ranked levels: read-only overlay, one-way push to a dedicated Vigil calendar under calendar.app.created, two-way sync, full Google event editing (not recommended). Recommended MVP is overlay and or push, roughly 2 weeks build around verification. Watch channel push notifications need a public HTTPS webhook, so no-backend means alarm polling in MV3.
- Decision points for Karl are in the plan: overlay versus push order, dedicated versus primary calendar, verification gating, web fallback, done task and deletion semantics. Do not build until Karl picks.

## Site blocking plan stored (Dec 23, plan only, do not build)

- Karl asked Dec 23, 2026 to plan site blocking: define what a block does, how it is set, block types including puzzle, indefinite, and 5 minute, with one sec and Opal analysis, gathered into an md file in the repo. Research written to SITE_BLOCKING_PLAN.md in the repo root, dated Dec 23, 2026, sources cited. Nothing built, no code changed, no signup.
- Verdict: feasible with declarativeNetRequest redirect rules to a Vigil interstitial, quota is a non-issue at personal list scale. Principle is friction over force: candle pause tied to Notes plan and tracker data, honest that an extension block is bypassable via other browsers, phone, incognito without opt-in, or removing the extension.
- Taxonomy covers pause and breathe, intention prompt, puzzle or typing, timed delay, timed block, indefinite, scheduled, Notes task session, daily limit, strict mode, each with mechanism, friction, bypass, best use, effort. Recommended MVP phase 1 pause plus timed block with passes and logging, phase 2 intention and limits, phase 3 schedules and Notes sessions. Roughly 1 to 2 weeks phase 1.
- Decision points for Karl are in the plan: default friction, per-domain optional host permission versus broad, pass and emergency break defaults, open tabs behavior, daily limit cutoff, Notes storage migration, strict mode copy, pricing. Do not build until Karl picks.

## Simple block flow step 1: Status column (Dec 23, 2026)

- Karl said Dec 23, 2026: "Start building the flow, start with the status column". Design source is the simple block v2 Figma frames 465:460 and 465:661 after cleanup and comments. This step is the Status column and toast only. No block page, no intent screen, no declarativeNetRequest, no pass pill yet.
- Top sites table gains a Status column immediately after Website. Existing columns Rank, Website, Category, Time spent, Visits, Share of time are preserved, with existing sorts, pagination, period pills, and paths hover unchanged. Status is not sortable.
- Each row has a binary Status pill, green dot Allowed by default, red dot Blocked, Phosphor CaretDown at 12 by 12px, hover and focus states in both themes, aria-pressed plus aria-label "Block {domain}" or "Allow {domain}", keyboard operable. Pill click stops propagation so the row open-site click does not fire.
- Toggle shows a bottom-center toast, "Successfully blocked {domain}" or "Successfully allowed {domain}", with an Undo action that restores the exact previous blocked list. Toast auto-dismisses after about 6 seconds and pauses on hover or focus, resuming with the remaining time.
- Blocked domains persist in localStorage under vigil.blocked.v1 as an array of domains as shown in the table, surviving reload. Matching helper in src/lib/blocked.ts: an entry covers itself and its subdomains, never lookalikes such as notgoogle.com or google.com.example.com. Allowing a subdomain row covered by a parent entry removes the parent entry. Persisted values parse through a guard that drops corrupt data, duplicates, and invalid domains.
- Mobile: Status stays visible below md. Rank and Time spent columns narrow on small screens so Rank, Website, Status, and Time spent fit at 390 with no horizontal overflow. Category, Visits, and Share of time keep their existing hidden-below-md behavior.
- Web demo note: the pill works in the web demo for now as the design review surface. The extension-required popover from frame 07 is a later step, and actual blocking arrives with the extension steps.
- Verified locally: build passes, 82 tests pass (6 new blocked helper cases covering exact match, subdomain match, lookalike rejection, toggle, parent-entry allow, and persistence parse guard), lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/status-column-probe.mjs 14 of 14 checks (header order, default Allowed, CaretDown 12 by 12, click block, toast copy, storage write, Undo restore, keyboard Enter toggle, reload persistence, allow toast, light theme blocked pill, 390 overflow zero, Status visible on mobile). Screenshots vigil-figma/build-status-column-dark.png, build-status-column-light.png, build-status-column-toast-undo.png.

## Status pill size and blocked style tweak (Dec 23, 2026)

- Karl via WhatsApp Dec 23, 2026: "Resize status pills to match category pill size" and "For blocked pill keep text black. Same as allowed. Only change dot color. No fill."
- Status pill in src/components/newtab/TopSites.tsx now matches the Category badge: height 28px to 22px, side padding 10px to 8px, vertical padding 0, radius full pill to rounded-md (computed 10px, same as category), 12px medium text with 16px line height unchanged, fixed width 100px mobile and 108px desktop removed, width shrinks to content (computed 91px for both Allowed and Blocked). Dot, label, and Phosphor CaretDown 12 by 12 kept, gap 6px to 4px matching badge gap.
- Blocked pill no longer red tinted: text, border, and background are identical to Allowed in both themes (transparent background, no fill), only the dot changes green #34d37a to red. Hover pill background shared. Keyboard, aria-pressed, aria-label, toast with Undo, and vigil.blocked.v1 persistence unchanged.
- Verified locally: build passes, 82 tests pass, Playwright probe theme-shots/status-pill-size-probe.mjs 30 of 30 checks, computed status versus category height, padding, typography, and radius equal in dark and light, computed Allowed versus Blocked text, background, and border equal with dot colors differing, toggle, toast Undo, storage clear, keyboard Enter, 390 overflow zero. Screenshots vigil-figma/build-status-pill-size-dark.png, build-status-pill-size-light.png, read back clean.

## Simple block flow step 2: Block page (Dec 23, 2026)

- Karl said Dec 23, 2026: "Continue flow locally. Send screenshot", after the Status column push. Design source Figma v2 frames 03 dark 465:866 and 04 light 465:887 with Karl comments. This step is the block page only. No declarativeNetRequest, no manifest permissions, no intent screen yet.
- Route #blocked?domain=mail.google.com renders the block page full screen without nav, reachable for design review in web and extension origins. Karl said Dec 23, 2026: "Push block page. For now let continue anyway just advance user to site." Continue anyway navigates in the same tab to https://{domain} from the blocked route parameter. The placeholder intent route was removed. View notes navigates to #notes.
- Dark theme fade-in on #101012 with blue candle, light theme white-out on white with amber candle, theme follows the app theme and the candle click toggles it, gust hover preserved at scaled radius. Content fades in 600ms, reduced motion instant.
- Headline "{domain} is under watch", subhead attempts copy exact from Karl comment, count real: each block page view logs an attempt per domain per local day in localStorage vigil.attempts.v1, helpers in src/lib/blocked.ts with parse guard, singular "1 attempt today." grammar. Buttons stacked vertically 600 by 44, View notes primary on top, Continue anyway below, per Karl comment.
- Verified locally: build passes, 85 tests pass (3 new attempts helper cases), Playwright probe theme-shots/block-page-probe.mjs 22 of 22 checks, both themes headline, singular then exact 2 attempts copy after reload, backgrounds computed, stacked button geometry, attempts store, Continue anyway navigation target intercepted in the probe so no external site loads, View notes navigation, candle theme toggle, 390 overflow zero. Screenshots vigil-figma/build-block-page-dark.png, build-block-page-light.png, read back clean.

## Toast check icon (Dec 23, 2026, local pending)

- Karl Dec 23, 2026, light toast screenshot: show a check icon on the left inside the toast, same color as text. Status toast in src/components/newtab/TopSites.tsx now renders Phosphor Check at 16 by 16px before the message, aria-hidden decorative, currentColor so computed icon color and fill equal toast text in both themes, light rgb(62, 36, 16), dark rgb(250, 250, 250). Layout is icon, message, Undo with 8px icon to message gap and existing 24px message to Undo gap. Role status and aria-live polite preserved, Undo unchanged. Applies to both blocked and allowed status toasts, same component.
- Other toasts check: no other toast components in src, only a screen-reader aria-live line in NotesView, so nothing else to match.
- Verified locally: build passes, 85 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/toast-check-probe.mjs 20 of 20 checks, both themes icon present 16px, aria-hidden, computed color and fill equal text, layout order and gap, blocked and allowed copy, Undo restores and storage clears. Screenshots vigil-figma/build-toast-check-light.png, build-toast-check-dark.png, read back clean. Nothing pushed.

## Visits column move (Dec 23, 2026)

- Karl Dec 23, 2026: move Visits column to left of Time spent column, then push, with the toast check icon batch.
- Top sites column order now Rank, Website, Status, Category, Visits, Time spent, Share of time in src/components/newtab/TopSites.tsx. Header, cells, colgroup widths, sort keys, aria-sort, and mobile hidden columns swapped consistently. Visits keeps 88px hidden-below-md, Time spent keeps 76px mobile and 116px desktop right aligned.
- Verified locally: build passes, 85 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/visits-column-probe.mjs 16 of 16 checks, header order both themes, Visits and Time spent sorting with aria-sort descending, toast check icon present, 390 overflow zero with Visits hidden and Time spent visible. Screenshots vigil-figma/build-visits-column-dark.png, build-visits-column-light.png, read back clean.

## Simple block flow step 3: Choose intent (Dec 23, 2026)

- Karl said Dec 23, 2026: "keep going on the flow locally". Design source Figma v2 frames 05 465:908 and 05b toast 475:5 with Karl comments.
- Block page Continue anyway now goes to #intent?domain={domain} instead of directly to the site. Intent screen in src/components/blocked/IntentView.tsx: dark fade-in and light white-out matching the block page, candle gust hover and click theme toggle, header "Choose intent", body exact from Karl comment, label "What will you do?" with text input focused on load, label "How long?", duration chips 5m 10m 15m 30m single select with none preselected and aria-pressed, Continue disabled until task non-empty and duration chosen, Enter submits when valid, Go back returns to the block page. Invalid domain disables Continue, consistent with the block page.
- Continue appends an unchecked task to today's Notes in vigil.notes.v1, text "{task} {start} - {end}" in the existing inline time format, start now and end now plus duration, end clamped at midnight for the inline range. Existing blocks preserved through loadBlocks and saveBlocks, so legacy migration stays safe; a lone empty placeholder task is replaced. Helpers in src/lib/intent.ts.
- Toast on the intent screen, "Task added to Notes. Opening {domain}", Phosphor Check and Undo matching the status toast. Undo removes the created task, clears the pass record, and cancels the redirect. Otherwise the toast shows about 2 seconds, then redirects same tab to https://{domain}.
- Pass record stored in vigil.pass.v1: domain, task text, start and expiry ISO timestamps, parse guard on read. No overlay pass pill and no expiry redirect yet, later step. Attempts and blocked list unchanged.
- Verified locally: build passes, 89 tests pass (4 new intent cases, task text format with parser round trip, midnight clamp, pass record, parse guard), lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/intent-probe.mjs 41 of 41 checks, both themes block page to intent route, header and body copy exact, backgrounds, input focus and label, disabled states, chip aria-pressed, Enter submit, toast copy, existing notes preserved with appended inline range task, pass record expiry math, Undo cancels redirect and removes task and pass, resubmit redirects with target intercepted, Go back, Notes shows the created task, 390 overflow zero. Screenshots vigil-figma/build-intent-dark.png, build-intent-light.png, build-intent-toast.png, read back clean.

## Simple block flow step 4: Extension redirect (Dec 23, 2026)

- Karl tapped Dec 23, 2026: "Continue locally, extension redirect", on top of the Choose intent step.
- Mechanism: declarativeNetRequest dynamic rules built by public/block-rules.js, imported by the MV3 service worker (manifest background type module) and unit-tested from src/lib/rules.test.ts, so tested logic is shipped logic. One redirect rule per blocked entry, main_frame only, regex anchored at the scheme capturing the matched host, so mail.google.com blocked via a google.com entry lands on index.html#blocked?domain=mail.google.com. Path dropped, Continue anyway returns to the domain root. Lookalikes never match. karls.design excluded so the web demo cannot loop into its own block page, extension pages are chrome-extension URLs the https regex never matches.
- Storage bridge in src/lib/extension.ts: in the extension origin, saveBlockedDomains and pass saves mirror into chrome.storage.local under vigil.blocked.v1 and vigil.pass.v1. The worker listens to storage changes, syncs on install, startup, and every worker start, replacing the whole dynamic rule set atomically. Web demo has no chrome API, mirror calls are no-ops, localStorage behavior unchanged. Attempts logging stays on the block page view.
- Pass store extended from a single record to a map keyed by domain, legacy single record migrates on read in both dashboard and worker parsers. A live pass becomes an allow rule at priority 2 for the pass domain, above the priority 1 redirect. The worker arms a vigil-pass-expiry alarm at the earliest live expiry; on fire it rebuilds, the expired allow rule drops, and the block resumes on the next navigation. Open tabs are left alone, per Karl. No overlay pass pill yet.
- Manifest permissions: added declarativeNetRequestWithHostAccess, optional_host_permissions *://*/* with per-domain host access requested at block-toggle click in TopSites.tsx (origins *://{domain}/* and *://*.{domain}/*), so install asks for nothing broad. Declining the prompt still records the block, the rule cannot redirect until access is granted, a later block click re-asks. Granted access is kept on allow so re-blocking does not re-prompt. web_accessible_resources exposes index.html to all URLs, required for a web navigation to redirect into the extension page. No content script.
- Verified locally: build passes, build:extension passes with manifest and block-rules.js in dist-extension, 99 tests pass (9 new rule cases: host capture for domain and subdomains, lookalike and extension page rejection, own-domain exclusion, stable sorted ids, parse guards, pass allow priority, expired pass removal, legacy pass migration, next expiry; 1 new pass map case), lint 0 errors and 14 pre-existing warnings. Mocked chrome API probe theme-shots/extension-sync-mock-probe.mjs 6 of 6 checks: worker start sync, blocked mirror creates redirect rule, live pass adds allow rule, expiry alarm armed at expiry, expiry rebuild removes allow, unblock clears rules.
- Real unpacked-extension navigation test blocked in this environment: Playwright headless shell does not run extension service workers, Meta Chromium refuses startup under its WebGL domain policy, and the full Chromium download failed. Probe theme-shots/extension-redirect-probe.mjs is ready to run where a full Chromium exists; it copies dist-extension to /tmp adding host_permissions for example.com only, since optional permissions cannot be granted from a harness. First real Chrome load still needs Karl verification: block a site, accept the per-domain prompt, visit it, take a pass, wait out expiry.

## Intent body copy line break (Dec 24, 2026)

- Karl Dec 24, 2026: add another line break so "The task" falls into the next line. Intent body copy in src/components/blocked/IntentView.tsx now breaks after "duration." with a br element, second line "The task will be added to your Notes for today." Wording unchanged.
- Verified locally: build passes, 99 tests pass, Playwright probe theme-shots/intent-linebreak-probe.mjs 10 of 10 checks, exact wording both themes, one br, "The task" measured 24px below "duration." (y 350 versus 326), body two lines 48px, mobile 390 overflow zero with wording intact. Screenshots vigil-figma/build-intent-linebreak-dark.png and build-intent-linebreak-light.png, read back clean. Pushed with the intent and redirect steps Dec 24, 2026.

## Data storage optimization follow-ups (Dec 24, 2026, idea only, do not build)

- Karl via WhatsApp Dec 24, 2026: "Store as follow-ups in project status for data storage optimization ideas". Stored only, nothing built.
- Context estimates: tracker already stores per-day keys, path cap 8, prune 400 days, estimate year 2 to 6MB at 50 domains per day.
- Block rules negligible until hundreds of domains.
- Follow-up: Notes per-day keys or IndexedDB instead of whole localStorage JSON parse and rewrite on every save.
- Follow-up: prune attempts store at 400 days.
- Follow-up: dashboard read only the selected range instead of storage.get(null) all history.
- Follow-up: storage meter in About.

## Intent screen matched to Figma frame 480:6460 (Dec 24, 2026)

- Karl Dec 24, 2026: update intent screen to match Figma frame 480:6460, remove placeholder, update labels and spacing, check copy under header.
- Changes in src/components/blocked/IntentView.tsx: placeholder removed, body second line now "The task will be added to today's notes.", duration label "How long will it take?", chips 5m 10m 15m 30m 45m 60m, footnote removed, spacing from frame measurements (label to input 12px, input to duration label 32px, label to chips 12px, chips to Continue 32px), chip side padding 21px, input background matches page background. Candle button already 80 by 120 as in frame, unchanged.
- Behavior preserved: Notes task creation, toast Undo redirect, pass expiry, keyboard, Go back. New 45 and 60 minute durations covered in src/lib/intent.test.ts.
- Verified locally: build passes, 100 tests pass, Playwright probe theme-shots/intent-match-probe.mjs 17 of 17, copy, placeholder, labels, chips, spacing, heights, 60m selection both themes, 390 overflow zero. Screenshots vigil-figma/build-intent-match-light.png, build-intent-match-dark.png, frame reference build-intent-frame-480.png, read back clean. Pushed Dec 24, 2026 with the storage follow-ups section above.

## Status column sortable (Dec 24, 2026, local pending)

- Karl Dec 24, 2026: make Status column sortable. TopSites Status header now uses the shared SortHead pattern, keyboard button, arrow indicator, aria-sort.
- First click Blocked first, second click Allowed first, third click clears to default order, same cycle as other columns. Time spent descending breaks ties within a status in either direction. Default initial sort unchanged, pagination resets to page 1 on sort change via the existing effect.
- Verified locally: build passes, 100 tests pass, lint 0 errors and 14 pre-existing warnings, Playwright probe theme-shots/status-sortable-probe.mjs 10 of 10 with seeded blocked docs.google.com and zoom.us, both directions, aria-sort ascending then descending, tiebreak, third click clears, keyboard Enter. Screenshot vigil-figma/build-status-sortable-dark.png read back clean. Nothing pushed.

## No-prompt tab redirect replaces declarativeNetRequest (Dec 24, 2026, local pending)

- Karl Dec 24, 2026: the per-domain host permission popup appeared every time a new site was blocked. Options presented were allow once for all sites (broad host grant), keep per-site prompts, or switch to no-prompt tab redirect. Karl tapped "Switch to no-prompt tab redirect".
- Mechanism: public/block-match.js replaces public/block-rules.js. The worker listens to tabs.onUpdated URL changes, the earliest reliable signal without host permission or webNavigation, covering typed URLs, link clicks, back and forward, and SPA pushState navigations. Stored blocked list and pass map are read from chrome.storage.local on every navigation, so worker suspension or restart needs no cache warm-up and unblocking takes effect on the next navigation. Blocked host plus subdomains match, lookalikes do not, karls.design and extension pages and non-http(s) schemes never match, matched host preserved in index.html#blocked?domain={host}. Duplicate onUpdated events for one navigation are deduped for 2 seconds so the attempt count does not double. Open tabs are left alone.
- Passes: live pass lets the navigation through, expired pass blocks, checked at navigation time. The vigil-pass-expiry alarm is gone, cleared on install and startup for upgrades from the declarativeNetRequest build.
- Manifest permissions now exactly tabs, idle, storage, alarms. Removed declarativeNetRequestWithHostAccess, optional_host_permissions, and web_accessible_resources. No webNavigation permission added. Block toggle in TopSites.tsx no longer calls chrome.permissions.request, requestBlockHostAccess deleted from src/lib/extension.ts, so blocking never prompts. Install warning unchanged from the pre-blocking build, tabs only. Note for Karl's existing install: host access granted to earlier domains stays granted until the extension is removed, but nothing requests or uses it now.
- Trade-offs, honest: tabs.onUpdated fires as the navigation commits, so the blocked page can flash briefly before the block page replaces it, unlike request-level redirect. Back button: tabs.update adds a history entry, so Back from the block page can land on the blocked site and immediately re-redirect forward; long-press Back to skip an entry is the escape. No clean history-replace exists for extension tab navigation without host permission. Both need Karl's real Chrome check.
- Verified locally: build passes, build:extension passes with block-match.js and the trimmed manifest in dist-extension, 99 tests pass (8 matcher cases in src/lib/block-match.test.ts replacing 9 rule cases: domain and subdomain host preserved, lookalike and extension and non-http rejection, own-domain exclusion, parse guards, live pass including subdomains, expired pass blocks, legacy pass migration, pass for another domain), lint 0 errors and 14 pre-existing warnings. Mocked chrome probe theme-shots/tab-redirect-mock-probe.mjs 10 of 10 checks against the shipped background.js: blocked www and subdomain redirect with host, duplicate event deduped, lookalike and own domain and extension page and unblocked untouched, live pass allows, expired pass blocks, unblock allows.
- Karl retest: git pull after push, npm run build:extension, reload the extension card at chrome://extensions, block youtube.com from the Status pill, expect no permission popup, visit youtube.com in a new tab, expect the block page, take a 5m intent pass, site opens, after expiry navigate again, expect the block page. Watch for page flash and Back behavior. Nothing pushed yet, Status sortable section above rides in the same batch.

## Pass pill and web demo popover (Dec 24, 2026, local pending)

- Karl tapped Dec 24, 2026: "Build pass pill and web demo popover". Design source Figma v2 frames 06 pass pill 465:988 and 07 web demo 465:1036. Nothing pushed.
- Pass pill: dark pill bottom right on the open pass site, green dot, task text, mm:ss left counting down, End button. public/pass-pill.js injected by the worker with chrome.scripting after a pass navigation completes, shadow DOM isolated from host page styles, duplicate injection guarded, storage change and expiry remove it with interval cleanup. SPA navigation keeps the same document so the pill persists; leaving the domain drops it with the page. End sends vigil-pass-end to the worker, which clears that pass from chrome.storage.local and redirects the tab to the block page. Expiry removes the pill and leaves the tab open; the next navigation blocks.
- Permission, honest trade-off: a content script on the site needs host access, no clean no-prompt injection exists. Karl chose no-prompt tab redirect for blocking, so the prompt moved to the one place it buys something: optional host access for that domain only, origins *://{domain}/* and *://*.{domain}/*, requested at Choose intent Continue inside the click gesture, never at block toggle. Already-granted access resolves with no prompt, so each pass domain prompts at most once. Declining still creates the task and pass and opens the site, just without the pill. Manifest permissions now tabs, idle, storage, alarms, scripting, plus optional_host_permissions *://*/*. Optional host access does not prompt at install; the scripting permission carries no install warning of its own. The per-domain prompt wording is Chrome's read and change your data on that domain.
- Web demo popover: on web origin, detected by absence of chrome.runtime.id, Status pill click shows "Blocking needs the extension" popover anchored to the pill instead of toggling, body says the web demo shows time only and the extension blocks sites, existing blocked state stays displayed. Get the extension button is a disabled placeholder, title "Extension link coming soon", no store link yet. Close X, Escape, and outside click close it, Escape returns focus to the pill, position clamped to viewport on mobile. Extension origin toggles normally with no popover.
- Verified locally: build passes, build:extension passes with pass-pill.js and updated manifest in dist-extension, 100 tests pass (1 new livePassForUrl case), lint 0 errors and 14 pre-existing warnings. Mocked chrome probe theme-shots/pass-pill-mock-probe.mjs 7 of 7: granted injects, pass navigation not redirected, denied no pill and site still opens, End clears pass and redirects block page, navigation after End blocks. Playwright probe theme-shots/pass-pill-popover-probe.mjs 22 of 22: popover dark and light open, copy, status unchanged, disabled placeholder, Escape and outside close, mobile in viewport overflow zero, extension origin toggles Blocked with no popover, pill task and countdown on mock mail page, End message and removal, short pass expiry removes pill with tab left open. Screenshots vigil-figma/build-pass-pill-mock.png, build-web-popover-dark.png, build-web-popover-light.png, read back clean.
- Karl retest after push: git pull, npm run build:extension, reload extension, block a site with no popup, visit it, Continue anyway, task plus duration, Continue, expect one host-access prompt for that domain, Allow, site opens with pill bottom right counting down, End returns to block page. Repeat and Deny the prompt on a fresh domain: site still opens, no pill.

## Aria-hidden hover warning fix (Dec 24, 2026, local pending)

- Karl Dec 24, 2026: cleanup orphans plus aria-hidden hover warning fix. Orphan block-rules files deleted on GitHub after pass pill push. This fix local only, not pushed.
- Mechanism: path link click retained focus inside aria-hidden hover card, card close triggered Chrome warning. Fix blur path link on click, paths stay hover only and keyboard unreachable per Karl override, visual unchanged.

## Chrome Web Store publishing instructions stored (Dec 24, 2026, plan only, do not publish yet)

- Karl Dec 24, 2026: store the publishing instructions in a markdown file. Created CHROME_WEB_STORE_PUBLISHING.md in the repo root, local only, nothing pushed, no store account created, nothing submitted.
- Contents: blockers before upload (strip Google Analytics remote script from the extension build for Manifest V3 remote code rules, privacy policy URL, store assets, per-permission justifications including optional host access for the pass pill), developer account steps (2-Step Verification, dashboard agreement, one-time $5 fee, publisher name, verified email), package commands from /Users/karlli/workspace/vigil with manifest.json at zip root and version bump rule, dashboard tabs (Store listing, Privacy practices, Distribution with Unlisted first recommendation, Test instructions), submit and review timing, rejection loop, and update flow.

## Intent variant C and pass expiry redirect (Dec 24, 2026, local pending)

- Karl tapped Dec 24, 2026: "Build C and expiry redirect". Design source Figma variant C frames 584:5 default, 584:68 selected dark, 584:131 selected light, flow strip 584:245. The 30 second warning frame 06b stays superseded; Karl said the new button and header copy set the expectation, so no warning state was built. Nothing pushed. CHROME_WEB_STORE_PUBLISHING.md held push, untouched by this batch.
- Intent in src/components/blocked/IntentView.tsx: header "Choose an intent for {domain}" (Karl correction Dec 24, 2026, grammatically accurate, domain preserved), long domains wrap inside the 600px column, clamp at two lines with ellipsis, full header kept in the title attribute. Body exact: "To continue, type out a task and select a duration." then "The task will be added to your Notes for today." Button reads "Continue" disabled by default, label follows the selected chip as "Continue for N minutes" even while the task is empty, enabled only with task plus duration. Enter submit, toast with Undo, Notes task, pass record, and site redirect preserved.
- Expiry: pass pill countdown reaching zero sends vigil-pass-expired with domain, host, and expiry to the worker, which redirects only the sender tab, background tabs included, to index.html#blocked?domain={host}. Correction Karl Dec 24, 2026: expiry and End reuse the normal block page copy exactly, headline "{domain} is under watch", subhead "{n} attempt(s) today. This site is blocked by Vigil.", no pass-ended mention and no blocked-again variant. The reason query and copy branch were removed.
- Guards: worker re-reads storage before redirecting, so a stale pill cannot kill a pass renewed in another tab, stale End cannot clear a renewed pass, expiry on a host no longer blocked earns no redirect, and a sender tab that already navigated away earns no redirect. Pill adopts a renewed pass from storage change, new task and countdown, instead of dying. Expired record is left in storage so every tab holding the same pass gets its own expiry redirect; navigation checks ignore expired passes. Denied host access still means no pill and no expiry redirect; the next navigation blocks.
- Verified locally: build passes, build:extension passes, 100 tests pass, lint 0 errors and 14 pre-existing warnings. Mocked worker probe theme-shots/pass-pill-mock-probe.mjs 12 of 12: granted injects, denied no pill, End clears and redirects to the normal block page, navigation after End blocks, expiry redirects each sender tab, stale expiry and stale End cannot kill a renewed pass, unblocked expiry no redirect, sender mismatch no redirect. Playwright probe theme-shots/intent-expiry-probe.mjs 27 of 27: header and body copy, default Continue disabled with muted blue fill and grey text verified by computed style, chip label with empty task still disabled, task plus duration enables, light state, long domain two-line clamp with title and zero overflow, Enter submit toast with Notes task and five minute pass and site redirect, expiry block dark and light normal copy with no pass-ended text, pill expiry message and removal, renewed pill adoption with no stale expiry message. Screenshots vigil-figma/build-intent-c-default-dark.png, build-intent-c-selected-dark.png, build-intent-c-selected-light.png, build-blocked-expiry-normal-dark.png, build-blocked-expiry-normal-light.png, read back clean.
- Karl retest after push: git pull, npm run build:extension, reload extension, block reddit.com, Continue anyway, header names reddit.com, pick 5m, button reads Continue for 5 minutes, task, Continue, Allow pill prompt, site opens with pill, wait out expiry or End, tab returns to the normal "reddit.com is under watch" block page. Deny path on a fresh domain: site opens, no pill, expiry leaves tab open, next navigation blocks.

## Top sites ellipsis pagination (Dec 24, 2026, local pending)

- Karl Dec 24, 2026: Month view with 327 rows rendered all 33 page buttons, overflowing the Top sites footer and wrapping the range. Karl tapped "Build ellipsis pagination locally". Nothing pushed. CHROME_WEB_STORE_PUBLISHING.md held push, untouched by this batch.
- Compact page window in src/lib/pagination.ts, at most seven slots: page 1 shows 1 2 3 ellipsis last, middle shows first ellipsis previous current next ellipsis last, end shows first ellipsis last-2 last-1 last, seven or fewer pages show every page. Unit tests cover small totals, start, middle, end, and clamped input.
- Footer in src/components/newtab/TopSites.tsx stays one line on desktop: Rows per page selector left with existing 10, 25, 50 options, range such as 1-10 of 327 without wrapping, pagination right. Previous and next disable at the ends, numbered buttons carry Go to page labels and aria-current on the current page, ellipsis is non-interactive and aria-hidden, pagination is a labelled nav. Mobile hides numbered buttons and shows previous, Page X of Y, next with no horizontal overflow. Period, sort, and rows-per-page changes reset to page 1, and the rendered page clamps to the available page count.
- Verified locally: build passes, build:extension passes, 105 tests pass (5 new pagination cases), lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/pagination-probe.mjs 20 of 20 with a mocked tracker fixture of exactly 327 Month rows: page 1, middle page 16, and end page 33 windows, ellipsis counts, disabled ends, aria-current, one-line range, desktop and mobile overflow zero, rows options preserved, rows and period changes reset page, light theme, mobile Page 1 of 33 advancing to Page 2. Screenshots vigil-figma/build-pagination-page1-dark.png, build-pagination-middle-dark.png, build-pagination-end-dark.png, build-pagination-page1-light.png, build-pagination-mobile-dark.png, read back clean.

## README and About accuracy update (Dec 24, 2026, local pending)

- Karl Dec 24, 2026: update README so it is accurate, especially FAQ, then update About page because blocking exists, and change the About header from About Vigil to About. Nothing pushed. CHROME_WEB_STORE_PUBLISHING.md held push and untouched by this batch.
- README rewritten for current alpha: Time reports, Notes with inline times and derived calendar, Allowed and Blocked status, under-watch block page, Choose an intent for domain, Continue for N minutes, Notes task, pass pill countdown and End, expiry redirect to normal block page, no 30-second warning, denied pill permission behavior, web demo fixtures and extension-required popover, disabled Get the extension and Donate placeholder, load-unpacked install for Chrome and Brave, permissions table for tabs, idle, storage, alarms, scripting, and optional host access, local data and 400-day tracker pruning, Google Analytics on the web demo, and the shared index.html GA tag in the extension package as a Chrome Web Store publishing blocker.
- FAQ stale no-blocking, three-permission, no-analytics, and Brave-only install copy removed. Added blocking, pass, permission prompt, expiry, already-open tabs, web demo, store status, and Donate questions.
- About page header is About. Copy now covers Time and Notes, blocking with intentional passes, local-first privacy, no monitoring other people, web demo sample data and Google Analytics, alpha status, and a GitHub source and install link. More here soon removed.
- Verified locally: build passes, build:extension passes, 105 tests pass, lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/about-readme-probe.mjs 10 of 10: exact About header, blocking copy, no More here soon, no horizontal overflow, and GitHub link in dark and light. Screenshots vigil-figma/build-about-dark.png and build-about-light.png, read back clean. README read back at 273 lines, links and commands checked, stale no-blocking and About Vigil scan clear, no em dashes in README or AboutView. CHROME_WEB_STORE_PUBLISHING.md untouched, md5 unchanged a1d9a064950a2a793ac94449bdbd66c3.

## Google Analytics removed (Dec 25, 2026, local pending)

- Karl Dec 25, 2026, WhatsApp: remove Google Analytics as Chrome Web Store preparation. Nothing pushed.
- Removed the Google tag remote script and inline gtag config from shared index.html. Neither the web demo nor the extension package loads Google Analytics, telemetry, or a remote tracking script now. This resolves the Manifest V3 remotely hosted code blocker named in the held publishing plan.
- README Privacy and FAQ copy updated to state no analytics or telemetry, and the Store FAQ no longer lists GA removal as a submission step. About Private by default copy now says the public web demo uses sample data, has no analytics, and Notes do not sync with the extension.
- CHROME_WEB_STORE_PUBLISHING.md remains a separate held-push file. Its GA blocker is now marked resolved Dec 25, 2026, privacy policy guidance says no analytics, and Privacy practices remote code answer is no with the removal date.
- Verified locally: grep for googletagmanager, gtag, measurement ID, and Google Analytics is clean in code and current docs except the resolved publishing notes and historical PROJECT_STATUS entries. Build passes, build:extension passes, built dist and dist-extension contain no GA strings, 105 tests pass, lint 0 errors and 14 pre-existing warnings. About Playwright probe theme-shots/about-readme-probe.mjs 14 of 14 in dark and light, including no analytics copy check and zero analytics requests. Screenshots vigil-figma/build-about-dark.png and build-about-light.png refreshed.
- Pending batches stay separate: README and About accuracy batch now includes GA removal in index.html, README.md, AboutView.tsx, and PROJECT_STATUS.md. CHROME_WEB_STORE_PUBLISHING.md is still held and should be named separately if pushed.

## About text centered (Dec 25, 2026, local pending)

- Karl Dec 25, 2026 reviewed About screenshots and flagged text off center, About page only. Cause: outer column max-w-[1024px] centered, inner 680px text blocks left aligned inside it.
- Fix scoped to src/components/about/AboutView.tsx: both inner text blocks now mx-auto w-full max-w-[680px], copy and GA removal preserved.
- Verified locally: build passes, build:extension passes, 105 tests pass, lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/about-center-probe.mjs measured heading, intro paragraph, and all sections at 380px left and right margins on 1440px desktop dark and light, 20px left and right on 390px mobile, zero horizontal overflow. Screenshots vigil-figma/build-about-centered-dark.png, build-about-centered-light.png, build-about-centered-mobile.png, read back clean. Nothing pushed, publishing file held.

## Notes editing: backspace to text, numbered lists, caret arrows (Dec 25, 2026, pushed)

- Karl Dec 25, 2026: in Notes, backspacing an empty checkbox should turn it into a plain text line to type in, bullets and numbered lists should be easy to make, and Cmd or Ctrl plus left or right arrow should skip to the start or end of the text instead of indenting a checkbox. Pushed.
- Backspace on an empty checkbox, bullet, or numbered item converts the block to plain text (Notion-style) with its indent kept. An indented empty block still outdents first, and an empty text block keeps the old outdent-then-delete behavior.
- Numbered lists get a "1." then space shortcut beside "[]" for checkbox and "-" for bullet; only the exact shortcut converts, and Enter on a numbered item continues the numbering.
- Cmd or Ctrl plus ] or [ still indents and outdents. Left and right arrows are out of the chord: with Cmd or Ctrl held they now move the caret natively to the start or end of the text. Shift combos still extend selection natively.
- ShortcutsModal updated: numbered-list row added, indent and outdent rows show only the bracket chords, and the Backspace row describes the empty-item-to-text conversion. Drag-handle aria-label updated to match.
- Verified locally: build passes, build:extension passes, 105 tests pass (numbered cases added to the exact-match shortcut test), lint 0 errors and 14 pre-existing warnings.

## Text block marker and aria-label fix (Dec 25, 2026, pushed)

- Found while screenshotting the live demo for the notes editing batch (cc267a7): a plain text block rendered a numbered "1." marker and its textarea announced as "Numbered item" to screen readers. Latent until now because text blocks were reachable only through stored data; the new backspace-to-text conversion makes them a normal state.
- The marker column now renders nothing for text blocks, so a plain text line reads like a paragraph with no marker, matching how bullets and checkboxes keep their own markers.
- The textarea aria-label gains an explicit text branch announcing "Note"; task, bullet, and numbered labels unchanged.
- Verified locally: build passes, build:extension passes, 105 tests pass, lint 0 errors (14 pre-existing warnings).

## Notes polish: flush bullets, no placeholder, respawn fix (Dec 25, 2026, pushed)

- Karl's Dec 25 follow-ups on the notes editing batch: bullets always sat one indent step right even at level 0, the "Write something" placeholder read as clutter, and backspacing an empty line made a checkbox appear.
- Bullet base indent removed: visualIndent now returns indent levels only, so bullets, tasks, and numbered items all start flush at level 0 and nesting shifts every kind the same. The old 28px bullet base came from the design frame where bullets sat under a parent task.
- Placeholder removed: empty non-task blocks no longer render the "Write something" hint; the row shows just the caret.
- Empty-list respawn keeps the removed block's kind and indent instead of defaulting to a task, so backspacing the last empty line can no longer turn it into a checkbox.
- Verified locally: build passes, build:extension passes, 105 tests pass, lint 0 errors (14 pre-existing warnings).

## Pass pill End early shortens Notes task (Dec 26, 2026, local pending)

- Karl Dec 26, 2026 chose defaults: pill End before expiry shortens the corresponding Notes task range to actual elapsed time and marks it done. Example 5 minute pass ended at 2 minutes changes 2pm - 2:05pm to 2pm - 2:02pm, checked. Nothing pushed.
- Intent Continue now stores noteDay and noteBlockId on the pass record alongside domain, task, start, and expiry. Dashboard and worker pass parsers preserve the exact Notes reference, legacy passes without it still clear and redirect.
- Mechanism: worker cannot write Notes localStorage. First End tab for the exact live pass, matched by domain plus start plus expiry, clears the pass and queues vigil.pendingPassEnd.v1 in chrome.storage.local in one write, then redirects to the normal block page. App applies pending updates on every extension page load and on storage change, normally the block page End lands on, then removes only processed records. Apply is idempotent, already-open Notes reloads the viewed day from storage or the same-page update event so stale state cannot overwrite the shortening.
- Apply rules: exact block ID only, duplicates untouched, edited wording preserved by replacing only the inline time span, start preserved, actual end nearest minute, one minute minimum, midnight clamp, done true. Deleted task is not recreated. Task changed away from task kind is left alone.
- Guards: expiry queues nothing, planned range stays and task stays unchecked. Second End tab for same pass redirects itself but queues no second update. Stale End or expiry against a renewed live pass does nothing and cannot update the renewed task. Denied pill host access still means no pill, no End, no update, next navigation blocks. Intent Undo still removes exact task and clears pass before site opens.
- README blocking section and FAQ and About Blocking with intent copy updated: End early shortens and marks done, expiry leaves planned range unchecked.
- Verified locally: build passes, build:extension passes, 111 tests pass (6 new: pass Notes reference, exact duplicate shortening with edited wording and idempotent apply, nearest minute and minimum, deleted no recreation, pending parser, worker parser reference), lint 0 errors and 14 pre-existing warnings. Mocked worker probe theme-shots/pass-pill-mock-probe.mjs 15 of 15: granted injects, denied no pill, End queues exact update once, second End redirects without second update, expiry tabs redirect with no Notes update, stale expiry and End cannot kill renewed pass or queue update, unblocked and sender mismatch no redirect. Playwright probe theme-shots/pass-end-early-probe.mjs 10 of 10: block page applies and clears pending, exact task 2pm - 2:02pm checked while duplicate stays 2pm - 2:05pm unchecked, Notes screenshot, pill End exact start and expiry identity, intent pass note reference, Undo removes task and pass. Existing intent expiry probe 27 of 27. Screenshots vigil-figma/build-pass-end-notes-dark.png and build-pass-end-blocked-dark.png, read back clean.
- Karl retest after push: git pull, npm run build:extension, reload extension, block reddit.com, Continue anyway, task, 5m, Continue for 5 minutes, Allow pill prompt if shown, wait about 2 minutes, End, block page appears, View notes, task range ends near actual End minute and checkbox is checked. Repeat letting countdown expire: planned range remains and task remains unchecked.

## Notes Enter splits at cursor (Dec 27, 2026, local pending)

- Karl Dec 27, 2026 reported Enter between "$1,208" and "September" inserted an empty bullet after the whole Hana bullet instead of moving September onward to a new bullet. Cause: BlockRow Enter called insertAfter with kind and indent only, selectionStart and selectionEnd were ignored. Karl chose defaults. Nothing pushed.
- Fix: splitNoteBlock in src/lib/notes.ts splits before and after the textarea selection, selected text is removed, second block keeps kind and indent, caret lands at start of second block. Original task done state stays on first block, split task starts unchecked, numbered markers recalculate from block order. Enter at start, end, and empty blocks follows the same split rule. Shift+Enter remains a native newline inside the same block. IME composition Enter, including keyCode 229, does not split.
- Help row now reads "Split block at cursor" for Enter. README Notes section documents Enter split and Shift+Enter line.
- Verified locally: build passes, build:extension passes, 115 tests pass (4 new splitNoteBlock cases: Karl bullet, selected text with done task, start end empty multiline inline time, numbered markers), lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/enter-split-probe.mjs 14 of 14: exact August and September bullets with caret at September start, selected task text removed with done preserved and second unchecked, numbered markers 1 2 3, Enter start end empty, Shift+Enter newline, IME Enter no split, 390 overflow zero. Screenshots vigil-figma/build-enter-split-dark.png and build-enter-split-mobile.png, dark read back clean.
- Pending with End early batch. Combined staged counts deleted 0, added 0, modified 16, total 16. Enter split files: PROJECT_STATUS.md, README.md, src/components/notes/NotesView.tsx, src/components/shell/ShortcutsModal.tsx, src/lib/notes.ts, src/lib/notes.test.ts.
- Push reconciliation Dec 27, 2026: remote main had advanced from cbd0ea5 to babefaa with three Fo Notes commits touching PROJECT_STATUS.md, NotesView.tsx, ShortcutsModal.tsx, notes.ts, and notes.test.ts. Three-way merge preserved Fo backspace-to-text, numbered shortcut, caret arrow, text marker, flush bullet, placeholder removal, and empty-list respawn behavior alongside End early and Enter split.

## Notes select all, copy, cut, paste (Dec 27, 2026, local pending)

- Karl Dec 27, 2026 reported Cmd+A highlighted only the current line, so copy all into Google Docs was impossible, and clarified Cmd+X should cut all selected. Cause: each block is its own textarea, native select-all stops at the block boundary. Built locally on top of push 4896fbf, nothing pushed.
- Cmd or Ctrl plus A in the Notes list selects every block immediately, painted on every mirror backdrop in the accent selection tint, with a live-region announcement. Escape, click, arrow keys, Tab, and other chords collapse it. Modifier-only keydowns are ignored, so pressing Cmd on the way to Cmd+C does not clear the selection first.
- Copy writes plain text via serializeBlocks: two spaces per indent level, "- " bullets, "- [ ]" and "- [x]" tasks, real numbered markers, plain text lines as-is, multiline continuation lines aligned under the marker. URLs and inline times ride in the text. Cut removes exactly what is selected: all-block selection copies everything and leaves one blank task, partial text selection keeps native cut. Backspace, Delete, and Enter over all-selected leave a blank task, typing replaces everything with one block of the focused kind.
- Paste parses via parsePastedBlocks: bullets ("-", "*", "•"), tasks ("- [ ]", "- [x]", "☐", "☑"), numbered ("1.", "1)"), tab or two-space indent clamped to 3, blank lines skipped, markerless deeper lines continue the previous block. Paste over all-selected replaces the day. Multiline paste into a block keeps text before the caret, inserts parsed blocks, and rides text after the selection on the last parsed block. Single-line paste stays native.
- Help rows added for select all and copy cut paste. README Notes section documents the clipboard behavior.
- Verified locally: build passes, build:extension passes, 119 tests pass (4 new serialize and parse cases: hierarchy payload, round trip, Docs-style tabs and glyphs, indent clamp), lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/select-all-probe.mjs 16 of 16 with a generic sample: all backdrops painted, exact copy payload, Escape clears, partial cut trims one block only, cut all leaves blank task, multiline paste parses kinds and indent, paste replaces all-selected, typing replaces, Backspace clears, Ctrl+A on 390px with zero overflow. Screenshots vigil-figma/build-select-all-dark.png and build-select-all-mobile.png, dark read back clean.
- Staged counts for this batch: deleted 0, added 0, modified 6, total 6. Modified: PROJECT_STATUS.md, README.md, src/components/notes/NotesView.tsx, src/components/shell/ShortcutsModal.tsx, src/lib/notes.test.ts, src/lib/notes.ts.

## Notes cross-block selection and undo (Dec 27, 2026, local pending)

- Karl Dec 27, 2026 chose full selection plus undo after the selection audit: Shift+ArrowDown stopped at the block boundary, Cmd+ArrowUp/Down could not jump across blocks, and Enter split, multiline paste, and cut-all had no undo. Built locally on top of 2b00e96, nothing pushed.
- Model: src/lib/note-selection.ts holds one document selection, anchor and focus as block id plus offset with a goal column in pixels, replacing the allSelected boolean. Backdrops paint the selected range per block, inline-time spans keep accent color under the tint, DOM focus sits on the focus block with the native caret mirroring the focus point for cross-block ranges.
- Keyboard: Shift+Arrows extend across blocks with goal column through wrapped lines, Cmd+Up/Down jump first and last block, Cmd+Shift selects to document boundaries, Cmd+Left/Right and Shift+Home/End use visual line boundaries, Option word and paragraph movement and selection cross blocks, Ctrl+Home/End and Shift+PageUp/Down work, plain arrows collapse to the correct edge then move, ArrowLeft/Right cross block edges, Backspace/Delete at edges join neighboring blocks, Cmd+brackets indent every selected block. Tab still moves focus and collapses the selection, keeping the editor out of keyboard-trap territory.
- Mouse: drag selects across blocks in either direction with edge auto-scroll, Shift-click extends from the existing anchor, double-click word and triple-click block stay native. Touch keeps native single-block selection.
- Operations: copy and cut serialize partial ranges with hierarchy, first block suffix, middle blocks whole, last block prefix, document numbering preserved. Typing, Backspace, Delete, Enter, and paste replace the full range, merging surviving prefix and suffix under the first block kind, indent, and done state. Paste parses blocks as before, select-all paste replaces the day with parsed kinds exactly.
- Undo: per-day document history of blocks plus selection, 200 steps, typing and calendar resize coalesce inside one second, split, paste, cut, delete-range, indent, drag reorder, checkbox, and markdown shortcut are single steps, redo invalidates on new edits, day switching keeps histories separate, an outside write to the day clears its history so undo cannot overwrite it.
- Verified locally: build passes, build:extension passes, 134 tests pass (15 new in src/lib/note-selection.test.ts), lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/selection-full-probe.mjs 62 of 62: Shift+Down paint and copy payload, delete merge, undo and redo restoring selection, Cmd jumps and boundary selection, Cmd+A then Shift+Up adjusting focus, Option and Ctrl chords, page movement, edge joins, typing and paste replacement, indent selection, drag both directions, Shift-click, double and triple click, typing coalescing, split, checkbox, keyboard drag, shortcut, day isolation, IME Enter no split with commit text, mobile overflow zero. Screenshots vigil-figma/build-selection-shift-down-dark.png, build-selection-drag-dark.png, build-selection-cmd-up-dark.png, build-selection-mobile.png, dark read back clean.
- Staged counts: deleted 0, added 2, modified 4, total 6. Added: src/lib/note-selection.ts, src/lib/note-selection.test.ts. Modified: PROJECT_STATUS.md, README.md, src/components/notes/NotesView.tsx, src/components/shell/ShortcutsModal.tsx.
- Limitations: Mac IME behavior verified only through synthetic Chromium composition, real Mac IME needs Karl retest. Touch selection stays native inside one block, cross-block touch selection is not built.

## Notes Enter empty-line highlight fix (Dec 28, 2026, local pending)

- Karl Dec 28, 2026 reported every Return showed the next empty bullet fully highlighted full width. Reproduced locally before the fix: Enter at the end of bullet, task, and numbered blocks, and Enter on an empty bullet, all landed with a correctly collapsed native caret at offset 0 in the new empty block, anchor and focus both that block at offset 0, yet the mirror backdrop carried data-selected-range 0-0 and the accent tint background.
- Cause: selectionInBlock in src/lib/note-selection.ts returned { start: 0, end: 0 } for a collapsed caret in an empty block. The collapsed guard required block.text.length > 0, so empty blocks fell through to the fully-covered-empty-block return that exists so Cmd+A and cross-block ranges can paint empty lines. NotesView paints the whole backdrop div when selectedRange is non-null and the block text is empty, hence the full-width blue bar. Nonempty mid-block splits were unaffected because the guard caught them.
- Fix: selectionInBlock returns null for any collapsed selection before computing the per-block range. A fully covered empty block inside a non-collapsed range still returns 0-0 and paints, so Cmd+A, Shift+Arrow, and drag selections keep empty-line paint.
- Verified locally: build passes, build:extension passes, 135 tests pass (1 new note-selection case: collapsed caret in empty and nonempty blocks paints nothing, select-all and cross-block ranges still return 0-0 for a covered empty block), lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/enter-highlight-probe.mjs reproduced 12 of 16 before the fix (four no-paint checks failed with tinted backdrop) and passes 16 of 16 after: Enter bullet, task, numbered, and empty ends create empty same-kind blocks with collapsed caret and transparent backdrop, mid split nonempty second block unpainted, Cmd+A still paints a covered empty block, Shift+Down cross-block paint intact. Selection regression probe theme-shots/selection-full-probe.mjs 62 of 62, drag included. Screenshots vigil-figma/build-enter-highlight-bullet-dark.png and build-enter-highlight-task-dark.png, read back clean, no blue bar.
- Staged counts for this batch: deleted 0, added 0, modified 3, total 3. Modified: PROJECT_STATUS.md, src/lib/note-selection.ts, src/lib/note-selection.test.ts. Nothing pushed.

## Notes single empty block Enter fix (Dec 28, 2026, local pending)

- Karl Dec 28, 2026 reported a day with only one empty task could not create another line with Enter, and deleting the checkbox then pressing Enter brought the checkbox back instead of making two empty lines. Karl chose the defaults. Nothing pushed.
- Cause: a collapsed caret in a single empty block is geometrically both collapsed and covering the whole document. orderedRange reported collapsed true and all true, and the Enter capture handler checked all before collapsed, so every Enter took the select-all replacement branch and respawned one blank task instead of splitting. Introduced with cross-block selection dc73ab0, still present after the highlight paint fix b605329.
- Fix: orderedRange now reports all only for a non-collapsed range, so a caret that selects nothing is never select-all. The Enter handler also checks collapsed before all. Sibling audit through the same invariant: paste into a single empty block inserts into the current block instead of replacing the day, single-line paste stays native and keeps the checkbox, multiline paste first block inherits the current kind and indent, deleteSelection on a collapsed single empty block keeps that block, and data-all-selected stays unset. Nonempty Cmd+A still reports all, and Enter, paste, cut, and delete over it keep the existing replace-day behavior.
- Behavior: Enter on a single empty task, bullet, numbered item, or text line creates a second empty block of the same kind and indent, repeated Enter keeps creating lines, Backspace converts an empty task to text and Enter then creates text lines, Delete on the only empty task is a no-op, Cmd+A on a single empty block followed by Enter creates the second line, and undo and redo restore the split.
- Verified locally: build passes, build:extension passes, 137 tests pass (2 new note-selection cases: single-empty caret and select-all are collapsed and not all, collapsed delete typing and paste keep the current block), lint 0 errors and 14 pre-existing warnings. Playwright probe theme-shots/single-empty-defaults-probe.mjs 22 of 22: all four kinds Enter and repeated Enter at indent 2 with no paint, Backspace to text then Enter lines, Delete no-op, Cmd+A single-empty Enter with undo and redo, nonempty Cmd+A Enter blank replacement with undo and redo, single-line and multiline paste siblings. Regressions: enter-highlight probe 16 of 16, enter-split probe 14 of 14, selection-full probe 62 of 62. Screenshot vigil-figma/build-single-empty-two-tasks-dark.png, read back clean, two empty tasks and no highlight.
- Staged counts for this batch: deleted 0, added 0, modified 4, total 4. Modified: PROJECT_STATUS.md, src/components/notes/NotesView.tsx, src/lib/note-selection.ts, src/lib/note-selection.test.ts. README unchanged, Enter split and paste behavior already documented accurately.

- Dec 31 ~11:35am PT: privacy policy page for the Chrome Web Store submission, live at karls.design/vigil/privacy. Added public/privacy/index.html as a standalone page (dark #101012 palette, IBM Plex Sans with system-ui fallback, no scripts, link back to the app): stores-on-device inventory (browsing time per site and path, Notes, blocked sites, intent passes, settings), no account, no server, no analytics, the Google favicon image fetch disclosed (image only, domain only), 400-day pruning, uninstall deletes data, web demo note, contact email. The page ships inside the extension package too via public/, one source of truth for the policy. Verified locally this session on this checkout: build and build:extension pass, 137 tests pass, lint 0 errors and 14 pre-existing warnings. Staged counts for this batch: deleted 0, added 1, modified 2, total 3. Added: public/privacy/index.html. Modified: PROJECT_STATUS.md, CHROME_WEB_STORE_PUBLISHING.md.
