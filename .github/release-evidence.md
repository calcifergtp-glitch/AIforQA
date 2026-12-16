# AIforQA release evidence and correction register

**Status: draft internal operating record.** This file records checks against an identified source commit or deployment. It does not certify regulatory compliance, content approval, accessibility conformance, AdSense eligibility, or Google approval. The current A1–A17 implementation estimate is **46% (775/1,700)**, as last established by the work owner; this is not an AdSense approval probability. No full-register rescore was performed for this pass.

**Repository state checked:** `main` at `0875b9861f56bc911b55bdbe820c831dfeaa53bc` (Dec 15, 2026).  
**Scope:** internal release evidence and correction handling only. No public page, analytics, consent, advertising, account, or URL changed.

## Latest verified checkpoint (Dec 15, 2026)

- [PR #143 deployment](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49697241932) verified the generated registry (52 articles, 17 tools, 7 news) and 21 fixed Search cases before deploy. Chromium smoke checked the live homepage, Search and Articles at 320, 375, 412 and 1440 CSS px.
- These checks do not verify assistive-technology speech, physical devices, print output, consent configuration, or ad placement. Do not count this as a comprehensive A17 release.

## Roles to assign for each release

Record a role, not an assumed person. The project owner can assign a named person later.

| Role | Evidence to record |
|---|---|
| Content author | Changed URL(s), intended reader decision, fictional/example status, and claim/source map. |
| Qualified content reviewer | Independent review of consequential technical or regulatory claims, source scope, and interpretation. Leave “unassigned” until a qualified reviewer actually accepts and completes it. |
| Site maintainer | Exact base/head, changed paths, build and link checks, data/index parity, and rollback point. |
| Release operator | Workflow run, artifact/deployment result, and direct production response after deploy. |
| Accessibility tester | Keyboard and required viewport checks for affected journeys; record device/browser, dimensions, steps, and outcome. Do not infer assistive-technology acceptance from markup inspection. |
| Correction triage owner | Issue identifier, severity, evidence reviewed, disposition, and public verification for any material correction. |

## Release evidence entries

### Search registry: first implementation and first comprehensive candidate pass

- **PR #134:** [Build a single public Search index with stable resource IDs](https://github.com/calcifergtp-glitch/AIforQA/pull/134)
- **Merge:** `120c6102d95cac470cde566676962cffbed1c36b` (base `c84ca71760bf36089b73fb70c3e4e2c5c2a3448f`).
- **Candidate evidence reported in the PR:** local Pages build produced 145 files; 52 articles, 16 unique tools, and 7 news entries were included. The checked-in Node benchmark passed 20 fixed top-three queries and exercised filters, deep links, no results, partial data, malformed schema, and unavailable-index behavior. The live browser acceptance was explicitly left for after deployment.
- **Deployment evidence:** [Actions run #247](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49575151652) completed successfully. Its steps included “Build and verify public output,” artifact upload, and Pages deploy. At that time the workflow did **not** run the Search ranking/parity step.
- **Release finding:** PR #135 later records a live HTTP 404 for the generated JSON in the branch-backed Pages path. Therefore this successful build/deploy is not evidence that Search was available or fully accepted in production. Treat this as the first comprehensive *candidate* pass, with a real deployment gap found afterward.

### Search registry: deployment-path correction

- **PR #135:** [Ship the generated Search index on both Pages paths](https://github.com/calcifergtp-glitch/AIforQA/pull/135)
- **Merge:** `fe6311ae6aca718a5ae839fa4c31ef187a5711a1` (base `120c6102d95cac470cde566676962cffbed1c36b`). The correction committed the deterministic public registry so branch-backed Pages would serve the JSON alongside the custom generated artifact.
- **Deployment evidence:** [Actions run #248](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49575564791) completed successfully, including the public build, artifact upload, and Pages deploy. It did not yet include the Search ranking/parity workflow step.
- **User acceptance evidence:** The work owner subsequently reported a direct live-browser run of the 20-query Search benchmark passing after the public index had loaded. This is owner-reported browser evidence from the work handoff, not a result emitted by run #248, and was not repeated in this pass.

### Search registry: regression-gated release

- **PR #136:** [Run Search regressions and reject stale indexes before publishing](https://github.com/calcifergtp-glitch/AIforQA/pull/136)
- **Merge/current main:** `6211b4deb2ab207d51023e8c3b8d2ffa9ad68564` (candidate head `4c68ab4415726bf5d015b5a74b9a2c265c4323e`; base `fe6311ae6aca718a5ae839fa4c31ef187a5711a1`).
- **Candidate evidence reported in the PR:** the exact build, Search test, and generated-index byte comparison passed locally with 145 public files.
- **First regression-gated Pages release:** [Actions run #249](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49575897670) completed successfully. The job’s “Build and verify public output,” “Verify Search rankings and public-index parity,” artifact upload, and Pages deployment steps all completed successfully. The workflow check runs `node scripts/test_search.cjs` and compares the committed `data/search-index.json` byte-for-byte with the generated public index.
- **Test definition:** [scripts/test_search.cjs](https://github.com/calcifergtp-glitch/AIforQA/blob/main/scripts/test_search.cjs) checks 20 fixed first-three destination queries and filters; unique IDs and URLs; no-match status; deep links; partial and malformed data; unavailable-index fallback links; and one fetch of the index only (no query requests). This is source/test-suite evidence; it does not itself establish screen-reader speech or all browser behavior.
- **Release distinction:** PR #134 is the first comprehensive candidate test/build pass and exposed a deploy-path defect. PR #135 is the corrective deployment. PR #136 is the second comprehensive candidate pass and the first Pages release whose workflow gates deployment on Search regression and index-parity checks. Do not count the earlier successful deployment by itself as a Search acceptance pass.

### Read-only pull-request validation foundation

- **PR #137:** [Docs: add release evidence and correction register](https://github.com/calcifergtp-glitch/AIforQA/pull/137), merged as `0875b9861f56bc911b55bdbe820c831dfeaa53bc`.
- **Pull-request check:** [run 49597885191](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49597885191) completed successfully. The `validate` job passed “Build and verify public output” and “Verify Search rankings and public-index parity.”
- **Pages deployment:** [run 49597998450](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49597998450) completed successfully for the merge. This is separate from the pull-request validation.
### A7 homepage candidate check (draft PR #138)

- **Purpose and scope:** test the built public homepage on loopback in Chromium at 320, 375, 412, and 1440 CSS pixels. The test checks HTML/body and header/main/footer widths, visible element bounds, responsive nav visibility, keyboard focus indicators, and the mobile menu's Tab/Enter/Shift+Tab/Escape path. External requests are blocked; there are no visitor inputs, consent interactions, real analytics events, secrets, or write token.
- **First run:** [run 49611956652](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49611956652) found 320px document/header overflow to 342px and a main CTA extending to 323px. After the header correction, [run 49614655352](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49614655352) confirmed layout fit at 320px and reproduced keyboard focus remaining on the menu trigger after Enter.
- **Passing candidate:** [run 49615167354](https://github.com/calcifergtp-glitch/AIforQA/actions/runs/49615167354), for draft PR #138, built 145 public files; Search passed 20/20; the browser reported Google Chrome 158.0.8127.88. It passed reflow at all four widths with HTML/body and header/main/footer scroll widths equal to the viewport. At 320/375/412, Tab reached the menu trigger, Enter opened the menu and focused Articles, Tab and Shift+Tab traversed adjacent links, Escape closed it and returned focus to the trigger; visible focus outlines were asserted. At 1440, the desktop nav was visible, the mobile button hidden, and keyboard focus reached Articles visibly.
- **Candidate corrections:** at widths up to 360px, hide the redundant header “Read Articles” button and allow the standalone scoping CTA to wrap. On keyboard activation, focus the first nav link; retain the existing Escape focus return. These changes were initially tested in draft PR #138.
- **Limit:** this is browser evidence against a locally built PR artifact, not a production deployment or a physical-device check. Native mobile, screen-reader, and assistive-technology behavior remain untested.

## Repeatable release record

For each content or behavior change, append a record with:

| Field | Required value |
|---|---|
| Release identity | Date/time and timezone, PR, merge commit, exact base/head, changed paths. |
| User task and risk | Reader decision affected; materiality; whether any example is fictional. |
| Editorial review | Author role and independent reviewer role/status; open reviewer gaps remain open. |
| Source map | Official source title, issuing body, jurisdiction, version/status, relevant section, exact claim supported, source URL, and checked date. |
| Build and regression | Exact command/workflow step, output count, result, test cases, and artifact/index parity result where applicable. |
| User-path verification | Direct production URL, browser/device, viewport, keyboard steps, expected and observed result. Separate HTTP/source/CI evidence from actual interaction. |
| Privacy and ads | Confirm no unrequested change to analytics consent or ad loader/settings; never use real personal or regulated data in tests. |
| Deployment and recovery | Actions run URL/result, deployed commit, production check, and rollback commit or recovery procedure. |

The repository has two separate workflows. [validate.yml](https://github.com/calcifergtp-glitch/AIforQA/blob/main/.github/workflows/validate.yml) runs on pull requests targeting `main`, grants only `contents: read`, checks out without persisted credentials, and runs the public build plus Search benchmark/index-parity checks. [deploy.yml](https://github.com/calcifergtp-glitch/AIforQA/blob/main/.github/workflows/deploy.yml) runs for pushes to `main` or manual dispatch and publishes Pages. The PR validation does not deploy. The current PR extends the existing read-only validation with a local Chromium viewport smoke test; the draft's build, Search, and Chromium checks passed in run 49615558071 before the targeted selector review. No repository branch-protection setting was changed.

## Regulatory-source review and review-due policy

This is a proposed internal editorial control, not a claim that regulations impose these intervals.

- Record the source’s official title, issuer, jurisdiction, version/date, status (binding rule, final guidance, draft consultation, adopted guideline, or other), specific section, scope, and the exact statement it supports.
- Recheck a source when a material claim is added or changed. Set an internal review-due date within one quarter for evergreen regulatory guidance, or earlier when an official amendment, new final/draft status, corrigendum, consultation close, superseding document, or broken source URL is identified.
- “Review due” is an internal revalidation date; it must not imply the source itself expires. Mark drafts and consultations as such, do not present them as current requirements, and recheck their status after the consultation closes before relying on them.
- If the source changes or its scope no longer supports the claim, qualify or remove the claim, record the correction, rerun the affected build/link checks, and verify the live page. Do not shift a page-wide “sources checked” date from a partial sample.

## Material factual or source correction handling

1. Capture the reported URL, exact passage, source or reproduction, date received, and issue reference. The existing About page offers a GitHub Issues route; do not imply a private contact channel exists.
2. Triage for potential safety, regulatory, privacy, or decision impact. When a consequential claim may mislead readers, promptly flag or temporarily withdraw the affected passage while it is checked; do not wait for a routine editorial batch.
3. Assign a maintainer and, for consequential technical/regulatory claims, a qualified reviewer. Verify against the primary source and its jurisdiction/status/scope. Record why the claim is retained, qualified, corrected, or removed.
4. Make the smallest reversible change, preserve the stable URL, update only supported metadata/sitemap dates, run the exact build and link checks, then verify the public page and relevant reader route.
5. Log the before/after claim, source, reviewer role, commit/PR, workflow run, production verification, and any follow-up. Do not invent a review, reviewer, response deadline, or approval.

## Open A17 actions

- [ ] Assign actual role holders and accept or revise the proposed review-due interval.
- [ ] Review the A7 browser-test and narrow-layout changes in draft PR #138 before any merge; the passing CI run is candidate evidence, not production verification.
- [ ] Use this record for the next release and attach the exact build, reviewer, source, and live-path evidence.
- [ ] After any approved deployment of PR #138, verify production parity. Keep physical mobile-device, native screen-reader, and assistive-technology checks open; the automated Chromium run does not cover them.
- [ ] Keep human review, participant testing, observation periods, account decisions, and any other owner-controlled gates explicitly open until performed by the responsible people.

