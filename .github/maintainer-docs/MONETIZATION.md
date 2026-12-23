# AIforQA AdSense preparation

## Decision

The site is in an ad-free preparation state. The owner waived the independent regulatory sign-off and five-practitioner usability study for this round. The source comparison and test protocol remain available in [priority-review-protocol.md](priority-review-protocol.md). Record the waiver as a scope decision. The tests and sign-off have no results.

## Verified

- All 85 live sitemap pages returned HTTP 200, with zero AdSense loaders in the responses. The public build validated 145 files. All 20 Search ranking checks and six sitemap/markup tests passed.
- The homepage retains the publisher verification metadata. The public ads.txt contains the publisher's DIRECT entry, previously shown as Authorized in AdSense. The dashboard previously reported Low value content and listed both privacy messages as published.
- The signed-in GA4 home view showed 222 active users, 278 sessions, 577 views and about 1,300 events over its latest 28-day window. GA4 displayed changes of −33.9%, −20.6%, +63.9% and +22.4%, respectively. Use a full window with consistent measurement settings before attributing the changes to the site work.

## Regional privacy validation

An isolated Chromium session served the live homepage HTML under the existing origin and supplied Google's AdSense loader and runtime only inside that session. Ad delivery requests were blocked. Each of Google's forced preview modes for Europe, California, Florida and other regulated U.S. states was exercised in a clean context. The runtime attempted ad-related requests. No consent dialog or TCF/GPP API was observed. Blocking the ad path limits the result. Production pages received no tag change from this test.

Google documents that forced preview checks require the published message and the AdSense tag. The preview overrides location, so a successful preview would still need a real-region delivery check. See [Google's Privacy & Messaging testing instructions](https://support.google.com/adsense/answer/10924669).

## Reapplication and serving

- Reapplication remains on hold pending the owner's instruction to request review. Use the existing verification route and record Google's decision separately.
- Before an ad pilot, verify the published messages on a controlled tagged page. Check presentation, choices, reopening and storage/request behavior with clean browser profiles. Keep delivery paused while the result is unresolved.
- Start any approved pilot on substantive editorial content. Exclude utility pages, redirects, search, legal pages, exercises, tools and download surfaces. Verify eligibility and placement in the account and on phone and desktop before expanding.
