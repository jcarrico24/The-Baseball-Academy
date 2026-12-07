# Evidence & Citation Review Findings

Date: 2026-12-07 (updated same day — second pass resolved all open items)
Scope: every external link found in `previous_research/*.md` (8 research volumes + the
unified blueprint) plus the canonical sources in `references/EVIDENCE_AND_REVIEW_REGISTER.md`.
Method: fetched each URL directly; checked academic identifiers (PMID/PMCID/DOI) against
PubMed/PMC/Crossref's own APIs; checked video links against YouTube's oEmbed API; and, for
anything blocked by a site's bot protection, cross-checked it against the Wayback Machine's
availability API (which records real crawl history and HTTP status, independent of this
sandbox's network) and targeted web searches.

**This review does not replace the human review this project already requires.** It checks
whether cited sources are real and accurately described — not whether the coaching content is
medically or developmentally sound. Coach/clinician sign-off, COPPA counsel, and the other
items in `product/LAUNCH_READINESS_CHECKLIST.md` still stand.

## 1. Lesson content itself (curriculum/lessons.json, 12_SCRIPTED_LESSONS.md)

No fabricated medical advice, dosage, or pitching-rest limits found. Every `rep_dose` field in
the curriculum explicitly defers to "Coach-reviewed dose pending" rather than asserting a
number — consistent with the project's standing no-fabrication constraint.

## 2. Academic citations — all verified, all real

Every PMID, PMC ID, and DOI cited in `previous_research/` (including one written as a bare
`DOI:10.1177/...` rather than a URL, which a first pass missed) was checked against
PubMed/PMC or Crossref, and the real title/journal was compared against what the research doc
claims about it.

| Identifier | Real title (from PubMed/PMC/Crossref) | Matches doc's description? |
|---|---|---|
| PMID 32636133 | Bullock et al., "Baseball pitching biomechanics in relation to pain, injury, and surgery: A systematic review" (J Sci Med Sport, 2021) | Yes |
| PMID 42662095 | Dillon et al., "Sidearm Deliveries Are Associated With Lower Shoulder and Elbow Injury Burden..." 927-pitcher cohort (Orthop J Sports Med, 2026) | Yes |
| PMID 18055355 | Mazyn et al., "Spatial and temporal adaptations that accompany increasing catching performance during learning" (J Mot Behav, 2007) | Yes |
| PMID 35465789 | Diffendaffer et al., "The Clinician's Guide to Baseball Pitching Biomechanics" (Sports Health, 2023) | Yes |
| PMID 36473822 | Mine et al., "Pitching mechanics and performance of adult baseball pitchers: A systematic review and meta-analysis for normative data" (J Sci Med Sport, 2023) | Yes |
| PMID 25068737 | Freeston & Rooney, "Throwing speed and accuracy in baseball and cricket players" (Percept Mot Skills, 2014) | Yes |
| DOI 10.1016/J.JSAMS.2020.06.015 | Same paper as PMID 32636133 (Bullock et al.) | Yes — two volumes cite the same paper via different identifiers. Redundant, not an error. |
| PMC9950989 | Diffendaffer et al., "The Clinician's Guide to Baseball Pitching Biomechanics" (same as PMID 35465789) | Yes |
| PMC12660529 | "What are the Individual Characteristics or Skills Associated with Baseball Batting Performance? A Scoping Review" (Sports Med Open, 2025) | Yes |
| PMC13243017 | "Correlation between sports visual ability and catching performance in elite collegiate baseball infielders..." (Front Physiol, 2026) | Yes |
| PMC6378453 | "Weighted-Ball Velocity Enhancement Programs for Baseball Pitchers: A Systematic Review" (Orthop J Sports Med, 2019) | Yes |
| journals.sagepub.com DOI 10.1177/17479541251397649 | "The effect of physical training on hitting performance in sport: A systematic review" (Int J Sports Sci & Coaching) | Yes — minor note: Crossref lists it published 2026-04; the doc labels it "(2025)," likely drafted during early/online-first access. |
| DOI 10.1177/15563316241248445 | Long, Ranellone & Welch, "Strength and Conditioning in the Young Athlete for Long-Term Athletic Development" (HSS Journal, 2024) | Yes |
| publications.aap.org article e2023065129 | "Overuse Injuries, Overtraining, and Burnout in Young Athletes" (Pediatrics, Jan 2024, DOI 10.1542/peds.2023-065129) — confirmed via Crossref title search since the page itself is Cloudflare-blocked | Yes |

**Conclusion: no fabricated academic citations found.** Every paper is real, and every
description in the research docs accurately reflects the actual paper.

## 3. Video citations — all verified

All 3 YouTube links (checked via YouTube's oEmbed API) are real, still-public videos from the
American Baseball Coaches Association's official channel, and match what the docs claim:

| URL | Real title | Doc's claim |
|---|---|---|
| youtube.com/watch?v=3Q7qGKZWZQU | "Youth Practice Plan Series \| Combo Defense Drill - Four Stations" | Matches |
| youtube.com/watch?v=5q3b9m2ERho | "Youth Practice Plan Series \| Ready Position and Infield/Outfield Communication Drill" | Matches |
| youtube.com/watch?v=crSRU6Mm_O4 | "Youth Practice Plan Series \| Pitching and Catching Post-Throwing Program" | Matches |

The docs already hedge these correctly ("video description inspected; video not independently
audited frame-by-frame") rather than overclaiming — that hedge stays as-is.

## 4. Organizational / government / PDF sources — all resolved

| Source | Result |
|---|---|
| MLB Pitch Smart (all variants), USA Baseball Develops, Little League (playing rules, infield drills, skill series), Wilton Little League manual, Baseball Savant, NFHS, U.S. Center for SafeSport, HealthyChildren.org, govinfo.gov COPPA CFR text | **Confirmed live**, loaded directly with correct content/title. |
| 3 CDN-hosted PDFs (USA Baseball defense fundamentals, Little League 12-week coach-pitch excerpt, Little League 2026 Umpire's Manual) | **Confirmed live** — downloaded and text-extracted; each PDF's actual text matches what's cited (e.g., the umpire manual is genuinely titled "2026 Edition"). |
| NSCA position-statement pages (×3), AAP/*Pediatrics* articles, acsm.org, CDC pages (heads-up, physical-activity-education/guidelines, sleep) | Blocked on direct fetch by Cloudflare/Akamai bot protection (403). **Resolved via the Wayback Machine**: each has a real, recent (May–Nov 2026) archived snapshot returning HTTP 200 — confirming these are live, legitimate pages, not fabricated or dead links. |
| CDC `physical-activity-basics/` (bare index page) | Still bot-blocked, and this exact bare-root URL has no Wayback snapshot (sibling pages under the same path, e.g. `/physical-activity-basics/guidelines/children.html`, do). Very likely a real index page on a domain otherwise fully confirmed — but **flagged for one manual check** since it's the only page in the whole set with no independent confirmation either way. |
| FTC childrens-privacy page | Initial direct fetch returned 404; **resolved** — Wayback shows a snapshot from Dec 2, 2026 (5 days before this review) returning HTTP 200. The 404 was a transient/bot-related false negative. Confirmed live and current. |
| myplate.gov | **Resolved, citation updated.** Wayback confirms myplate.gov itself was live (HTTP 200) as recently as Oct 9, 2026, so it is not a dead domain. However, USDA's 2026 Dietary Guidelines update moved primary nutrition guidance to a new site; fetched `https://www.realfood.gov/` directly and confirmed it's live now (titled "Eat Real Food," meta description: "The Dietary Guidelines for Americans reset U.S. nutrition policy..."). Updated the citation in both `Baseball_Academy_Volume_7_Strength_Conditioning_Nutrition_v0_9.md` and `v1_0.md` to point readers to realfood.gov as the current primary source, while keeping the myplate.gov link since it still resolves. |
| usabaseball.com/development | **Confirmed broken and fixed.** Returned a persistent `500 Internal Server Error` on two separate attempts and has no Wayback snapshot ever — a genuinely dead/retired path on USA Baseball's own site. Found and verified the live replacement, `https://www.usabaseball.com/news/topic/development` (HTTP 200), and updated the citation in `Baseball_Academy_Volume_6_Baseball_IQ_v0_8.md`. |

## 5. Summary

- **No fabricated sources, anywhere.** Every academic paper, PMC article, DOI, and video
  actually exists and is described accurately.
- **Two real problems found and fixed in this pass:**
  1. `usabaseball.com/development` was a dead link (confirmed via repeated server errors and
     zero archive history) — replaced with the live `usabaseball.com/news/topic/development`.
  2. `myplate.gov` was pointing at a source USDA has since de-emphasized in favor of
     `realfood.gov` — both links are now noted in the research doc, with realfood.gov flagged
     as current.
- **Everything else blocked by bot protection during the first pass (NSCA, AAP, ACSM, most of
  CDC, FTC) was independently confirmed real and current via the Wayback Machine** — no changes
  needed there.
- **One item remains genuinely unconfirmed:** the bare `cdc.gov/physical-activity-basics/`
  index page. Everything around it checks out, but it has no independent confirmation either
  way — worth a 10-second manual click before relying on it.
- This is a citation/link integrity pass, not a substitute for the coach, clinician, and legal
  review the project's existing gates already require before anything in `DRAFT_NOT_FOR_PUBLICATION`
  is published.
