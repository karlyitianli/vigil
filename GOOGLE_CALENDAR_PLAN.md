# Google Calendar integration plan

Researched Dec 23, 2026. Plan only, nothing built, no signup, no credentials.

## Short answer

Yes, feasible as a Chrome extension, and the extension is the cleanest place to do it. Chrome has a built-in identity API made for exactly this: the extension declares an OAuth client and scopes in the manifest, Chrome runs the Google consent flow against the Google account signed into the Chrome profile, caches the access token, and hands the extension short-lived tokens on request. No backend, no refresh token storage, no client secret in the code.

The hard part is not the code. The hard part is Google OAuth verification. Calendar scopes are sensitive scopes. A public app requesting them needs Google review before accounts outside a small test list can connect: verified domain, privacy policy naming the data use, per-scope justification, and a demo video. Google states sensitive scope verification can take up to 10 days, and reported timelines with back-and-forth run longer. Calendar scopes are sensitive, not restricted, so there is no paid annual security assessment of the kind Gmail and broad Drive scopes require.

Recommended first step, if Karl wants this at all: read-only overlay, or one-way push to a dedicated Vigil calendar using the narrowest scope. Full two-way sync is a different product with conflict rules, and it fights the current private-by-default, no-account positioning.

## What integration could mean, ranked

1. **Read-only overlay.** Google events appear on the Vigil day calendar next to Vigil tasks, visually distinct, not editable in Vigil. Answers "what is already on my day" while planning. Scope: `calendar.events.readonly` or `calendar.readonly`. Vigil data never leaves the device. Google data comes down and is displayed, cached locally at most.
2. **One-way push to a dedicated Vigil calendar.** Timed Vigil tasks are written to a secondary calendar named Vigil that the app creates. The user sees Vigil plans inside Google Calendar, on phone and everywhere else, and can hide or delete the whole calendar in one move. Scope: `calendar.app.created`, which confines access to calendars the app itself created. This is the narrowest write scope and the easiest privacy story.
3. **Two-way sync, Vigil tasks as events.** Edits on either side propagate. A task moved in Google Calendar rewrites the inline time in the Vigil task text, a task edited in Vigil patches the event. Scope: `calendar.events` if writing to the primary calendar, or `calendar.app.created` if confined to the dedicated calendar. Needs identity mapping, conflict rules, deletion semantics, and a sync engine. This is where most calendar integrations quietly become support burdens.
4. **Full bidirectional editing of Google events.** Vigil becomes a Google Calendar client: edit titles, attendees, recurrence, locations on events Vigil did not create. Scope: `calendar.events` or full `calendar`. Largest surface, most ways to corrupt someone's real calendar, weakest fit for a digital wellness tool. Not recommended.

Levels 1 and 2 compose well: overlay existing commitments, push Vigil plans to their own calendar. Level 3 only if users demand it after living with 1 and 2.

## How it works in the extension

### Identity and consent

- A Google Cloud project holds an OAuth client of type Chrome Extension, bound to the extension ID. The manifest gains an `identity` permission and an `oauth2` block with `client_id` and `scopes`.
- On a user click, for example "Connect Google Calendar" in Notes, the extension calls `chrome.identity.getAuthToken({ interactive: true })`. Chrome shows the Google consent screen for the profile account. Chrome guidance is explicit: interactive requests should come from UI explaining the authorization, never at first launch.
- Later calls use `interactive: false`. Chrome caches tokens in memory and returns a fresh one when the old expires, as long as consent stands. Access tokens are short-lived, about an hour. The extension never sees or stores a refresh token, and there is no client secret to leak. This is the single biggest advantage of the extension route.
- Scopes can be passed per call, overriding the manifest list, which enables incremental authorization: ask for read-only first, ask for write only when the user turns on push. Google recommends requesting scopes at the time of need, as few as possible per request.
- Disconnect: `removeCachedAuthToken` plus revoking the grant, and deleting local cached calendar data. The user can also revoke from their Google account page at any time, and the code must treat that as a normal state, not an error storm.
- Account identity is the Chrome profile account. Multi-account users get the profile account, not an account picker, unless the flow is built differently. This is a real limitation to state in the UI.

### Calendar API operations

- List calendars: `calendarList.list`, needs a calendar list or read scope. Needed for overlay calendar picking.
- Read events: `events.list` with `timeMin` and `timeMax` for the viewed day or week, `singleEvents: true` to expand recurring instances. For incremental updates, store `nextSyncToken` from the last page and pass it back as `syncToken` to get only changes, including deletions as cancelled events. A 410 response means the token died: wipe the local copy and full-sync again.
- Create the dedicated calendar: `calendars.insert`, allowed under `calendar.app.created`.
- Write events: `events.insert`, `events.patch`, `events.delete`. Patch costs three quota units, so get-then-update or careful patching both matter at scale, though Vigil volumes are tiny.
- Idempotent insert: the client can choose the event `id`, base32hex, unique per calendar. Deriving the ID from the Vigil task ID makes retries safe instead of duplicating events. The Vigil task ID also belongs in `extendedProperties.private` for lookup.
- Quota: documented at 10,000 requests per minute per project and 600 per minute per user per project. Vigil polling a few calendars a few times an hour is nowhere near this. Quota only bites if polling is naive or a sync loop runs away, which is a design bug, not a capacity problem.

### Freshness without a backend

- Push notifications via `events.watch` require a public HTTPS webhook endpoint with a valid certificate. An extension has no such endpoint. Watch channels are a backend feature, full stop. Adding one means running a server, storing refresh tokens server-side, and becoming a data controller for other people's calendars. That is a different company shape than Vigil today.
- So freshness is polling. MV3 service workers die after about 30 seconds idle, timers do not survive, and state must live in storage, not globals. The pattern: `chrome.alarms` wakes the worker on a cadence, the worker calls `getAuthToken({ interactive: false })`, fetches changes with the sync token, writes results to `chrome.storage.local`, and the dashboard renders from storage.
- Sensible cadence: fetch on Notes open and on day change, plus an alarm every 15 to 30 minutes while Chrome runs. Calendar data being a few minutes stale is fine for planning. Anything promising real-time sync without a backend is lying.
- The dashboard is also a web page at karls.design/vigil. Extension pages can call the identity API; the plain web page cannot. If the dashboard runs as the extension new tab or an extension page, identity works. If it runs on the open web, it needs the web flow below. One codebase, two auth seams, shared calendar logic behind an interface.

## Web dashboard path, for comparison

- Google Identity Services token client: `google.accounts.oauth2.initTokenClient` with a web OAuth client, authorized JavaScript origins restricted to karls.design. User clicks connect, Google popup returns a short-lived access token, the page calls the Calendar API directly.
- No refresh token in the browser token model. When the token expires, request another, which may or may not prompt depending on consent state. Background polling while the tab is closed is impossible. Sync happens only while the page is open.
- The authorization code flow with a backend gives refresh tokens and offline sync, at the cost of running a server that stores tokens. Not worth it for Vigil's shape.
- Verdict: extension identity is cleaner in every way that matters here. Token custody by Chrome, silent renewal, alarm-driven polling, no origin juggling. The web path is a fallback for users without the extension, and it can share the mapping and rendering code behind a small auth adapter.

## Data model mapping

Vigil task today: free text with an inline time range, a date from the day it sits on, done state, indent level, kind (task, bullet, numbered). Google event: summary, start and end as dateTime with time zone or date for all-day, description, location, attendees, recurrence, status, etag, extended properties.

- Title: task text with the inline time span stripped, which the calendar derivation already computes.
- Start and end: inline range on the task's date, in the user's local time zone, sent as dateTime with explicit timeZone. Lone time means one hour, matching current derivation. End is exclusive in Google, which matches a range ending at 10a meaning free at 10.
- Done state: no Google equivalent. Options: prefix the summary, set transparency, or delete the event on completion. Cleanest for a dedicated calendar: completed tasks stay, summary unchanged, and Vigil remains the source of truth for done. Anything clever here creates confusion in the Google UI.
- Indent and bullets: no equivalent. Bullets and numbered blocks never become events. Indented timed tasks become events like any timed task, hierarchy lost on the Google side, preserved in Vigil. Acceptable, state it.
- Identity: local mapping table of Vigil task ID to calendar ID, event ID, etag, and last synced hash of title and times. Client-chosen event ID derived from task ID for idempotent insert. Task ID in `extendedProperties.private` as a second lookup path.
- Recurring events: overlay must expand instances with `singleEvents: true` and treat them as read-only pictures. Vigil tasks do not recur, so push never creates recurrence. Two-way sync touching a recurring series is where integrations go to die: editing one instance versus the series, exceptions, and moved instances. Another reason level 4 stays off the table.
- All-day events: overlay renders them in an all-day strip or as a note, not as midnight-to-midnight blocks. Vigil has no all-day task concept, so push never creates them.
- Time zones: Vigil times are wall-clock local. Send the IANA zone with every event. Travel changes what the wall clock means; Google handles display conversion, Vigil keeps the text as typed. For overlay, convert event instants into local wall time for the grid, and show the zone only when it differs.
- Conflicts: level 1 and 2 have none by construction, one writer per surface. Level 3 needs a rule, and last-writer-wins with etag checks (`If-Match`, 412 means refetch and reapply) is the only sane starting point, plus a visible "changed in Google Calendar" state rather than silent overwrite of task text.
- Deletions: deleting a Vigil task deletes its pushed event. Deleting the event in Google, under level 2, is respected until the task next changes, or the event is recreated on next sync. Pick one and say so in the UI. Recommendation: deletion in Google sticks, task keeps a "not on calendar" state, user can re-push explicitly. Recreating deleted events behind the user's back is hostile.
- Offline queue: writes made offline or while consent is broken queue in storage with the task ID and intended operation, replayed in order on reconnect, idempotent IDs making replay safe. Reads simply show last cached state with a stale indicator.

## Privacy and trust

- Scope ladder, narrowest first: `calendar.app.created` touches only calendars Vigil created. `calendar.events.readonly` reads events everywhere the user can see. `calendar.readonly` reads everything including calendar metadata. `calendar.events` writes events on all calendars. Full `calendar` adds sharing and permanent deletion of calendars themselves, never justified here.
- All of these are sensitive scopes. Google review requires: verified domain ownership, a homepage describing the app, a privacy policy on that domain naming exactly what Google data is accessed and why, justification per scope including why a narrower scope fails, and a demo video showing the consent flow and the feature using the data. Google states the process can take up to 10 days. Budget several weeks with revisions.
- Before verification, the OAuth app sits in testing mode: capped test users, and consent screens warn that the app is unverified. Fine for Karl and a handful of testers, not shippable to the public.
- Chrome Web Store side: the listing and privacy declarations must disclose calendar data handling, permissions must be the narrowest the feature needs, and data practices changes after install must be disclosed. The `identity` permission and host access to googleapis.com get reviewer attention. Single-purpose framing matters: calendar overlay for planning fits the Notes purpose, but the listing copy has to say so plainly.
- What leaves the device: level 1, nothing of Vigil's, Google events come down and live in local storage. Level 2, timed task titles and times go to Google, into a calendar the user can see, hide, export, or delete. No Vigil server sees anything in either level. That sentence is the trust pitch, and it is only true because there is no backend. Keep it true.
- Positioning tension: Vigil sells intentional screen time and private-by-default notes. Asking for calendar access is asking for the most sensitive schedule data a person has. The dedicated-calendar scope is the answer to that tension: Vigil can only touch the calendar it made, the consent screen says so in Google's own words, and disconnect plus calendar deletion removes every trace. Read overlay asks for more trust and should be a separate, later, clearly optional toggle, requested incrementally only when the user turns it on.

## Risks and failure modes

- Verification rejection or delay: the top schedule risk. Mitigation: narrowest scope, privacy policy written before code, demo video scripted around the exact consent flow.
- Token revocation and consent withdrawal: silent token calls fail. UI must show a calm reconnect state, stop polling, never loop consent prompts.
- Account switching: Chrome profile account is the account. Work and personal calendars in different profiles means different Vigil data per profile, which matches extension storage anyway. State it, do not fight it.
- Workspace admin restrictions: organization admins can block sensitive scopes for untrusted clients. Some work calendars will simply refuse. Error copy should name this possibility.
- Duplicate events: retries without idempotent IDs, or mapping table loss after storage clear. Client-chosen IDs plus extended property lookup plus a reconcile pass on connect.
- Sync loops, level 3 only: Vigil writes event, poll sees change, rewrites task text, which rewrites event. Hash comparison and origin tagging in extended properties break the loop. Still the strongest argument against level 3.
- MV3 worker death mid-sync: every sync step must be resumable from storage, operations idempotent, no in-memory queues.
- Multiple calendars on overlay: user picks which calendars show, default primary only, colors per calendar, decluttered rendering so Google events do not shout over Vigil tasks.
- Quota and backoff: 403 or 429 usageLimits means exponential backoff with jitter, and polling cadence drops. At Vigil volumes this signals a bug.
- Web Store review: new permission plus sensitive data equals slower review and possible rejection if listing copy undersells the data use. Disclose early, in the listing, in the UI, in the privacy policy, same words everywhere.

## Recommended MVP and phased plan

Phase 0, decision and paperwork, no code. Karl picks level 1, level 2, or both, and whether public launch waits for verification or ships to testers first. Draft privacy policy section and store listing disclosure. Effort: half a day of decisions and writing, plus Google review clock once submitted.

Phase 1, connect and read overlay. Cloud project, Chrome Extension OAuth client, manifest identity permission and scopes, connect and disconnect UI in Notes, calendar picker, events.list for viewed day, overlay rendering distinct from Vigil blocks, cache in extension storage, alarm polling, stale and reconnect states. Effort: 3 to 5 days. Verification submission can start once the flow is demoable.

Phase 2, one-way push to dedicated Vigil calendar. Incremental authorization for `calendar.app.created`, create calendar on first push, mapping table, insert patch delete on task change, offline queue, deletion-respected rule, reconcile on connect. Effort: 3 to 5 days including edge cases.

Phase 3, polish and trust surfaces. Sync status line, last synced time, disconnect that offers calendar deletion, error copy for admin blocks and revocation, Web Store listing update, demo video final cut. Effort: 2 to 3 days plus review cycles.

Phase 4, only on demand, two-way on the dedicated calendar. Poll-driven change detection, task text rewrite on Google-side moves, conflict state UI, loop protection. Effort: 1 to 2 weeks, and a permanent maintenance tail. Decision point with real user evidence, not speculation.

Total to a shippable level 1 plus 2: roughly 2 weeks of build spread around a verification process that should start early and run in parallel.

## Decision points for Karl

1. Overlay, push, or both, and in which order. Recommendation: push first if the goal is plans visible on phone, overlay first if the goal is planning against real commitments. The scope story is cleaner for push.
2. Dedicated Vigil calendar versus writing to primary. Recommendation: dedicated, always. It is the privacy story and the undo button.
3. Public launch gated on Google verification, or tester release first while review runs.
4. Whether the web dashboard gets the Identity Services fallback, or calendar features are extension-only and the web page says so.
5. Done tasks on the pushed calendar: stay, get marked, or get removed. Recommendation: stay unchanged.
6. Deletion in Google respected or recreated. Recommendation: respected.

## Open questions

- Does the extension currently ship from the same manifest and ID that would hold the OAuth client, and is the ID stable across the Web Store listing and local builds. The OAuth client binds to the extension ID, so ID churn breaks consent.
- Where does the dashboard run for most users, extension new tab or karls.design. That decides whether phase 1 covers everyone or needs the web fallback sooner.
- Is there an existing privacy policy page on karls.design that verification can point at, or does one get written from scratch.
- Any appetite for a backend ever. If yes, watch channels and refresh tokens change the freshness and multi-device story. If no, polling and per-device state are permanent, and the plan above already assumes that.

## Alternatives

- ICS export: generate a .ics file of timed tasks for manual import. Zero scopes, zero verification, stale the moment it is exported. Good stopgap, bad sync.
- Subscribe feed: Vigil publishes an ICS URL Google Calendar can subscribe to. Needs a server or a hosted file that updates, which breaks no-backend and puts task titles on a URL. Google refreshes subscribed feeds on its own slow schedule. Weak fit.
- Import by file: user exports from Google Calendar, Vigil reads the ICS locally for overlay. No scopes, no account, manual and stale. Privacy perfect, freshness poor.
- Link out: button opening Google Calendar at the viewed day. Trivial, honest, solves nothing about seeing both in one grid.
- No integration: Vigil stays a private planning surface, Google Calendar stays the system of record for commitments, user bridges by eye. This remains a defensible product stance, and every level above should have to beat it.

## Sources

- Chrome identity API reference: https://developer.chrome.com/docs/extensions/mv2/reference/identity
- Extension service worker lifecycle: https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
- Migrate to a service worker, alarms over timers: https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers
- OAuth 2.0 scopes for Google APIs, Calendar scope list: https://developers.google.com/identity/protocols/oauth2/scopes
- Sensitive scope verification: https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
- Calendar push notifications, webhook requirement: https://developers.google.com/workspace/calendar/api/guides/push
- Google Identity Services migration and token model: https://developers.google.com/identity/oauth2/web/guides/migration-to-gis
- Granular permissions and incremental authorization: https://developers.google.com/identity/protocols/oauth2/resources/granular-permissions
- Chrome Web Store program policies: https://developer.chrome.com/docs/webstore/program-policies/policies
