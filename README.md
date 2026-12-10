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

1. Wrap this build in a minimal Chrome MV3 extension (new-tab override) so
   it can be loaded unpacked in Brave and tested as the default new tab.
2. Real capture: a background service worker reading `chrome.history` /
   tab focus, writing sessions into `chrome.storage.local` behind the
   `load.ts` seam.
3. Then reports, intentions, and polish on top of real data.
