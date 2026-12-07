# Evidence & Citation Review Findings

Date: 2026-12-07
Scope: every external link found in `previous_research/*.md` (8 research volumes + the
unified blueprint) plus the canonical sources referenced by the curriculum. This was an
automated pass — fetching each URL directly, checking academic identifiers (PMID/PMCID/DOI)
against PubMed/PMC/Crossref, and checking video links against YouTube's oEmbed API — followed
by targeted web searches on anything that didn't resolve cleanly.

**This review does not replace the human review this project already requires.** It checks
whether cited sources are real and accurately described — not whether the coaching content is
medically or developmentally sound. Coach/clinician sign-off, COPPA counsel, and the other
items in `product/LAUNCH_READINESS_CHECKLIST.md` still stand.

## 1. Lesson content itself (curriculum/lessons.json, 12_SCRIPTED_LESSONS.md)

No fabricated medical advice, dosage, or pitching-rest limits found. Every `rep_dose` field in
the curriculum explicitly defers to "Coach-reviewed dose pending" rather than asserting a
number — consistent with the project's standing no-fabrication constraint.

## 2. Academic citations — all verified

Every PMID, PMC ID, and DOI cited in `previous_research/` was checked against PubMed/PMC
(via NCBI's E-utilities API) or Crossref (for DOIs), and the real title/journal was compared
against what the research doc claims about it.

| Identifier | Real title (from PubMed/PMC/Crossref) | Matches doc's description? |
|---|---|---|
| PMID 32636133 | Bullock et al., "Baseball pitching biomechanics in relation to pain, injury, and surgery: A systematic review" (J Sci Med Sport, 2021) | Yes |
| PMID 42662095 | Dillon et al., "Sidearm Deliveries Are Associated With Lower Shoulder and Elbow Injury Burden..." 927-pitcher cohort (Orthop J Sports Med, 2026) | Yes |
| PMID 18055355 | Mazyn et al., "Spatial and temporal adaptations that accompany increasing catching performance during learning" (J Mot Behav, 2007) | Yes |
| PMID 35465789 | Diffendaffer et al., "The Clinician's Guide to Baseball Pitching Biomechanics" (Sports Health, 2023) | Yes |
| PMID 36473822 | Mine et al., "Pitching mechanics and performance of adult baseball pitchers: A systematic review and meta-analysis for normative data" (J Sci Med Sport, 2023) | Yes |
| PMID 25068737 | Freeston & Rooney, "Throwing speed and accuracy in baseball and cricket players" (Percept Mot Skills, 2014) | Yes |
| DOI 10.1016/J.JSAMS.2020.06.015 | Same paper as PMID 32636133 (Bullock et al.) | Yes — note: two research volumes cite the same paper via different identifiers (PMID in Volume 1, DOI in the v0.2 doc). Not an error, just redundant across drafts. |
| PMC9950989 | Diffendaffer et al., "The Clinician's Guide to Baseball Pitching Biomechanics" (same as PMID 35465789) | Yes |
| PMC12660529 | "What are the Individual Characteristics or Skills Associated with Baseball Batting Performance? A Scoping Review" (Sports Med Open, 2025) | Yes |
| PMC13243017 | "Correlation between sports visual ability and catching performance in elite collegiate baseball infielders..." (Front Physiol, 2026) | Yes |
| PMC6378453 | "Weighted-Ball Velocity Enhancement Programs for Baseball Pitchers: A Systematic Review" (Orthop J Sports Med, 2019) | Yes |
| journals.sagepub.com DOI 10.1177/17479541251397649 | "The effect of physical training on hitting performance in sport: A systematic review" (Int J Sports Sci & Coaching) | Yes, with a minor date note: Crossref lists it as published 2026-04; the research doc labels it "(2025)," likely because it was in early/online-first access when drafted. |

**Conclusion: no fabricated academic citations found.** All 7 unique papers are real, and
every description in the research docs accurately reflects the actual paper.

## 3. Video citations — all verified

All 3 YouTube links (checked via YouTube's oEmbed API, which confirms a video exists and
returns its real title/channel) are real, still-public videos from the American Baseball
Coaches Association's official channel, and match what the docs claim:

| URL | Real title | Doc's claim |
|---|---|---|
| youtube.com/watch?v=3Q7qGKZWZQU | "Youth Practice Plan Series \| Combo Defense Drill - Four Stations" | Matches |
| youtube.com/watch?v=5q3b9m2ERho | "Youth Practice Plan Series \| Ready Position and Infield/Outfield Communication Drill" | Matches |
| youtube.com/watch?v=crSRU6Mm_O4 | "Youth Practice Plan Series \| Pitching and Catching Post-Throwing Program" | Matches |

The docs already hedge these correctly ("video description inspected; video not independently
audited frame-by-frame") rather than overclaiming — that hedge should stay as-is.

## 4. Organizational / government / PDF sources

| Source | Result |
|---|---|
| MLB Pitch Smart (all variants), USA Baseball Develops, Little League (playing rules, infield drills, skill series), Wilton Little League manual, Baseball Savant, NFHS, U.S. Center for SafeSport, HealthyChildren.org, govinfo.gov COPPA CFR text | **Confirmed live**, loaded directly with correct content/title. |
| 3 CDN-hosted PDFs (USA Baseball defense fundamentals, Little League 12-week coach-pitch excerpt, Little League 2026 Umpire's Manual) | **Confirmed live** — downloaded and text-extracted; each PDF's actual text matches what's cited (e.g., the umpire manual is genuinely titled "2026 Edition"). |
| NSCA position-statement pages (×3), AAP/*Pediatrics* articles (×3), acsm.org, CDC pages (×4: heads-up, physical-activity-education, physical-activity-basics, sleep) | **Blocked by Cloudflare/Akamai bot protection** on direct fetch from this sandbox (403 "Just a moment" / "Access Denied" interstitials) — not evidence the pages are fake. Cross-checked: the NSCA LTAD statement is a real, well-known paper (Kraemer/Micheli/Myer/Oliver, *J Strength Cond Res* 2016) hosted at that URL pattern; CDC's HEADS UP youth-sports program is real and the `/heads-up/` URL format is current. **Recommend a quick manual click-through** since an automated tool can't get past these sites' bot defenses. |
| FTC childrens-privacy page (`ftc.gov/business-guidance/privacy-security/childrens-privacy`) | Direct fetch returned 404, but the exact URL is indexed and titled correctly in search results right now. Likely a transient block, not a dead link, but **recommend a manual check** before relying on it, since COPPA guidance is the one citation here with real compliance weight. |
| myplate.gov | **Likely stale.** Direct fetch failed (proxy couldn't even reach the host), and a web search turned up reporting that USDA shifted its 2026 dietary guidance away from MyPlate toward a new site (RealFood.gov) as of January 2026. **Recommend updating this citation** — confirm whether myplate.gov still resolves for you and, if not, swap in the current USDA dietary-guidance URL. |
| usabaseball.com/development | Returned a `500 Internal Server Error` (their own Varnish cache, not a bot block). Inconclusive — could be a temporary outage on their end. **Recommend a manual re-check.** |

## 5. Summary

- **No fabricated sources.** Every academic paper and video actually exists and is described
  accurately — the strongest form of check available here.
- **One citation (myplate.gov) looks genuinely out of date** given USDA's 2026 guidance
  changes, and is worth swapping for a current URL.
- **A handful of organizational pages (NSCA, AAP, ACSM, CDC, FTC, USA Baseball) couldn't be
  confirmed from this sandbox** because their sites block automated fetches or returned a
  transient error — these are flagged for a 30-second manual click-through, not because
  anything points to them being fake.
- This is a citation/link integrity pass, not a substitute for the coach, clinician, and legal
  review the project's existing gates already require before anything in `DRAFT_NOT_FOR_PUBLICATION`
  is published.
