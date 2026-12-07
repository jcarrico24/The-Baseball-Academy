# Baseball Academy — Research Volume 1, v0.3
**Founder perspective:** Jamie Carrico | **Date:** December 6, 2026
**Status:** Research-backed design draft; not a medically validated training protocol.

## Mission
Make structured, affordable baseball instruction available to families, while prioritizing skill development, enjoyment, and long-term athlete health. The founder's experience of career-ending shoulder problems after repetitive pitching informs the safety-first design; it is not evidence that one particular mechanical change would have prevented those injuries.

## Research findings and their implications

### 1. Individualize throwing mechanics
A 2026 observational cohort of 927 MLB pitchers found associations between arm-slot category and shoulder/elbow injured-list burden. More overhand arm slots correlated with greater injury burden in that professional sample. This does not establish causality, cannot be directly generalized to children, and does not justify instructing all athletes to lower their arm slot.
**Product rule:** Never diagnose unsafe arm slot from a single video or automatically instruct a child to change it. Assess the full delivery, symptoms, performance, and context; seek qualified coach/clinician review when needed.
Source: https://pubmed.ncbi.nlm.nih.gov/42662095/

### 2. Mechanical injury associations are not guarantees
A systematic review of 11 studies (1,376 pitchers) found associations between elbow valgus torque, early trunk rotation and injury outcomes, but noted limitations including small samples and limited prospective 3D studies.
**Product rule:** Label mechanical findings as observations or hypotheses, not diagnoses or injury predictions.
Source: https://pubmed.ncbi.nlm.nih.gov/32636133/

### 3. Workload is a hard constraint
MLB Pitch Smart publishes game pitch-count ceilings and rest recommendations by age. These are limits, not target workloads, and do not capture all practice and non-game throwing.
**Product rule:** Track games across teams; record practice throws separately; do not equate total throwing volume to game pitch count. Block suggested pitching sessions when required rest is not met; do not interpret a cleared rest interval as medical clearance.
Source: https://www.mlb.com/pitch-smart/pitching-guidelines

### 4. Development must follow readiness
USA Baseball's Long-Term Athlete Development plan emphasizes age-appropriate physical literacy, enjoyment, varied sport participation, and individual skill and maturation differences.
**Product rule:** Separate skill level from chronological age; adapt exercises to maturity, available space/equipment, and experience.
Source: https://www.usabaseball.com/news/topic/article/development/usa-baseball-releases-long-term-athlete-development-plan-255218542

### 5. Injury concerns require escalation
AAOS advises taking young pitchers' shoulder/elbow pain seriously and seeking medical care for persistent or recurring arm pain.
**Product rule:** Pain, loss of motion, or recurring symptoms trigger stop-and-refer messaging, not corrective drills or automated return-to-throwing plans.
Source: https://www.orthoinfo.org/staying-healthy/sports-injury-prevention/baseball-injury-prevention/

## Academy structure: Throwing Development and Arm Longevity

| Module | Beginner | Developing | Advanced | Evaluation |
|---|---|---|---|---|
| A. Throwing fundamentals | Grip, stance, safe partner throw | Target direction and repeatability | Different distances and situational throws | Target-hit rate, comfort, consistency |
| B. Whole-body sequencing | Athletic posture and step | Controlled momentum and trunk timing | Individualized delivery review | Video observations + actual throwing outcomes |
| C. Arm action/slot | Natural comfortable throwing | Consistent release and rhythm | Coach-reviewed adjustments | No pain; consistency; no forced angle target |
| D. Command | Large target, easy effort | Varied locations and simple challenges | Count-based targets | Target performance across variable tasks |
| E. Physical preparation | Coordination and bodyweight patterns | Supervised strength and mobility | Periodized strength/power | Technique, readiness, recovery |
| F. Workload/recovery | Record sessions and discomfort | Cross-team tracking and rest | Seasonal workload planning | Pitch Smart compliance and symptom flags |

## Lesson specification (required fields)
- Lesson ID, academy, module, target skill, age/maturity range, prerequisite, objective.
- Source links, source type, date accessed, evidence confidence, conflicting evidence.
- Safety screening, space/equipment requirements, demonstration rights/licensing.
- Written coach script, parent instructions, drill steps, suggested low-risk practice dose, stop criteria.
- Observable coaching cues; common errors; what *not* to infer from one video.
- Measurable assessment, transfer-to-game test, progression/regression rules.
- Expert reviewer, review date, version, change history.

## Initial sample lesson: Target throwing for beginners
**Goal:** Develop a comfortable, repeatable throw to a large target, not maximize speed.
**Setup:** Safe clear throwing lane, suitable baseball or softer training ball, partner or net, large marked target, adult supervision for children.
**Session outline (illustrative, not a validated dose):** 3–5 minutes of easy movement; 5 comfortable practice throws to establish distance; two short rounds of 5 throws to a generous target with breaks; end with a brief accuracy game. Count all throws in the player's overall activity log. Adapt distance and volume to age, readiness, and existing team workload.
**Observe:** Direction, comfortable effort, target contact, ability to adjust. Do not infer injury risk from arm slot or elbow height.
**Advance when:** Player is comfortable and accurate over repeated sessions and can handle small variations in target location without discomfort.
**Stop:** Pain, altered movement due to discomfort, unusual fatigue, or reported symptoms.

## Initial diagnostic decision tree
1. **Symptoms?** Pain, recurring soreness, numbness, reduced motion, or other concerning symptoms → stop throwing and recommend qualified evaluation.
2. **Workload/rest status?** Pitching rest not satisfied or unusually heavy recent throwing → do not prescribe pitching; offer nonthrowing learning content where appropriate.
3. **Skill issue?** Choose command, direction, timing, or other observable performance issue; do not label a diagnosis.
4. **Assessment:** Record baseline over several attempts and, when appropriate, videos from consistent angles.
5. **Intervention:** Select one low-risk, age-appropriate drill and a game-like transfer task.
6. **Reassessment:** Compare accuracy, comfort, consistency and retention; revert or refer if the intervention does not help.

## First software entities
`Family`, `Guardian`, `Player`, `Consent`, `Team`, `ActivitySession`, `GamePitchLog`, `PracticeThrowLog`, `RestEligibility`, `SymptomReport`, `Assessment`, `Lesson`, `Drill`, `EvidenceSource`, `TrainingPlan`, `ProgressRecord`, `VideoAsset`, `ReviewerApproval`, `AuditEvent`.

**Privacy defaults:** Guardian controls for minors; minimum data collection; private-by-default video; deletion and export paths; role-based permissions; no public child profiles by default. Review applicable COPPA and state privacy rules with counsel before launch.

## Research backlog for next volumes
1. Hitting: bat path, timing, pitch recognition, variable practice, swing measurements, youth progression.
2. Fielding: infield/outfield reads, footwork, throwing, decision-making.
3. Catching: receiving, blocking, throwing, catcher workloads.
4. Baserunning: acceleration, turns, reads, sliding safety.
5. Athletic development: coordination, strength, sprinting, mobility, recovery.
6. Baseball IQ: decision scenarios and retention testing.
7. Mental skills: routines, motivation, confidence, developmentally appropriate support.
8. Product validation: competitor audits, interviews, subscription willingness-to-pay, cost modeling.

## Source register
- MLB Pitch Smart: https://www.mlb.com/pitch-smart/pitching-guidelines
- USA Baseball LTAD: https://www.usabaseball.com/news/topic/article/development/usa-baseball-releases-long-term-athlete-development-plan-255218542
- Clinician's Guide to Pitching Biomechanics: https://pmc.ncbi.nlm.nih.gov/articles/PMC9950989/
- Biomechanics/injury systematic review: https://pubmed.ncbi.nlm.nih.gov/32636133/
- 2026 arm slot cohort: https://pubmed.ncbi.nlm.nih.gov/42662095/
- AAOS baseball injury prevention: https://www.orthoinfo.org/staying-healthy/sports-injury-prevention/baseball-injury-prevention/

**Limitations:** This version reviews selected published sources and develops a preliminary instructional architecture. It is not an exhaustive video audit, a validated algorithm, or a substitute for professional coaching/medical review.
