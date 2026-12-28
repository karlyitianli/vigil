# Vigil

Keeping watch over your screen time, so your time stays yours.

Vigil is a local-first screen time tracker, daily notes and calendar, and
intentional site blocker. It runs as a Chrome or Brave new-tab extension. A
public web demo shows the interface with sample data.

**Status:** alpha. Vigil is not published in the Chrome Web Store yet. Install
it by loading the unpacked extension build described below.

**Web demo:** [karls.design/vigil](https://karls.design/vigil/)

## What Vigil does

### Time

- Tracks active browsing time by domain in the extension.
- Shows Today, Week, Month, Quarter, and Year reports.
- Lists top sites with status, category, visits, time spent, and share of
  time.
- Shows a domain's top page paths on hover. Paths are pathname only, with no
  query string or fragment.
- Starts weeks on Sunday and resets Today at local midnight.

### Notes

- Keeps a separate notes page for each day.
- Supports tasks, bullets, numbered items, indentation, drag reordering, and
  keyboard shortcuts. Enter splits a block at the cursor, Shift+Enter adds a
  line inside the same block. Selection works across blocks: Shift plus
  arrow keys, mouse drag, Shift-click, and Cmd or Ctrl plus A all select
  ranges that copy, cut, delete, typing, and paste act on as one range.
  Copy and cut write plain text with indentation, bullets, numbering, and
  task state preserved, and pasting multiline text parses those markers
  back into blocks. Cmd or Ctrl plus Z undoes edits for the day, including
  splits, pastes, cuts, indent, drag reorder, and checkbox toggles.
- Reads inline times in task text, such as `Write report 9a - 10a`, and
  derives the day calendar from those tasks.
- Lets timed tasks move and resize on the calendar, with the new time written
  back into the task text.

### Blocking and intentional passes

- Each site in Top sites has an **Allowed** or **Blocked** status.
- Blocking a domain also blocks its subdomains. Lookalike domains are not
  matched.
- Visiting a blocked site redirects the tab to a page that says the domain
  **is under watch** and shows today's attempt count.
- **View notes** returns to today's Notes. **Continue anyway** opens
  **Choose an intent for {domain}**.
- Enter a task, choose 5, 10, 15, 30, 45, or 60 minutes, then select
  **Continue for N minutes**. The button reads **Continue** and stays disabled
  until a task and duration are present.
- Continue adds the task to today's Notes with an inline time range, shows an
  Undo toast, and opens the site for the selected duration.
- With host access granted for that domain, a pass pill on the site shows the
  task, countdown, and **End** button. End and countdown expiry redirect that
  tab back to the normal block page. There is no 30-second warning.
- Ending a pass early shortens that exact Notes task to the actual end time,
  rounded to the nearest minute with a one-minute minimum, and marks it done.
  Countdown expiry leaves the planned time range and leaves the task unchecked.
- Blocking itself does not request a permission prompt. The only prompt in
  this flow is the optional host-access request for the pass pill, once per
  pass domain. Declining still opens the site for the pass, just without the
  pill or expiry redirect. The next navigation after expiry blocks again.

## Install the extension

Vigil is a Manifest V3 extension with a new-tab override and background
service worker.

1. Clone the repository:

   ```bash
   git clone https://github.com/karlyitianli/vigil.git
   cd vigil
   ```

   You can also download and unzip the repository from GitHub.

2. Install dependencies:

   ```bash
   npm install
   ```

3. Build the extension:

   ```bash
   npm run build:extension
   ```

4. Open `chrome://extensions` in Chrome or `brave://extensions` in Brave.
5. Turn on **Developer mode**.
6. Select **Load unpacked** and choose the generated `dist-extension`
   folder.
7. Open a new tab. Vigil replaces the browser's default new-tab page.

After changing code, run `npm run build:extension` again, reload Vigil from
the extensions page, and open a fresh tab.

To remove Vigil, remove it from the browser's extensions page. Browser
storage for the extension is removed with it.

## Web demo

[karls.design/vigil](https://karls.design/vigil/) uses sample time data so
the interface can be viewed without installing the extension. It does not
show your real browsing time.

Notes entered in the web demo stay in that website's browser storage and do
not transfer to the extension. Clicking a site's status in the demo opens a
**Blocking needs the extension** popover. Its **Get the extension** button is
currently disabled because there is no store listing yet.

## Permissions

| Permission | Why Vigil uses it |
| --- | --- |
| `tabs` | Reads the active tab URL for time tracking, watches navigations for blocked domains, and redirects blocked or expired-pass tabs. |
| `idle` | Stops time accrual when the device is idle or locked, subject to the audible-tab rule below. |
| `storage` | Stores tracker, blocked-domain, and pass data in `chrome.storage.local`. |
| `alarms` | Wakes the service worker about once a minute to flush tracked time. |
| `scripting` | Injects the pass pill into a site during an intentional pass. |
| Optional host access | Requested only for the pass domain when Continue is selected, so the pill can appear on that site. Blocking does not need it. |

The manifest declares optional host access as `*://*/*` so Vigil can request
the specific domain chosen for a pass. The runtime request is limited to that
domain and its subdomains.

## Privacy and data

Vigil has no account system and no Vigil backend. Core product data stays in
the browser profile:

- Tracker seconds, visit counts, and top paths by domain and local day in
  `chrome.storage.local`. Tracker day buckets older than 400 days are pruned.
- Blocked domains and active passes in extension storage, mirrored from the
  dashboard state.
- Block attempt counts by domain and day.
- Notes, theme, and interface preferences in local storage for the extension
  or web-demo origin.

The tracker reads tab URLs to identify domains and pathnames. It does not
store URL query strings or fragments. It does not read page content,
keystrokes, form values, or screenshots. The pass pill displays the task and
countdown that you entered on the intent page.

Vigil has no analytics or telemetry. The web demo and extension build do
not load any remote tracking script.

## Development

```bash
npm install
npm run dev
npm run build
npm run build:extension
npm test
npm run lint
```

- `npm run build` builds the web demo into `dist/`.
- `npm run build:extension` builds the extension into `dist-extension/` and
  copies `manifest.json` into it.

## FAQ

### What is Vigil?

Vigil combines three tools in the new-tab page: screen time reports, daily
Notes with a derived calendar, and site blocking with time-limited
intentional passes. It is for awareness of your own browsing, not monitoring
other people.

### Who is Vigil for?

Anyone who wants to see where browsing time goes, plan the day in Notes, and
add friction before opening distracting sites. Blocking is deliberately
simple: choose a task and duration, use the site for that pass, then return
to the block page when time expires.

### How does time tracking work?

The extension service worker watches the active tab in the focused window.
For `http` and `https` pages, it records seconds for the tab's domain, visit
counts, and top page paths by local day. It flushes about once a minute. If
the browser suspends the worker between flushes, a small amount of recent
time can be lost.

### What does not count toward the clock?

- Browser system pages, extension pages, and Vigil's own new-tab page.
- Non-web pages.
- Idle or locked time after 60 seconds without input, unless a tab in the
  focused window is playing audio. Audible media can continue to accrue time
  to that tab's domain.

### What exactly is recorded?

Seconds per domain, visit counts, and up to eight top page paths per domain
per day. A visit is one continuous run on a domain. Paths contain the
pathname only. Query strings and fragments are dropped before storage.

Notes, blocked domains, attempt counts, passes, theme, and interface
preferences are also stored locally as described under Privacy and data.

### Where does my data go?

Core Vigil data stays in your browser profile. There is no Vigil server,
account, analytics, or telemetry in the web demo or extension.

### How does blocking work?

Set a site to **Blocked** in Top sites. Vigil watches tab URL changes and
redirects navigations for that domain or its subdomains to the block page.
No permission prompt appears when blocking a site or when a blocked site is
redirected.

Because the redirect happens as navigation commits, the blocked site may
flash briefly. Back can also land on the blocked site and redirect forward
again. Long-press or right-click Back can be used to choose an earlier page.

### What happens when I continue anyway?

The intent page asks what you will do and how long it will take. Continue
adds that task to today's Notes, starts a pass for the selected duration, and
opens the site. An Undo toast can cancel the task and pass before the site
opens. Selecting **End** on the pass pill before time runs out shortens the
task range to the actual end time and marks the task done.

### Why does Chrome ask for site access during a pass?

That prompt is only for the pass pill overlay. Chrome requires host access to
inject the pill into the site. Vigil requests the pass domain and its
subdomains when you select Continue. After access is granted, later passes
for that domain do not prompt again.

If you decline, the pass still works and the site opens. There is no pill,
End button, or automatic expiry redirect in that tab. After the pass expires,
the next navigation to the blocked domain redirects to the block page.

### What happens when a pass expires?

With the pill present, countdown expiry redirects that tab to the normal
block page, with the same under-watch copy as any blocked navigation. There
is no separate 30-second warning. The intent button already states the pass
length, such as **Continue for 10 minutes**, and the pill shows the countdown.
Expiry does not shorten the Notes task or mark it done, only **End** does.

### Does blocking affect tabs that are already open?

Changing a site to Blocked does not immediately close or redirect tabs that
are already open. The next navigation in a tab is checked. A tab with a pass
pill redirects at expiry or when End is selected.

### Does the web demo block sites or show real data?

No. The demo uses sample time data. Its status control explains that
blocking needs the extension. Notes in the demo are stored only for the demo
website origin and do not sync with the extension.

### When does Today reset?

At local midnight on your device. Time crossing midnight is split between
the two days. Week, Month, and Quarter views show days, hours, minutes, and
seconds. Year shows days. Weeks start on Sunday.

### Is Vigil available in the Chrome Web Store?

Not yet. Load the unpacked `dist-extension` build for now. Before store
submission, the listing, privacy disclosures, screenshots, and review
materials must be completed.

### Does Donate work?

Not yet. The Donate button is currently a placeholder and does not open a
payment flow.
