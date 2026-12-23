# Priority review and practitioner test

## Source check

Reviewed December 22, 2026. The table records a source comparison. The qualified reviewer should enter a name, role, date and disposition for each claim after checking the page and primary source. Leave that field open until the review occurs.

| Page and claim | Scope checked against the primary source | Qualified disposition |
|---|---|---|
| Part 11 scope and enforcement discretion | [21 CFR 11.1](https://www.ecfr.gov/current/title-21/chapter-I/subchapter-A/part-11/section-11.1) defines scope. [FDA scope guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/part-11-electronic-records-electronic-signatures-scope-and-application) explains FDA's narrow interpretation, electronic reliance and specified enforcement discretion. The page now calls out reliance, electronic submissions and exceptions. | Pending |
| Computer system validation controls | [21 CFR 211.68](https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-211/section-211.68) addresses equipment controls, authorized record changes and risk-relevant input/output checking. Confirm that examples remain site-specific. | Pending |
| System approval and batch review | [21 CFR 211.192](https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-211/section-211.192) covers production record review and investigation. Keep workflow configuration approval separate from the quality unit's responsibilities. | Pending |
| Annex 22 workshop | [EMA workshop report](https://www.ema.europa.eu/en/documents/report/report-multistakeholder-workshop-expert-contributions-artificial-intelligence-guidance-development-annex-22_en.pdf) documents input to the drafting process. Recheck the Commission's publication status and roadmap schedule before changing the page's status date. | Pending |

## Practitioner usability test

Recruit five QA practitioners. Start each task on the homepage with a clean session. Use fictional inputs. Ask participants to think aloud without coaching. Alternate mobile and desktop. For each attempt, capture device, first click, destination, elapsed seconds, independent completion and one friction point. Use participant IDs P1–P5 and omit personal data and site records.

| Prompt to read aloud | Completion evidence for the moderator |
|---|---|
| A packaging discrepancy has just been reported. Find a resource that helps you decide what may be affected. | Opens the deviation workflow, the scope guide, or the evidence exercise and identifies the scope decision. |
| Your team is assessing its first AI workflow. Find a tool that helps you define what the tool will do and who reviews its output. | Opens the AI Use-Case Scoping Builder and locates the intended use and review fields. |
| You need the official U.S. source for electronic records and signatures. Find and open it from the site. | Reaches the FDA guidance or eCFR Part 11 from an AIforQA page. |

Pass each task when at least four of five participants reach a valid resource independently within 60 seconds. Log misses and retest affected paths after fixes. Separately test the same paths on a physical mobile device and with a native screen reader, including menu state, focus order and announcements.
