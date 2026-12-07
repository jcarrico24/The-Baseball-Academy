# Launch readiness checklist

This operationalizes `README_START_HERE.md`'s "What is still required before
public launch" list and the carve-outs flagged in `README.md`'s M6/M7
sections. Every item below needs a real person, a real contract, or a real
group of families — none of it can be built or faked by continuing to write
code. For each item: what the software already has ready for it, and the
concrete next action for a human to take.

## 1. Coach / content review

**Ready:** The M5 publication workflow (`/admin/lessons`) is a real, tested
state machine — a reviewer account can approve, request changes, reject, or
retire any lesson, with a `reviewerQualification` field recording who
reviewed it and on what basis. 13 lessons are waiting in
`DRAFT_NOT_FOR_PUBLICATION`, including `HIT-STANCE-001` (the batting-stance
lesson with the new chapter/checklist player — see its preview at
`/admin/lessons/HIT-STANCE-001`).

**Needs a human:** A qualified youth baseball coach (ideally with a
credential a parent would recognize — USA Baseball, a college/high school
coaching certification, etc.) to actually read each lesson's steps,
coaching cues, rep dose, and stop conditions, and either approve it, send
it back with comments, or reject it.

**Next action:** Find and contract that coach (or a small panel of them).
Give them a `reviewer` account (seed script already provisions
`reviewer@prototype.local` for testing; a real deployment needs real
individual accounts, not shared prototype logins). Point them at
`/admin/lessons` and this repo's `curriculum/12_SCRIPTED_LESSONS.md` for
the full scripts behind each draft.

## 2. COPPA / privacy counsel review

**Ready:** Guardian-only accounts, consent capture + revocation, data
export, and a two-step deletion request/fulfillment flow (request is
instant and owner-initiated; fulfillment is a separate admin-only step
that anonymizes accounts and soft-deletes players) are all built and
tested — see `README.md`'s M6 and M7 sections for exactly how.

**Needs a human:** A lawyer to answer the questions this prototype
deliberately did not answer for itself:
- Does the anonymize-and-soft-delete approach (chosen specifically to
  preserve the audit trail) actually satisfy COPPA's deletion
  requirements, or does "deleted" need to mean something stricter?
- What verifiable parental consent mechanism does the actual
  signup/consent flow need beyond "I agree" (COPPA has specific accepted
  methods)?
- Retention limits: how long can an audit event, a safety check-in, or a
  declined signup's data legally live with no purge job (there is none
  today — see README.md's M6 "Retention" note)?
- What do backups need to support (point-in-time deletion, encryption at
  rest) once they exist (see item 4)?

**Next action:** Retain a lawyer with COPPA/children's-privacy experience;
hand them `product/BUSINESS_AND_PRIVACY.md`, this repo's `engineering/schema.sql`,
and README.md's M6 section as the starting brief.

## 3. Independent penetration test

**Ready:** `npm audit` is clean (0 vulnerabilities, checked repeatedly
across this build). Server-side authorization is scoped to the caller's
own family on every route and is tested against IDOR
(`app/api/v1/__tests__/authorization.test.ts`, plus IDOR assertions
throughout the other route test files). CSRF is a real double-submit-cookie
defense (`middleware.ts`, `e2e/security.spec.ts` proves a same-session
forged request without the header is rejected). Rate limiting on
login/register uses two independently-scoped buckets (per-IP, per-email).

**Needs a human:** An actual tester (or firm) attacking a real running
deployment — automated checks and the tests above are necessary, not
sufficient, and can't find what they weren't written to look for.

**Next action:** Scope and contract a pentest once there's a real staging
deployment to point it at (not this sandbox). Share `README.md`'s M6
section as the starting map of what's already been self-tested, so the
tester's time goes to what hasn't been.

## 4. Backups infrastructure

**Ready:** Nothing — there is no backup of any kind for this sandbox's
database, and none is simulable in it.

**Needs a human:** Real infrastructure: a managed Postgres instance (RDS,
Cloud SQL, etc.) with point-in-time recovery, an actual restore drill run
at least once before launch, and a documented recovery time/point
objective.

**Next action:** Pick a hosting provider and managed database offering as
part of the real deployment decision (this is tied to item 7, pricing/unit
economics, since managed Postgres has a real recurring cost).

## 5. Family pilot (10–20 consenting families)

**Ready:** The consent flow families would sign up through (M1), and a
feedback mechanism built specifically for this
(`/dashboard/feedback` for guardians, `/admin/feedback` for staff triage
— see README.md's M7 section) including a direct parent-comprehension
check ("could you follow the instructions without extra help?").

**Needs a human:** Actually finding and recruiting 10–20 real families,
getting them using the app with their own kids over real weeks, and a
person reading what they report in `/admin/feedback` and deciding what to
change.

**Next action:** Recruit the families (existing local leagues, a coach's
network, or a parent community are the obvious channels — this document
doesn't invent a channel that doesn't exist). Decide who owns reading the
feedback queue and making revision calls before anything moves toward
item 7's paid rollout.

## 6. Production assets for the instructor lesson player

**Ready:** `LessonChapterPlayer` (see README.md's "Instructor-led lesson
player" section) — chapter navigation, captions, checklist, settings, and
fullscreen all work today against narration-only content; it's built to
take real assets as a content change, not a code change.

**Needs a human:**
- A real, licensed instructor on camera (or a decision not to use video
  at all) — with their explicit consent to appear and be recorded.
- Real produced narration audio and a timed transcript, if word-synced
  captions matter (today's captions show one chapter's full text at a
  time, not word-by-word, because no timing data exists).
- A second, mirrored demonstration for left-handed batters — today's
  handedness support is a text note on the checklist, not a visual.

**Next action:** Decide whether video is worth producing for MVP at all,
or whether the audio/transcript/checklist experience already built is
sufficient for launch; if video, budget for production and a model/talent
release separate from any coaching-content review in item 1.

## 7. Pricing validation

Not touched by any milestone so far — `product/BUSINESS_AND_PRIVACY.md`
calls the $24.99/month figure a hypothesis, and M0's own instructions were
explicit not to build billing before this is validated. **Needs a human:**
pricing interviews, unit economics (including item 4's hosting cost and
item 1/5's ongoing coach/review labor), a payment processor choice, and
cancellation/refund terms, before any billing code gets written.

---

None of the above should be treated as done because this document exists.
It exists so the actual next steps are concrete instead of a vague "needs
review" — every "Next action" above is something a person does, not
something this repository can check off on its own.
