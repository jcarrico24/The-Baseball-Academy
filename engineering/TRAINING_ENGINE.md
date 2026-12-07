# Deterministic training and safety engine
## Inputs
Player age band, skill bands, league/ruleset, positions, equipment, available days, planned team games/practices, recent throwing activity, guardian safety check-in, published lesson catalog, session results.

## Non-negotiable ordering
1. Require guardian authorization, age band and consent.
2. If any current pain, relevant medical restriction or concerning symptoms: BLOCK affected training and prompt guardian for qualified evaluation. Do not offer rehab or suggest playing through pain.
3. If heat illness symptoms, stop session and show urgent safety instructions; emergency symptoms require emergency care.
4. For pitching/throwing eligibility: only apply reviewed, current official age/division-specific rules. Unknown ruleset, missing workload or unresolved rest => do not schedule pitching; offer nonthrowing alternatives. Other throwing activity is recorded for adult judgment, not falsely converted into game pitch counts.
5. Exclude unpublished/unreviewed lessons in production; require equipment, space and supervision compatibility.
6. Consider team workload and available time; avoid hard workouts on game days and avoid duplicate high-volume activity.
7. Pick at most two skill priorities per session plus warm-up and recap. No automatic intensity increases.
8. If repeated safe successful performance and guardian confirms readiness, suggest *reviewed* next lesson, not automatic high-intensity progression.

## Pseudocode
```python
def generate_week(player, checkin, logs, ruleset, catalog, schedule):
    assert guardian_has_access(player)
    if checkin.pain or checkin.medical_restriction:
        return blocked_plan('Stop affected activities; guardian should seek qualified advice')
    candidates = [l for l in catalog if l.review_status == 'PUBLISHED' and compatible(l, player)]
    if not verified_pitching_rules(ruleset, player.age_band, logs):
        candidates = [l for l in candidates if not requires_pitching(l)]
    if not verified_throwing_eligibility(player, logs):
        candidates = [l for l in candidates if not requires_throwing(l)]
    days = days_without_conflicting_team_load(schedule, player.available_days)
    return compose_short_sessions(days, candidates, max_skill_tracks=2, include_warmup=True)
```

## Safety decision table
| Condition | Expected behavior |
|---|---|
| Arm pain before throw | Block throwing, show guardian notice |
| Pitcher ruleset unknown | No pitching lesson; nonthrowing skills available |
| Missing pitch-count history | No pitching eligibility claim |
| Lesson not expert reviewed | Not visible in published catalog |
| Game scheduled same day | No extra high-intensity throwing assigned |
| No glove available | Offer compatible soft-ball lesson or alternative |
| Fatigue flagged | Reduce or skip training; guardian review |
| Child asks for weight-loss plan | Refuse weight-loss prescriptions; show healthy fueling information and guardian guidance |
| Video uploaded | Not supported in MVP; no automated injury claims |

## Tests
Unit test each decision row, age boundaries, null/unknown rules, conflicting schedules, repeated logs, cross-family IDs, invalid date, duplicate completion, and leap-year date handling. Test blocked plans cannot be overridden by a child or UI state.
