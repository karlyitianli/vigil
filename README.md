# Vigil

Keeping watch over your screen time, so your time stays yours.

Vigil tracks time spent across websites and turns it into daily, weekly,
monthly, quarterly, and annual reports. The goal is awareness and digital
wellness: helping people develop intentional screen time. No monitoring of
other people, no blocking in v1, local-first.

**Current state:** the frontend is the new-tab dashboard frame (period
selector, total-time card, top-sites table), matching the Figma mockup. As an
extension, it tracks your real browsing: a background service worker records
seconds per domain and each domain's top page paths, per local day, in
`chrome.storage.local`, and the dashboard
reads it through `src/data/load.ts`. The web page still serves synthetic,
fictional data so the design can be viewed anywhere. There is no backend and
no account system.

## Next up

1. Historical backfill: import past browsing so reports aren't empty on
   day one.
2. Then reports, intentions, and polish on top of real data.

## Test as an extension in Brave (load unpacked)

The repo ships a Chrome MV3 extension (`manifest.json`, new-tab override,
background service worker) so the dashboard can run as Brave's new tab page
and track real time. Permissions are `tabs`, `idle`, and `storage`.

Want a look before installing? karls.design/vigil shows the dashboard with
sample data (nothing is tracked there).

First, get the code onto your machine:

1. From github.com/karlyitianli/vigil, click the green **Code** button and
   choose **Download ZIP**, then unzip it (or `git clone` it if you have git).
2. Install Node if you don't have it yet (npm ships with Node): grab the LTS
   installer from nodejs.org and click through.
3. In a terminal, `cd` into the folder and run `npm install`. First time
   only; it takes a minute.

Then build and load it:

4. Build the extension bundle: `npm run build:extension`.
   This builds with relative asset paths into `dist-extension/` and copies
   `manifest.json` into it.
5. Open Brave and go to `brave://extensions`.
6. Turn on **Developer mode** (toggle, top right).
7. Click **Load unpacked** and select the `dist-extension` folder.
8. Open a new tab (Cmd+T / Ctrl+T): Vigil now replaces Brave's default
   new tab. The period selector, clock, and top-sites table all work there.
9. To stop using it: back on `brave://extensions`, click **Remove** on the
   Vigil card.

Notes:

- Unpacked extensions show a generic puzzle-piece icon instead of a store
  icon; that's expected and harmless.
- After changing code, re-run `npm run build:extension`, then click the
  reload arrow on the Vigil card in `brave://extensions` and open a fresh
  new tab.
- The web build (`npm run build` → `dist/`) is unchanged and still deploys
  to karls.design/vigil; only `build:extension` touches `dist-extension/`.

## FAQ

**What is Vigil?**

A screen-time dashboard that shows where your browsing time actually goes. It
counts time spent per website and turns it into daily, weekly, monthly,
quarterly, and yearly views: a live timer for today, top sites, categories,
and each site's share of your time. It runs as a web page and as a
Chrome/Brave new-tab extension.

**Who is Vigil for?**

Anyone who wants awareness of their own screen time. It is built around
digital wellness, not control: see where the hours go, decide what to change.
No monitoring of other people, no blocking.

**Why track time instead of visits?**

Browser history only counts visits, not how long you stayed. A site you leave
open in the background all day and a site you check once look identical in
history. Vigil counts seconds, which is what "screen time" actually means.

**How does the tracking work?**

As an extension, Vigil runs a small background service worker. While a tab is
the active tab in a focused window, it adds up seconds for that tab's domain
and writes the tally to storage about once a minute. If Chrome suspends the
worker between flushes, at most the last minute goes unrecorded.

**What doesn't count toward the clock?**

- **Idle:** after 60 seconds with no keyboard or mouse input, time stops
  accruing until you're active again.
- **Locked screen:** never accrues.
- **System pages:** `chrome://` pages and Vigil's own new tab never accrue.
- Only `http`/`https` pages are counted.

**What exactly does it record?**

Two things: seconds per domain, per local day, and each domain's most-visited
page paths (like `/feed` or `/watch`) for the dashboard's hover card. Paths
are pathname only: the query string and fragment are never stored, so tokens,
searches, and session ids in a URL don't land in storage. It reads the active
tab's URL and nothing else about the page — no page content, no
keystrokes, no screenshots.

**Where does my data go?**

Nowhere. Everything lives in `chrome.storage.local` in your own browser
profile. There is no server, no account, no analytics, and the extension
requests only three permissions: `tabs`, `idle`, and `storage`. Remove the
extension and the data goes with it.

**When does "Today" reset?**

At your device's local midnight. A session running across midnight is split
at 00:00:00, and every second belongs to the day it happened in. Your device
clock matters: if it's set to the wrong time or zone, the reset moves with it.

**How are the longer periods displayed?**

Week, month, and quarter show days, hours, minutes, and seconds; the year
view shows days only. Weeks start on Sunday.

**Does the web page show my real numbers?**

Not yet. The web build serves sample data so the design can be viewed
anywhere without installing anything; the extension is where your real
tracked time shows up.

**How do I install it?**

See ["Test as an extension in Brave"](#test-as-an-extension-in-brave-load-unpacked)
above: get the code, `npm install`, `npm run build:extension`, then load the
`dist-extension` folder via `brave://extensions`.
