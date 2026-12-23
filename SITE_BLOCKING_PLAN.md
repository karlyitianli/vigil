# Vigil site blocking plan

Researched December 23, 2026. Plan only, nothing built.

## Short verdict

Site blocking is feasible in the Vigil Chrome extension with declarativeNetRequest redirect rules to a Vigil interstitial page. The hard part is not interception. The hard part is designing friction that changes behavior without training the user to disable the extension, and being honest that an extension block is a speed bump the user installed, not a lock. Anyone can open another browser, use a phone, remove the extension, or turn it off. Vigil should say so plainly and design for the reflex moment, not for imprisonment.

Design principle: friction over force. Vigil already tracks time and plans the day in Notes. Blocking should connect those two: the interstitial shows what the user planned to be doing, how much time the site already took today, and offers a deliberate choice. one sec proves the pause works. Opal proves rules, sessions, and schedules work. Vigil can be the calmer middle: a candle, a breath, the current task, and a choice with a cost that rises on repeat.

Positioning against the references:

- one sec: pause first, block second. Breathing intervention before the app or site opens, intention prompt, re-intervention after a set time inside, strict blocks as the escalation. Vigil borrows the pause and the re-intervention, skips the intervention variety pack.
- Opal: rules first. Sessions, schedules, daily limits, open limits, Deep Focus that cannot be cancelled, gems and streaks. Vigil borrows sessions, schedules, and limits, skips gems, leaderboards, and score pressure. A score that punishes checking email fits Opal. It does not fit a vigil.
- Vigil: watchfulness. The block page is a moment of noticing, tied to the Notes plan and the tracker data Vigil already has. Neither reference has the user's own timed task list next to the block. That is the differentiator.

## What a block does

### Intercept

- Navigation to a blocked domain is redirected before the page loads, using a declarativeNetRequest redirect rule to an extension page, for example `blocked.html?target=<encoded original URL>&rule=<rule id>`.
- Only main-frame navigations redirect. Subresources, images, and embeds from a blocked domain on other sites keep loading, so a news article with an embedded video still works. Blocking embeds is a separate stricter option, not the default.
- Already-open tabs: when a block starts, open tabs on blocked domains are not yanked away mid-read by default. Options: leave them, show a badge, or redirect on next navigation. A strict session can offer "close or redirect open tabs now" as an explicit choice at start. Yanking tabs without warning destroys form state and trust.
- In-page navigation: single-page apps change URL without a network navigation. A content script or webNavigation listener catches history changes to blocked paths, for example youtube.com to youtube.com/shorts. Domain-level blocks do not need this. Path-level blocks do.

### Interstitial page

The block page is the product. Design, both themes, candle motif:

- Candle, lit, with the gust hover behavior. In light mode the amber candle, in dark mode the white and blue candle. The flame is the pause timer made visible: it settles as the wait completes.
- One line naming the moment: "x.com is on your block list." Or with a session: "Blocked until 11:30, during Deep work."
- Context from Vigil data: time on this site today and this week, attempts today, current or next timed task from Notes. Example: "42 minutes on x.com today. Deep work runs until 11:00."
- The friction element for the block type: breathing circle, countdown, intention field, puzzle, or typing challenge. See taxonomy.
- Choices, always in the same order, calmest first:
  1. Go back. Returns to the previous page or closes the tab if there is no history. Primary button.
  2. Open Notes. Jump to today's plan.
  3. Continue anyway, or take a timed pass, when the block type allows it. Secondary, smaller, never hidden, never dark-patterned.
- No shame copy, no red warnings, no streak loss threats. Copy states facts and the user's own earlier decision.

### Original tab and URL

- The original URL is preserved in the redirect target parameter, encoded, never sent anywhere. Continue restores the exact URL, including path and query, so a link to a specific post still lands on that post after a pass.
- Back button behavior: the interstitial replaces the navigation, so Back returns to the page before the blocked attempt, not into a redirect loop. This needs testing per browser, redirect rules can pollute history if done carelessly.
- Pass expiry while on the site: re-intervention. When a timed pass ends, the tab redirects back to the interstitial with "Your 5 minutes are up" and the same choices. Warn 30 seconds before with a small in-page notice if a content script is present, otherwise the redirect is abrupt and that abruptness is a stated cost of the pass.

### Logging

Every block event logs locally into the tracker dataset:

- Timestamp, domain, rule id, block type.
- Outcome: went back, opened Notes, continued, took pass with duration, pass expired and left, pass expired and renewed.
- Friction completed: breath finished, intention text length only (never the text by default), puzzle solved, wait endured.
- Session context: which Notes task was active, if any.

This turns blocking into measurement. Reports can show attempts per day, resist rate, and which sites pull hardest at which hours. That data is the reason to build blocking inside Vigil instead of recommending a separate blocker.

## Block types taxonomy

Friction scale: 1 is a glance, 5 is a wall. Bypass notes assume a motivated user with full device control, because that is the real threat model: the user's future self.

### 1. Pause and breathe

- Mechanism: interstitial with a breathing animation, 5 to 10 seconds, then Continue appears. Candle flame rises and settles with the breath.
- Friction: 1 to 2.
- Bypass: wait it out, every time. That is the point. The wait breaks the reflex loop even when the user continues.
- Best use: default for any newly blocked site, social and news reflex checks.
- Effort: small. Interstitial plus timer, no rule complexity beyond redirect.

### 2. Intention prompt

- Mechanism: "What are you here to do?" free text, minimum a few characters, or pick from chips: check messages, find something specific, bored, avoiding something. Continue unlocks after answering. Optionally: "How long?" sets the pass length.
- Friction: 2.
- Bypass: type gibberish. Mitigation is honesty framing, not validation. Chip answers lower the typing cost and produce cleaner data.
- Best use: sites with legitimate uses mixed with doomscrolling, YouTube, Reddit, X.
- Effort: small to medium. Form, storage of answer category, report rollup.

### 3. Puzzle or typing challenge

- Mechanism: solve to continue. Options: type a shown sentence exactly, simple arithmetic, follow-the-dot, hold a button for 10 seconds, retype the current task title. Difficulty can rise with attempts today.
- Friction: 3.
- Bypass: solve it, or disable the extension if it annoys enough. Puzzle fatigue is real, and a puzzle solved on autopilot stops working within weeks.
- Best use: escalation tier for sites where pause and intention failed, short-form video, gambling-adjacent sites.
- Effort: medium. Several puzzle types to rotate, accessibility alternatives required, a typing challenge excludes some users, hold-button and arithmetic alternatives needed.

### 4. Timed delay countdown

- Mechanism: Continue button disabled for a countdown, 15 seconds to 5 minutes, visible timer, no interaction needed. Escalating version: delay doubles per attempt within an hour.
- Friction: 2 to 4 depending on length.
- Bypass: wait, or open the site on the phone. Long delays on desktop push use to mobile, which may be worse.
- Best use: strong reflex sites during work hours, combined with intention prompt after the wait.
- Effort: small. Timer state must survive tab reload, store attempt timestamps.

### 5. Timed block, for example 5 minutes

- Mechanism: hard block for a set duration starting now or on a schedule. Interstitial shows time remaining, no Continue. User picks duration when starting: 5, 15, 25, 50, custom.
- Friction: 4 during the window.
- Bypass: other browser, phone, disable extension. Inside Chrome with the extension on, no pass except emergency break if enabled.
- Best use: "block x.com for the next hour while I write", pomodoro-style.
- Effort: medium. Rule add and remove on timer, alarms API to end blocks when the worker sleeps, state recovery on browser restart.

### 6. Indefinite block

- Mechanism: site blocked until the user turns the rule off in settings. Interstitial may still offer timed passes, or none, per rule setting.
- Friction: 4, or 5 with passes disabled.
- Bypass: settings page. Add friction there too: turning off an indefinite block can require the same pause, or a delay before it takes effect, for example changes apply after 10 minutes. Delayed-effect settings are the honest version of strict mode in an extension.
- Best use: sites the user has decided are done, news during a detox week, adult content filter style lists.
- Effort: small to medium. Persistent rule, settings UI.

### 7. Scheduled block

- Mechanism: recurring windows, weekdays 9 to 5, evenings after 10, weekends off. Rule activates and deactivates on schedule via alarms.
- Friction: 4 inside the window, 0 outside.
- Bypass: wait for the window to end, edit the schedule. Schedule edits during an active window can be delayed until the window ends, Opal and one sec both do versions of this.
- Best use: work hours social block, bedtime news block.
- Effort: medium. Schedule model, timezone and daylight saving handling, next-transition computation, missed transitions while browser closed.

### 8. Session block tied to a Notes timed task

- Mechanism: when a timed task is active, its block list applies. Task text could carry a marker, or the block list attaches to a category like Deep work. Interstitial names the task: "Blocked during Deep work, ends 11:00."
- Friction: 3 to 4, softened by the visible end time and the user's own plan.
- Bypass: edit the task, take a pass. Editing the plan to escape is visible in the data, which is itself useful.
- Best use: the Vigil-native feature. Blocking that knows what the user meant to be doing.
- Effort: medium to large. Notes data is in localStorage on the dashboard origin, extension worker needs chrome.storage.local as the shared store, migration path for notes, task-active detection, list attachment UI.

### 9. Daily limit, then block

- Mechanism: site allowed until tracked time today crosses a limit, 15 or 30 minutes, then pause or hard block for the rest of the day. Warning at 80 percent.
- Friction: 1 before the limit, 4 after.
- Bypass: the tracker only sees this browser, phone time does not count. State that on the rule.
- Best use: YouTube, news, sites with a legitimate daily ration.
- Effort: medium. Tracker already aggregates per domain per day, limit check on navigation and on a minute tick while the site is open, mid-session cutoff behavior needs a decision, redirect or finish-the-video grace.

### 10. Strict mode, no early exit

- Mechanism: for a timed or scheduled block, no pass, no pause, no edit until it ends. Settings changes queue until the block ends.
- Friction: 5 inside Chrome.
- Bypass: disable or remove the extension, other browsers, phone, another profile. An extension cannot prevent its own removal. Strict mode is a commitment device, not a cage, and the UI must say so before the user relies on it for something serious like gambling self-exclusion.
- Best use: short, deliberate sprints, exam week, deadline day.
- Effort: medium. Mostly policy enforcement across every exit path, plus the emergency break decision below.

## How a block is set

Entry points, in order of likely use:

1. Top sites row. Each row gets a block action. One click opens a small sheet: pause, intention, timed block, indefinite, with duration chips. The data is right there: "x.com, 3h 12m this week. Block it?"
2. Extension popup on the site itself. "Block this site" with the same sheet, domain prefilled, subdomain choice shown: block x.com only, or all of x.com including subdomains.
3. Block list management page. All rules in one place: domain, type, schedule, passes used today, edit, pause rule, delete. Bulk add by pasting domains.
4. Categories. Vigil already categorizes top sites. A rule can target a category, social, news, video, games, so new sites in the category inherit the block. Category membership needs a visible site list and per-site exceptions, category blocks surprise people.
5. Templates. One-tap starter sets: Social, News, Video, Short-form only (paths like /shorts, /reels), Work hours, Bedtime. Templates create editable rules, not hidden state.
6. Notes task attachment. A timed task or task category carries a block list, see type 8.

Defaults that matter:

- New block defaults to pause and breathe, not hard block. Escalation is offered after data: "You continued past the pause 9 of 10 times this week. Try intention prompt or a timed block?"
- Domain matching defaults to registrable domain plus subdomains, with exceptions list per rule.
- Passes default on for pause, intention, and indefinite. Off only in strict.
- Every rule shows its bypass honestly in settings: "Works in this browser profile only."

## Unlock and exception flows

- Timed pass: 1, 5, or 15 minutes from the interstitial, after completing the friction. Pass is per domain, countdown visible in the popup and optionally a toolbar badge. Expiry re-intervenes.
- Pass budget: optional daily cap, for example 3 passes per site per day, then hard block until tomorrow. Rising cost version: each pass today adds delay or puzzle difficulty.
- Emergency break: one per week, lifts all blocks for 1 hour, Opal's model. For Vigil, consider one per day for 15 minutes, logged prominently. The existence of a known exit reduces extension removal, which is the real failure mode.
- Cooldown: after a pass expires, next attempt within 30 minutes gets escalated friction.
- Snooze: pause a rule for today, from settings only, never from the interstitial. The interstitial is the reflex moment, settings is the deliberate moment. Keep exits in deliberate places.
- Streaks and rewards: skip gems and points. If anything, a quiet weekly line in reports: attempts, resisted, minutes not spent. Candle stays lit longer on good days is as far as gamification should go, and even that is optional.
- Anti-gaming: attempt counting includes reloads and back-button retries, pass timers run on wall clock not tab focus, rule edits during strict queue until end, disabling the extension is always possible and never punished. The goal is noticing, not winning against the user.

## Data and measurement

- Events: attempt, friction shown, outcome, pass taken and length, pass expiry outcome, rule created, edited, paused, deleted, emergency break used.
- Derived: attempts per day per site, resist rate (went back or opened Notes divided by attempts), continue rate by friction type, pass minutes per day, peak attempt hours, attempts during timed tasks versus outside.
- Time saved honesty: never claim "you saved 3 hours". The counterfactual is unknown. Report "12 attempts, 9 resisted, 35 pass minutes" and let the user judge. If an estimate is shown, label it an estimate with the method: resisted attempts multiplied by the user's median session length on that site.
- Reports integration: block stats join the existing Time view summaries, weekly report card gets attempts and resist rate, Top sites rows show a small blocked indicator and attempts.
- Privacy: all block data local in chrome.storage.local, same as tracker data. No domain lists leave the device. Export and delete controls alongside existing data controls. Intention text stored only if the user opts in, category chips stored by default.

## Technical plan

### Mechanism

- declarativeNetRequest dynamic rules with redirect action to the extension interstitial page, resourceTypes main_frame, urlFilter anchored to the domain. Redirect is an unsafe rule type: dynamic cap is 5,000 unsafe rules within 30,000 total dynamic rules since Chrome 121. A personal block list is tens of rules, quota is a non-issue. Category templates with hundreds of domains still fit.
- Redirect requires host access: declarativeNetRequestWithHostAccess permission plus host permissions for the blocked domains, or broad host permission. Permission strategy below.
- Alternative mechanism, tabs and webNavigation listener that redirects after navigation starts: works without host permission for the redirect itself, but the page may flash or start loading, and fast sites render before the redirect. declarativeNetRequest intercepts before load and is the right primary. webNavigation still useful for SPA path changes and attempt logging.
- Content script overlay instead of redirect: page loads behind a Vigil overlay. Worse: content is already there, one devtools delete away, and the site still tracks the visit. Redirect is cleaner and the visit never reaches the site, which is also a privacy plus worth stating.

### Rule management

- Rules derived from stored block config, rebuilt on every config change, session start and end, schedule transition, and browser startup. Single source of truth in chrome.storage.local, dynamic rules are a cache of it.
- Rule ids allocated per domain and type, allow rules at higher priority for exceptions and active passes. Pass equals temporary allow rule plus alarm to remove it.
- Domain matching: urlFilter with domain anchor covers subdomains. Path rules for short-form: urlFilter with path, plus SPA navigation watching. Query-string matching avoided, brittle and privacy-adjacent.
- Allowlist exceptions: per rule, specific subdomains or paths exempt, implemented as higher-priority allow rules.

### MV3 worker and timing

- Service worker sleeps. All timing through chrome.alarms: block end, pass expiry, schedule transitions, limit checks. Vigil already declares alarms and storage permissions.
- On worker wake and browser start, reconcile: recompute active rules from config and current time, fix drift, log missed transitions.
- Clock changes and timezone travel: schedules evaluated in local time at each reconcile, no stored absolute transition trusted blindly.

### Permissions

- Current manifest: tabs, idle, storage, alarms. Blocking adds declarativeNetRequestWithHostAccess and host permissions.
- Broad host permission at install ("read and change all your data on all websites") is a trust cliff for a privacy-positioned product and a Web Store review flag. Better: optional host permissions requested per domain when the user creates a block, "Vigil needs access to x.com to block it", granted in context. Category templates request the set at once with the list shown.
- Trade-off: per-domain optional permissions add a prompt per block and a failure path when declined. Declined permission means the rule cannot redirect, fall back to webNavigation redirect which needs tabs permission Vigil already has, with the flash caveat, or refuse the rule with explanation. Decide before building.
- Web Store: blocking functionality and host permissions need clear listing justification, single-purpose statement covers tracker plus blocker as one intentional-use product, privacy policy must name local-only block data.

### Honest limits

- Other browsers, other Chrome profiles, phone apps: untouched. Say it in onboarding and settings.
- Incognito: extensions are off in incognito unless the user enables "allow in incognito" for Vigil. Prompt for it during strict setup, detect and warn when a strict block runs without incognito coverage.
- Disabling or removing the extension ends all blocks. No extension can prevent this. Strict mode copy must not promise otherwise.
- DNS and hosts-file blocking are system-level alternatives Vigil will not do: no native helper, no admin rights, out of scope.
- Embedded content, cached pages, and already-open tabs have the behaviors defined above, not magic.
- Sites that move domains, mirror domains, and URL shorteners bypass domain rules. Category lists need maintenance, user-added domains are the durable part.

## one sec and Opal teardown

Behavior below is from vendor pages, help centers, and store listings checked December 23, 2026, plus independent reviews where noted. Efficacy numbers are vendor marketing claims unless a study is named.

| Mechanic | Source | What works | Borrow | Avoid |
|---|---|---|---|---|
| Breathing pause before opening | one sec core | Breaks muscle memory, choice returns after the breath, low resentment | Yes, default friction, candle as breath visual | Making it longer to seem serious |
| Intention and mood prompt | one sec pro | Names the reason, data shows patterns | Yes, chips plus optional text | Forcing journaling every time |
| Intervention variety: math, typing, rotate, mirror | one sec pro | Novelty keeps friction real | One or two, rotate rarely | Variety pack as the product, puzzle fatigue |
| Re-intervention after set time inside | one sec, Doom Scroll Emergency Brake | Catches the session that slipped through, pass expiry with a name | Yes, pass expiry re-intervention | Kicking out without warning |
| Strict block, cannot pause or leave | one sec pro | Commitment when chosen deliberately | Yes, with honest extension limits | Promising airtight, it is not, even on iOS reviews note escape routes |
| Scheduled and recurring blocks | both | Removes daily willpower spend | Yes | Schedule editing complexity up front |
| Sessions with intensity levels | Opal Normal, Timeout, Deep Focus | One decision, duration plus strictness | Yes, timed block with strict toggle | Three named tiers plus Hard Mode naming sprawl |
| Daily time and open limits | Opal app limits | Ration instead of ban | Yes, tracker data makes this native | Open limits, counting opens feels petty on desktop |
| Block and allow lists, Always and Never Allowed | Opal | Clear mental model | Yes, exceptions per rule | Allow-only mode for MVP, high footgun |
| Waiting room block screens, quote, breath, mini-game | Opal | Break becomes a decision | Breath yes, quote maybe | Mini-games, puns on a bad day |
| Emergency pass, once a week, one hour | Opal | Known exit prevents uninstall | Yes, tune cadence | Making it so rare it never helps |
| Gems, streaks, Focus Score, leaderboards | Opal | Motivation for some users | No, quiet weekly stats instead | Score pressure, peer comparison, reward currency |
| Breaks with intention and timer | Opal | Legitimate use gets a shape | Yes, timed pass with intention | Charging breaks against a score |
| Paywall shape | one sec free one app, pro for unlimited and strict; Opal free one rule, pro for Deep Focus and history | Free tier proves the mechanic | Note only, pricing decision separate | Paywalling strict mode safety features without thought |

Efficacy note: one sec cites peer-reviewed research on its intervention reducing app opens, and markets a large average usage reduction. The study supports the pause mechanic directionally. It does not transfer as a promised number for Vigil desktop blocking, and Vigil copy should not borrow the figure.

## Recommended MVP

Phase 1, pause and timed block, roughly 1 to 2 weeks:

- Block list with per-domain rules, set from Top sites row and popup.
- Two friction types: pause and breathe with Continue, and timed block with durations and no Continue.
- Interstitial with candle, site time today, attempts today, Go back, Open Notes, Continue or pass.
- Timed passes 5 and 15 minutes with expiry re-intervention.
- Attempt and outcome logging, simple stats in Time view.
- Optional host permission per domain, fallback behavior decided.
- Honest limits copy in settings.

Phase 2, intention and limits, roughly 1 week:

- Intention prompt with chips, escalation suggestion from data.
- Daily limit then block, warning at 80 percent.
- Indefinite blocks with delayed-effect turn-off.
- Emergency break.

Phase 3, schedules and Notes sessions, roughly 1 to 2 weeks:

- Recurring schedules with edit-delay during active windows.
- Session block tied to active timed task, requires notes storage move to chrome.storage.local or a sync bridge.
- Category rules and templates.
- Strict mode across timed and scheduled blocks.

Later, only with demand: puzzle and typing challenges, path-level short-form rules with SPA watching, allow-only sessions, grayscale or tab-close alternatives.

## Decision points for Karl

1. Default friction for a new block: pause, or ask every time?
2. Permission model: per-domain optional host permission with prompt, or broad host permission at install?
3. Pass defaults: lengths offered, daily cap, emergency break cadence.
4. Already-open tabs when a block starts: leave, badge, or redirect?
5. Mid-session daily limit hit: redirect immediately, grace period, or next navigation only?
6. Notes session block: worth the storage migration in phase 3, or category schedules cover it?
7. Strict mode: ship at all in an extension, given removal bypass, and with what copy?
8. Pricing: any block type behind a future paid tier, following one sec and Opal, or all free?

## Open questions

- Does the dashboard web version, karls.design/vigil without the extension, show block UI as a preview or hide it? Blocking only exists in the extension.
- Firefox and Edge: declarativeNetRequest exists in both with different quotas and permission behavior. Extension is Chrome-first, note portability, do not design for it yet.
- Shared computers and profiles: block data is per profile, no account sync, consistent with private by default.
- Accessibility: breathing animation with reduced-motion alternative, countdown readable by screen reader without chatter, puzzle alternatives, focus order on the interstitial, Continue reachable by keyboard after friction.

## Risks

- Extension removal: friction too high or a badly timed strict block and the user removes Vigil entirely, losing tracker and notes too. Mitigate with emergency break, gentle defaults, escalation from data.
- Permission prompt drop-off: host permission ask at first block may scare users. Mitigate with in-context explanation and the webNavigation fallback decision.
- Web Store review: host permissions plus redirect rules draw scrutiny. Mitigate with narrow permissions, clear listing copy, privacy policy update.
- Mobile displacement: desktop blocks push scrolling to the phone. Mitigate by framing Vigil as desktop watchfulness, not total screen time control.
- Category list maintenance: stale domain lists erode trust. User rules first, templates small and editable.

## Alternatives considered

- Redirect only to Notes, no interstitial: simpler, loses the pause and the choice, feels like a bug.
- Grayscale or blur the site: content script filter, site still loads and tracks, easy to ignore, possible later as a soft tier.
- Tab close on navigation: harsh, loses URL context, no measurement of intent.
- Delay page load without interstitial: invisible friction reads as slow network, no reflection moment.
- DNS or hosts blocking: system level, needs native helper and admin rights, out of scope for Vigil.

## Sources

Checked December 23, 2026.

- one sec, product and interventions: https://one-sec.app/
- one sec pro feature table: https://tutorials.one-sec.app/en/articles/3036418
- one sec manual blocks and strict mode: https://tutorials.one-sec.app/en/articles/3311298
- one sec recurring blocks: https://tutorials.one-sec.app/en/articles/3035522
- one sec review, mechanics and pricing checked against listings: https://unrotten.app/blog/one-sec-app/
- Opal versus one sec comparison, mechanics checked December 12, 2026: https://unrotten.app/blog/opal-vs-one-sec/
- Opal App Store listing, features as marketed: https://apps.apple.com/ca/app/opal-screen-time-control/id1497465230?platform=vision
- Opal review, sessions, intensity levels, limits: https://lifestack.ai/blog/opal-focus-app
- Opal feature teardown: https://productivity-apps.com/apps/opal
- Chrome content filtering and rule limits: https://developer.chrome.com/docs/extensions/develop/concepts/content-filtering
- Chrome declarativeNetRequest reference: https://developer.chrome.com/docs/extensions/reference/api
- Chrome MV3 content filtering limits background: https://developer.chrome.com/blog/improvements-to-content-filtering-in-manifest-v3
- Chrome permissions list and warnings: https://developer.chrome.com/docs/extensions/reference/permissions-list
