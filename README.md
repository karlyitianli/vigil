# Vigil

Keeping watch over your screen time, so your time stays yours.

Vigil tracks time spent across websites and turns it into daily, weekly,
monthly, quarterly, and annual reports. The goal is awareness and digital
wellness: helping people develop intentional screen time. No monitoring of
other people, no blocking in v1, local-first.

**Current state:** the frontend is the new-tab dashboard frame (period
selector, total-time card, top-sites table), matching the Figma mockup. It
still runs on synthetic, fictional data — the aggregation library computes
every number from `src/data/sessions-*.json`, and `src/data/load.ts` is the
seam where real tracking will plug in. There is no capture, no backend, and
no account system here.

## Next up

1. Real capture: a background service worker reading `chrome.history` /
   tab focus, writing sessions into `chrome.storage.local` behind the
   `load.ts` seam.
2. Then reports, intentions, and polish on top of real data.

## Test as an extension in Brave (load unpacked)

The repo ships a minimal Chrome MV3 shell (`manifest.json`, new-tab override)
so the dashboard can run as Brave's new tab page. No permissions beyond the
override, no background worker yet, data stays the synthetic fixture.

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
