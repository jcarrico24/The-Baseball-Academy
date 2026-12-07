# Baseball Academy — Unified Platform Blueprint v1.2
**Date:** 2026-12-06  
**Status:** Product design and prototype specification; not validated medical, nutrition, or coaching guidance.  
**Purpose:** Connect the eight working curriculum volumes into one family-friendly, affordable, age-adaptive baseball learning system. This document is suitable as a planning handoff for Claude Code, not as an instruction to launch without review.

## 1. Product promise
A parent can create a family account, register a player, answer a short safety and skill intake, receive a realistic weekly baseball plan, follow voice-guided lessons, record outcomes, and see what to practice next. The system explains *why* each activity matters. No equipment-intensive or high-cost program is required for the beginner path.

### Non-negotiables
1. **Safety before personalization:** pain, fatigue, health restrictions, throwing/rest rules, weather, and age suitability gate a lesson before a recommendation is shown.
2. **Teach the why:** every lesson has an objective, demonstration script, setup, coaching cues, observable checks, common mistakes, and progression rules.
3. **No universal mechanics:** different styles can be effective; never infer injury risk from video or demand an arm-slot change.
4. **Child-centered:** no body-weight targets, calorie restrictions, supplements, public leaderboards for children, or performance-shaming language.
5. **Accessible pricing:** free core skill library; paid family plan is a hypothesis to test ($24.99/month, annual discount and sponsored access).
6. **Evidence traceability:** coaching claims and safety thresholds must cite a source and record last review date and reviewer status.

## 2. Curriculum taxonomy
Eight authored volumes map to ten product tracks (some volumes combine tracks):

| Track key | Curriculum source | Subdomains |
|---|---|---|
| THROW | Volume 1 | throwing fundamentals, pitching, command, workloads, arm care |
| HIT | Volume 2 | contact, timing, bat path, recognition, power, approach |
| INF | Volume 3 | ground balls, footwork, transfers, throws, positioning |
| OF | Volume 3 | first step, fly balls, ground balls, relays, communication |
| CATCH | Volume 4 | receiving, blocking, transfers, throwing, game management |
| RUN | Volume 4 | starts, turns, reads, sliding, rules-aware baserunning |
| MOVE | Volume 5 | coordination, acceleration, agility, jumping, landing |
| IQ | Volume 6 | situations, outs, runners, force plays, defensive decisions |
| WELL | Volume 7 | strength, conditioning, mobility, stretching, nutrition, hydration, sleep, recovery |
| MENTAL | Volume 8 | focus, confidence, resets, teamwork, self-advocacy |

Progression labels: `foundation`, `developing`, `game_ready`, `advanced`; these are skill bands, not age diagnoses. Age, physical readiness, league rules, access to a coach, and prior experience also matter.

## 3. Parent onboarding (MVP)
Required: guardian consent; player's nickname and age band; league/ruleset; positions; prior experience; weekly practice/game schedule; available training days and minutes; available equipment; access to safe space; any current pain or medical restriction (answer optional and handled with heightened privacy); family preferences. Ask for birth date only if genuinely necessary for eligibility and consent; prefer age band for training.

Do not ask children to upload health records, weight, height, or injury photos. Guardians control data and consent. A child account must not become publicly searchable.

## 4. Weekly plan generation
### Inputs
`age_band`, `skill_band_by_track`, `available_days`, `session_minutes`, `equipment`, `team_commitments`, `positions`, `league_ruleset`, `current_pain_flag`, `fatigue_check`, `throwing_log`, `rest_eligibility`, `completed_lessons`, `parent_priorities`.

### Deterministic priority order
1. If pain, concerning symptoms, or a relevant medical restriction is reported: stop affected activity; display parent-facing guidance to seek qualified evaluation. Do not generate rehabilitation drills.
2. For pitching: apply the appropriate age- and ruleset-specific pitch-count and rest guidance *only when the source has been checked and the ruleset matches*. If unknown, do not guess; request parent verification.
3. Avoid overloading days already containing games, bullpens, catching, or other demanding throwing.
4. Choose 2–3 priority skills, not every track every day.
5. Pair baseball technique with movement preparation and optional post-session flexibility; reserve recovery time.
6. Keep sessions within the family's available time and equipment.
7. After sessions, update mastery from repeated observed outcomes, not a single best attempt.

### Example foundation-level week (illustrative, not individualized)
For a healthy beginner with no team conflicts, adult supervision, a soft ball, glove, and bat/tee alternative:

| Day | 25–35 minute session | Outcome |
|---|---|---|
| Monday | 6 min dynamic warm-up; 10 min soft-ball catching/target throws; 10 min ground balls; 3 min recap | catches/accurate throws out of 10 |
| Tuesday | Rest or unstructured active play | enjoyment and recovery |
| Wednesday | 6 min dynamic warm-up; 12 min tee/contact drill; 8 min running through first; 4 min decision game | contact rate; correct base-running choices |
| Thursday | Team activity or rest; adjust plan around actual workload | no duplicate hard session |
| Friday | 6 min warm-up; 8 min agility games; 8 min baseball IQ; 5 min gentle optional mobility | movement quality and scenario accuracy |
| Weekend | Game/family play or rest; guardian logs participation | workload and enjoyment |

**No fixed throwing volume or intensity is prescribed by this example.** Pitching plans require ruleset-specific guidance and parent/coach oversight. No pain is acceptable as a progression criterion.

## 5. Guided lesson contract
Every published lesson must have:
- Stable ID, version, title, track, skill band, intended age band, prerequisite, estimated minutes, equipment, environment.
- Teaching objective, parent explanation, coach audio script, visual demonstration asset with rights/attribution, 2–4 simple cues.
- Warm-up prerequisite, instructions, repetitions/time *as reviewed*, rest, success check, common errors, easier/harder adaptations.
- Safety exclusions, stop conditions, coaching-review status, evidence references, content owner, update history.
- Measurement type: accuracy, consistency, decision quality, controlled movement, self-report, or completion (avoid false precision).

### Sample lesson — IQ-FORCE-001
**Title:** Where is the force out?  
**Audience:** Foundation-level player with parent.  
**Equipment:** Three paper bases, soft ball, parent.  
**Objective:** Identify when a runner is forced to advance and name a possible force-out base.  
**Script:** “A runner is on first, and the batter hits a ground ball. Where could we get a force out? Why?”  
**Practice:** Parent sets 6 varied situations: empty bases; runner first; runner second only; first and second; bases loaded; runner third only. Player points to a base and explains whether a runner is forced.  
**Measurement:** Correct rule explanation on 5 of 6 scenarios over two separate sessions (prototype threshold; validate with educators/coaches).  
**Safety:** No hard throwing required.  
**Rules:** League-specific variations must be identified where relevant.  
**Evidence status:** Rules explanation requires verification against official league rulebook before publishing.

## 6. Data model (MVP)
Tables below describe the minimum relationships. IDs should be UUIDs; audit timestamps and row-level access control are mandatory.

| Entity | Essential fields |
|---|---|
| `families` | id, guardian_user_id, plan, consent_version, locale, created_at |
| `players` | id, family_id, nickname, age_band, ruleset_id, privacy_flags, created_at |
| `player_skills` | player_id, track, skill_band, evidence_count, last_reviewed_at |
| `rulesets` | id, organization, division, season, official_url, reviewed_at |
| `lessons` | id, version, track, band, duration_min, equipment_json, safety_json, content_status |
| `lesson_steps` | id, lesson_id, sequence, type, script, duration, media_asset_id |
| `evidence_sources` | id, title, author_org, year, url, evidence_type, limitations, verified_at |
| `lesson_evidence` | lesson_id, source_id, claim, evidence_grade, reviewer_id |
| `sessions` | id, player_id, lesson_id, scheduled_at, completed_at, status, notes |
| `observations` | id, session_id, metric_key, numerator, denominator, context, observer_role |
| `throwing_events` | id, player_id, occurred_at, activity_type, game_pitch_count_nullable, duration_nullable, intensity_subjective_nullable, team_id_nullable, reporter_id |
| `readiness_checks` | id, player_id, date, fatigue_response, pain_flag, guardian_confirmed |
| `consents` | id, guardian_id, child_id, scope, version, granted_at, revoked_at |
| `media_assets` | id, owner_id, storage_key, consent_scope, retention_deadline, moderation_status |
| `plan_items` | id, player_id, lesson_id, date, priority, assigned_reason, rule_version |
| `audit_events` | id, actor_id, action, object_type, object_id, timestamp |

**Privacy:** Store health flags separately with stricter permissions; collect minimal information; encrypt data; support export and deletion; establish retention policies. This is a design checklist, not a legal compliance certification.

## 7. Recommendation engine pseudocode
```python
def recommend_week(player, calendar, lesson_catalog, ruleset):
    if player.reports_pain_or_medical_restriction:
        return safety_pause_for_affected_activities()
    if ruleset is None or not ruleset.is_currently_verified:
        pitching_eligible = False  # no guessed pitch-count thresholds
    else:
        pitching_eligible = evaluate_pitching_eligibility(
            player.throwing_events, calendar, ruleset
        )
    slots = calendar.safe_available_slots()
    candidates = filter_by_age_band_skill_equipment_and_review_status(
        lesson_catalog, player
    )
    candidates = remove_conflicts_and_excess_load(candidates, slots, player)
    if not pitching_eligible:
        candidates = exclude_pitching(candidates)
    return balance_skill_practice_movement_recovery(candidates, slots)
```
`evaluate_pitching_eligibility` must be implemented against independently verified rules, and it must not infer that recorded pitch counts capture all throwing load. An incomplete log should prompt caution, not a green safety badge.

## 8. Voice coach experience
- Read 1 instruction at a time; pause for parent to set up; use a neutral, encouraging tone.
- “Show me” replay; “easier” adaptation; “why?” explanation; “done” progression; “stop” ends session immediately.
- MVP voice is narration plus simple user controls, **not** an autonomous AI coach interpreting biomechanics.
- Do not make diagnostic claims from video, predict injuries, or provide personalized medical or dietary treatment.

## 9. Parent dashboard
Display: today's recommended session; why it was chosen; last session's observation; upcoming games; logged throwing; rest uncertainty; skill progression; and a weekly enjoyment check. No rankings of children. Offer simple family routines and affordable substitutions for equipment.

## 10. Video and AI roadmap
**Phase 1:** Licensed/created demonstration videos; parent enters observations manually.  
**Phase 2:** Optional parent-controlled upload and coach-reviewed annotation, with explicit consent and retention controls.  
**Phase 3:** Limited AI-assisted analysis only after labeled evaluation against qualified human raters, bias/lighting/camera-angle testing, false-positive review, and clear confidence bounds. AI must not diagnose injuries or automatically change throwing mechanics.

## 11. MVP implementation sequence
**Sprint 0 — Governance:** source registry, consent language, safety reviewer workflow, media rights register, verified league-rule catalog.  
**Sprint 1 — Family onboarding:** auth, guardian-managed players, equipment and schedule intake, privacy controls.  
**Sprint 2 — Content:** lesson CMS, voice scripts, step player, sample approved lessons across 3 tracks.  
**Sprint 3 — Planner:** deterministic scheduling, conflict detection, rest-eligibility gate, manual logging.  
**Sprint 4 — Progress:** observations, parent dashboard, accessible progress explanations.  
**Sprint 5 — Pilot:** 20–30 families, usability testing, safety feedback, adherence, affordability research; iterate before launch.

### Definition of done for each sprint
- Tests for age/skill gates and cross-family access isolation.
- Accessibility: captions, keyboard support, text alternatives, readable mobile layouts.
- Guardian can view, export, and request deletion of child's data.
- Every displayed coaching claim maps to a reviewed source or is clearly marked as an unvalidated coaching hypothesis.
- No lesson can be published without reviewer approval and safety metadata.

## 12. Pilot evaluation
Measure: onboarding completion; first lesson completion; weekly return; parent comprehension of instructions; child enjoyment; affordability; safety incidents; quality of observation data; and improvement on repeatable task assessments. Record dropouts and negative feedback. Do **not** claim injury reduction or skill improvement from a small uncontrolled pilot.

## 13. Regulatory and expert-review gates
Before collecting children's personal information or videos, obtain qualified review of applicable children's privacy laws (including COPPA in the US), consent, age assurance, data minimization, security, and retention. For nutrition and physical training content, seek review from appropriately credentialed pediatric sports nutrition and youth strength/conditioning professionals. For pitching guidance, verify current official league rules and obtain qualified coaching/sports medicine review.

## 14. Open decisions
- Exact free/paid feature boundary; family plan household size; scholarships and annual pricing.
- Which league rulesets and age divisions to support at launch.
- Whether initial demo videos will be produced in-house or licensed.
- Pilot recruitment and reviewer panel; budget for coaching and legal review.
- Offline lesson support and low-bandwidth video delivery.

## 15. Source starting points (verify current details before publication)
- MLB Pitch Smart: https://www.mlb.com/pitch-smart/pitching-guidelines
- USA Baseball development: https://usabdevelops.com/
- NSCA long-term athletic development: https://www.nsca.com/about-us/position-statements/youth-training-and-long-term-athletic-development/long-term-athletic-development-position-statement/
- FTC COPPA guidance: https://www.ftc.gov/business-guidance/privacy-security/childrens-privacy
- Little League rules/resources: https://www.littleleague.org/playing-rules/

## 16. Next concrete research deliverables
1. Ruleset matrix for launch leagues and divisions with source links and verified revision dates.
2. Fully scripted 12-lesson beginner pack with coach audio, parent cue cards, observation sheets and safety review.
3. Source-to-claim evidence ledger for throwing, mobility, youth strength, and nutrition.
4. UX wireframes and runnable implementation starter after the above gates.

**Provenance note:** This blueprint integrates the eight existing *draft* curriculum volumes. It is a design artifact; neither source verification nor clinical/expert validation is complete.
