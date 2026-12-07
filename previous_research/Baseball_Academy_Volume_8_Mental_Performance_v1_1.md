# Baseball Academy — Volume 8: Mental Performance & Healthy Competition
**Working curriculum v1.1 | December 6, 2026 | Status: Prototype, not clinically validated**

## Purpose
Teach young athletes attention, emotional regulation, constructive self-talk, confidence through preparation, teamwork, and healthy responses to mistakes. This is sports education, not mental-health treatment. Do not diagnose players, score psychological disorders, or use mental-health traits for ranking.

## Foundational design rules
1. **Skill before slogan:** Every lesson has a specific behavior a player can practice and a parent can observe.
2. **Age-appropriate:** Younger players use brief games and concrete language; older players can use reflection and planning.
3. **Autonomy and safety:** Never require a child to disclose private emotions to a coach or app. Private journaling is optional; parents control sharing.
4. **No shame-based coaching:** Do not punish errors with conditioning, humiliation, or threats to playing time.
5. **Process goals:** Track controllable actions (ready position, pre-pitch routine, decision) rather than solely batting average or wins.
6. **Safeguarding:** If a child reports distress, bullying, or unsafe behavior, surface age-appropriate advice to tell a trusted adult; the app is not a crisis service.

## Research and practice references (verify and audit before release)
- American Academy of Pediatrics, *Organized Sports for Children, Preadolescents, and Adolescents* (2019), Pediatrics. https://publications.aap.org/pediatrics/article/143/6/e20190997/37135/Organized-Sports-for-Children-Preadolescents-and
- American Academy of Pediatrics, *Sports Specialization and Intensive Training in Young Athletes* (2016), Pediatrics. https://publications.aap.org/pediatrics/article/138/3/e20162148/52612/Sports-Specialization-and-Intensive-Training-in
- CDC, *HEADS UP to Youth Sports* (concussion recognition and response). https://www.cdc.gov/heads-up/
- U.S. Center for SafeSport, training and resources for safe sport environments. https://uscenterforsafesport.org/
- USA Baseball, athlete development resources. https://usabdevelops.com/
These are guidance anchors, **not** proof that the specific routines below improve batting statistics or prevent injuries. Evidence review and expert review remain outstanding.

## Curriculum map
| Code | Strand | Beginner | Intermediate | Advanced | Measured behavior |
|---|---|---|---|---|---|
| MP01 | Attention | Identify one cue | Pre-pitch reset | Select cues under pressure | Performs routine |
| MP02 | Mistake recovery | Name, breathe, next play | Reset after error | Reset after consecutive errors | Returns to ready position |
| MP03 | Confidence | Celebrate effort | Evidence-based self-talk | Preparation-based confidence | Names a controllable strength |
| MP04 | Pressure | Friendly challenge | Simulated game | Uncertain competitive scenarios | Uses routine without prompting |
| MP05 | Teamwork | Encouraging words | Useful teammate feedback | Leadership and conflict resolution | Respectful communication |
| MP06 | Reflection | One good thing | One success/one adjustment | Set and review process goals | Actionable reflection |
| MP07 | Healthy sport | Fun, rest, respect | Balance school/sport | Burnout warning signs | Asks for support when needed |
| MP08 | Coach-parent communication | Ask a question | Request clarification | Advocate respectfully | Constructive conversation |

## Eight prototype lessons
### MP01 — The 5-second reset (ages ~6–10)
**Goal:** After an error, return attention to the next play. **Equipment:** Ball, glove, optional cone. **Session:** 8–10 minutes.
1. Parent explains: “Mistakes happen. Our job is to get ready for the next ball.”
2. In a gentle toss-and-catch game, deliberately introduce a few difficult catches. Never manufacture embarrassment.
3. After a miss: pause, take one comfortable breath, say “next play,” and get into ready position.
4. Repeat 5–8 natural opportunities, stop if frustration increases.
**Observe:** Can player reset without adult prompting in 3 of 5 opportunities? This threshold is a **pilot heuristic**, not a validated norm.
**Voice coach:** “That one got away. Look up, breathe, and get ready. The next ball matters now.”

### MP02 — My one cue (ages ~6–12)
**Goal:** Choose a single simple action cue before each rep. **Session:** 10 minutes.
Ask player to choose one cue: “watch the ball,” “ready feet,” or “smooth throw.” Practice 6 easy reps; check whether cue was remembered, not whether every rep succeeded. Avoid stacking technical instructions.

### MP03 — Confidence from preparation (ages ~9–15)
**Goal:** Link confidence to practice behaviors. **Session:** 12 minutes.
Player lists three things they prepared for, then identifies one skill to practice next. Parent praises specific effort and improvement, not talent labels. No requirement to rate self-worth or body image.

### MP04 — Two-out challenge (ages ~10–16)
**Goal:** Use the same pre-rep routine under mild, playful pressure. **Session:** 12–15 minutes.
Create a simple fielding target game: 2 outs, runner on third, clean field and accurate throw. Explain that strategy depends on actual play and league rules. Score *routine use* and decision explanation separately from success.

### MP05 — Good teammate language (ages ~6–12)
**Goal:** Replace blame with helpful communication. **Session:** 10 minutes.
Role-play after an error: “You got the next one,” “Where do you want the throw?” and “My bad, I'll back you up.” Avoid sarcasm and public shaming.

### MP06 — One win, one adjustment (ages ~9–18)
**Goal:** Practice constructive reflection. **Session:** 5 minutes after practice.
Optional private journal: one behavior done well, one change to try, one action for next session. No emotional surveillance, leaderboards, or forced disclosure.

### MP07 — Pressure with choice (ages ~12–18)
**Goal:** Apply an individually chosen routine to a competitive challenge. **Session:** 15 minutes.
Player chooses a 2-step routine (e.g., look at target, exhale). Run 3 low-stakes rounds, then a game-like round. Ask whether routine felt useful; do not imply that a specific breath pattern cures anxiety.

### MP08 — Speak up for your body (all ages, parent supported)
**Goal:** Communicate pain, fatigue, or discomfort early. **Session:** 8 minutes.
Practice phrases: “My arm hurts; I need to stop,” “I'm dizzy; I need help,” and “Can we take a break?” Adult response: stop activity, listen, seek appropriate medical advice for symptoms. Never tell a child to play through pain.

## Four-week pilot (2 short sessions/week)
- Week 1: MP01 reset + MP02 one cue.
- Week 2: MP03 preparation + MP05 teammate language.
- Week 3: MP04 game pressure + MP06 reflection.
- Week 4: MP07 personal routine (older players) or repeat MP01 (younger) + MP08 speaking up.
At each session collect only: completion, parent-rated clarity (1–5), player enjoyment (optional 1–5), observable routine use, and free-text safety concerns. No diagnostic questionnaires.

## App features and safeguards
**Player screen:** One cue, brief guided audio, optional practice challenge, positive completion summary.
**Parent screen:** Age-appropriate lesson guidance, coaching language examples, private feedback, opt-in progress view.
**Data model:** `mental_lesson_id`, `age_band`, `learning_objective`, `cue`, `duration_minutes`, `scenario_id`, `observable_behavior`, `parent_notes_opt_in`, `safety_flags`, `review_status`.
**Privacy:** Minimize children's data, require appropriate parent consent and control, no public leaderboards for emotional or psychological metrics. Verify COPPA requirements and state privacy laws before launch.
**Accessibility:** Caption audio; allow nonverbal participation; avoid timed-response penalties for children with disabilities.

## Integrating with other academy volumes
- **Hitting:** one-cue pre-pitch routine; reset after strikeout.
- **Pitching:** reset between pitches, but no app advice to continue when arm pain occurs.
- **Defense:** anticipation and communication; post-error recovery.
- **Catching:** communication and leadership without blame.
- **Baserunning:** decision-making under uncertainty.
- **Strength, nutrition, mobility:** noticing fatigue and communicating needs; never frame food or body size as moral worth.

## Evidence and release gates
- Have youth sports psychologist or qualified mental performance professional review scripts.
- Have youth coaches and safeguarding professional review parent language and reporting pathways.
- Test comprehension and enjoyment with diverse age groups; revise cues based on usability.
- Avoid claims of improved performance until tested with appropriate outcomes and design.
- Confirm rights to any third-party video or coaching material.

## Next integration milestone — Academy v1.2
Build unified player intake, age bands, equipment inventory, schedule constraints, workload/health safeguards, lesson recommendation rules, family pricing assumptions, and content-review workflow. Create 1 complete sample week combining skill, athletic, mental, and recovery work; avoid prescribing excessive training volume.
