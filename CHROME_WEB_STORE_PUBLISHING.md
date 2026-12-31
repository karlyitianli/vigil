# Vigil Chrome Web Store publishing

Stored Dec 24, 2026 at Karl request. Plan only, do not publish yet.

## Blockers before upload

Resolved Dec 25, 2026: Google Analytics and its remote gtag script were removed from the shared index.html, so neither the web demo nor the extension package loads analytics or remotely hosted code from that tag.

1. Resolved Dec 31, 2026: the privacy policy is live at https://karls.design/vigil/privacy (source: public/privacy/index.html). It covers browsing time per site and path, Notes content, blocking, local storage, no analytics, no sale of data, no server account, the favicon image fetch, 400-day pruning, and deletion by uninstall.
2. Prepare store assets: 128 by 128 icon, already declared in manifest.json, at least one 1280 by 800 screenshot, up to five, detailed description, category Productivity, language.
3. Draft one justification per permission, ready to paste into Privacy practices:
   - tabs: track the active site for time totals and redirect blocked tabs to the block page.
   - idle: pause time counting while the user is away from the computer.
   - storage: save time totals, Notes, blocked sites, passes, and settings locally.
   - alarms: scheduled local checks tied to tracking and passes.
   - scripting: inject the pass pill overlay on a site the user opened with an intent pass.
   - optional host access: requested per domain at Choose intent Continue, only so the pass pill can appear on that site. Blocking itself never prompts. Declining still opens the site, just without the pill.

## Developer account

1. Enable 2-Step Verification on the Google account that will own the listing.
2. Open the Chrome Web Store Developer Dashboard, accept the developer agreement, and pay the one-time $5 registration fee.
3. Complete the account page: publisher name and a verified contact email.

## Package the extension

Run from Karl's local checkout:

```bash
cd /Users/karlli/workspace/vigil
git pull
npm install
npm run build:extension
cd dist-extension
zip -r ../vigil-0.1.0.zip .
cd ..
unzip -l vigil-0.1.0.zip | head
```

Rules:

- manifest.json must sit at the root of the zip, not inside a parent folder. Zipping the contents of dist-extension, as above, does that.
- Current version is 0.1.0 in manifest.json. Every upload, including fixes after a rejection, needs a higher version number.
- Load the exact dist-extension build unpacked in Chrome and test block, intent, pass pill prompt Allow and Deny, End, and expiry before uploading. A fix after upload means a new version and a new zip.

## Dashboard submission

1. Add new item, upload the zip.
2. Store listing tab: detailed description, category, language, 128 by 128 store icon, screenshots, optional promo tiles.
3. Privacy practices tab:
   - Single purpose: intentional screen time tracking with site blocking and intent passes.
   - Justification for every permission and for optional host access, from the drafts above.
   - Remote code: answer no. Google Analytics and its remote script were removed Dec 25, 2026.
   - Data usage: declare web history and user content, Notes, handled locally, plus the required certifications, including no sale or transfer for unrelated purposes.
   - Privacy policy URL.
4. Distribution tab: free, regions, visibility. Recommendation: Unlisted first, install from the link and test, then switch to Public. Visibility options are Public, Unlisted, and Private.
5. Test instructions tab: no login needed. Steps for the reviewer: open a new tab, block a site from the Status pill in Top sites, visit that site, see the block page, Continue anyway, type a task, pick a duration, Continue, allow the one-domain host prompt, see the pass pill, End returns to the block page.
6. Submit for Review. Choose auto-publish on approval, or manual publish within 30 days of approval.
7. Review timing: usually a few days. Broad optional host access and a first submission can extend it to weeks.
8. Rejection loop: read the named policy in the rejection email, fix it, bump the version in manifest.json, rebuild, rezip, upload the new package, resubmit.

## Updates after launch

1. Bump version in manifest.json.
2. Rebuild and rezip with the package commands above.
3. In the dashboard item, Package tab, upload the new zip.
4. Update Store listing, Privacy practices, or Distribution metadata if anything changed, especially permissions.
5. Submit for Review again. The published item stays live until the update is approved and published.

## Sources

- Chrome for Developers, Update your Chrome Web Store item: https://developer.chrome.com/docs/webstore/update
- Chrome for Developers Web Store documentation, named only here: register a developer account, prepare your extension, publish in the Chrome Web Store, review process, and privacy practices fields. Check current wording in the dashboard before submitting, since fees, fields, and review rules change.
