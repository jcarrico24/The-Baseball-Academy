# Baseball Academy — engineering README (through M7)

[![CI](https://github.com/jcarrico24/The-Baseball-Academy/actions/workflows/ci.yml/badge.svg)](https://github.com/jcarrico24/The-Baseball-Academy/actions/workflows/ci.yml)

Start with `README_START_HERE.md` for the product handoff and what is still
required before any public launch. This file covers the software project
itself: how it's laid out, how to run it locally, and what each milestone
does and does not include. For the concrete next actions behind that
"still required" list — coach review, counsel, a pentest, backups,
the family pilot, production media, pricing — see
`product/LAUNCH_READINESS_CHECKLIST.md`.

## What's built so far

**M0 — repo and architecture.** Project scaffolding, a database schema with
migrations, a minimal Next.js app that proves the pieces connect,
linting/typechecking, and automated tests.

**M1 — guardian and consent.** Email/password signup and login (session via a
signed HttpOnly cookie, no external auth provider), guardian-managed families
and players, consent capture + revocation, and server-side authorization
scoped to the caller's own family on every route (tested against IDOR).

**M2 — curriculum viewer.** The curriculum lessons are imported as
`DRAFT_NOT_FOR_PUBLICATION` (never shown outside the staff review queue), plus
one separate, explicitly-approved, non-public-prototype demo lesson that is
the only one guardians can actually see and open. A lesson page plays its
coach script through the browser's built-in speech synthesis with an
always-visible transcript (never audio-only), and the catalog/lesson routes
return `404` for any draft id, even to a signed-in guardian.

**M3 — safety and planner engine.** A deterministic weekly training planner
(`lib/planner.ts`) implementing `engineering/TRAINING_ENGINE.md`'s safety
ordering and decision table as a pure function: it blocks on a missing,
pain-flagged, restriction-flagged, or heat-flagged safety check-in before
anything else runs, excludes every unpublished lesson and every age-band or
equipment mismatch, and — because no reviewed age/division pitch-count table
exists anywhere in this codebase — never schedules a pitching lesson,
regardless of ruleset status. Safety check-ins and a throwing-activity log
are recorded (never converted into a game pitch count); a plan can be
generated and fetched; a plan item's result can be recorded once (a second
attempt is rejected, not silently duplicated).

**M4 — guided session and progress.** Clicking a scheduled plan item opens a
guided session page (lesson objective, audio/transcript, steps, safety
reminder, parent instructions) with a result-entry form underneath; a
guardian records free-text observations and "one thing the player learned,"
which flips the item to completed and is then shown back instead of the
form. A new progress page per player renders a dependency-free SVG bar chart
of sessions completed per week, a list of lessons practiced with counts, and
a recent-notes feed — every response and page carries an explicit
participation-only disclaimer, because nothing in this app scores or claims
mastery of anything.

**M5 — admin content workflow.** The publication gate from
`product/SCREENS_AND_FLOWS.md` screen 12 is now a real, enforced state
machine (`lib/publication.ts`), not just a read-only status badge: a
reviewer can move a draft to `EXPERT_REVIEWED` or send reviewed content back
for changes, but only an admin can publish or retire anything, and every
single action — including one that only leaves a comment — writes a
`lesson_reviews` row and an audit event. Publishing bumps the lesson's
`version`. Staff can also cite a new evidence source for a specific claim
directly from the lesson's admin page.

**M6 — security and privacy hardening.** A real double-submit-cookie CSRF
defense (`middleware.ts`) now sits in front of every mutating `/api/v1`
route a signed-in session can reach, independent of the same-origin check
each route already did. Rate limiting on login/register is now two
correctly-scoped buckets instead of one — see below for the bug that
exposed. A guardian can export their family's full data or request account
deletion from a new Privacy page; an admin carries out a pending deletion
request from a new staff page. **This milestone does not, and cannot,
cover**: a real third-party penetration test, COPPA counsel review, backup
infrastructure, or external youth-coaching review — those need people and
authority this prototype doesn't have; see `README_START_HERE.md` and the
section below.

**M7 — family pilot readiness.** `product/IMPLEMENTATION_PLAN_FOR_CLAUDE.md`'s
M7 bullet is "10–20 consenting families, usability feedback, parent
comprehension, coach review, revise before paid rollout" — most of that is
a real pilot with real people, which no amount of code can stand in for.
What this milestone actually built is the mechanism that pilot would run
on: a `/dashboard/feedback` page where any guardian can report a usability
or comprehension problem (including a direct "could you follow the
instructions without extra help?" check), and a `/admin/feedback` staff
triage queue to read it. **This milestone does not, and cannot, cover**:
recruiting or running an actual pilot, observing real parents, or a
qualified coach actually reviewing curriculum content — see below.

**Instructor-led lesson player (post-M7 design addition).** A design handoff
(`references/design/`) proposed a richer lesson-player layout: instructor
pane, chapter navigation, a technique checklist, captions, and a transcript.
`LessonChapterPlayer` builds that, opt-in per lesson via new optional
`chapters`/`instructor` fields on lesson content, with one new draft lesson
(`HIT-STANCE-001`) using it. No real video or photo exists or was faked —
see below for exactly what was built versus what a real deployment still
needs.

Nothing in any milestone so far asserts a medical, coaching, or
pitching-rest claim; see `references/EVIDENCE_AND_REVIEW_REGISTER.md` for the
review workflow those will require before anything is published.

## Stack

- TypeScript npm workspaces monorepo (`apps/*`, `packages/*`)
- `apps/web` — Next.js 16 (App Router), React 19, responsive CSS, a web
  manifest. No service worker yet, so it is responsive and installable-ish
  but not a fully offline-capable PWA — that's a later polish item, not a
  safety or content gap.
- `packages/db` — Prisma 7 schema + migrations + a typed client, over
  PostgreSQL 16. The physical schema is a direct mirror of
  `engineering/schema.sql` (same table/column names, same `CHECK`
  constraints, added via raw SQL in the migration since Prisma's schema
  language can't express `CHECK` directly).
- Vitest for unit tests (both workspaces), Playwright for browser E2E tests.
- Docker Compose for a local Postgres; PostgreSQL 16 also works installed
  natively if Docker isn't available in your environment.
- Auth: Node's built-in `scrypt` for password hashing (no native dependency
  to build), a stateless HMAC-signed session cookie (`lib/auth/session.ts` —
  there's no `sessions` table in `schema.sql`, so session state lives
  entirely in the signed cookie rather than inventing one), and `zod` for
  request validation.

## Setup

```bash
cp .env.example .env
cp .env.example .env.test   # then point its DATABASE_URL at a second, disposable test database

npm install                 # also runs `prisma generate` for packages/db

# Start Postgres (either works):
docker compose up -d
# — or, if you have PostgreSQL installed locally —
createdb baseball_academy

npm run db:migrate          # apply migrations
npm run db:seed             # non-authoritative seed data (see packages/db/seed.ts)

npm run dev                 # http://localhost:3000
```

`GET /api/health` reports whether the running app can reach the database —
useful for confirming `docker compose up` + the app are wired together
correctly. From there, `/signup` creates an account and a family in one
flow (and redirects to `/dashboard`); `/login` is for returning accounts.

## Everyday commands (from the repo root)

| Command | What it does |
|---|---|
| `npm run lint` | ESLint across all workspaces |
| `npm run typecheck` | `tsc --noEmit` across all workspaces |
| `npm test` | Vitest unit + integration tests across all workspaces (the db package's tests, and `apps/web`'s API authorization tests, run against `.env.test`'s database, applying migrations first) |
| `npm run test:e2e` | Seeds the test database, builds `apps/web`, and runs the Playwright browser tests against it (smoke, M1 guardian/consent/IDOR, M2 curriculum-viewer, M3 planner, M4 guided session/progress, M5 admin review, M6 CSRF/privacy, M7 pilot feedback, instructor lesson player) |
| `npm run build` | Production build of all workspaces |
| `npm run db:migrate` | Apply Prisma migrations (`prisma migrate deploy`) |
| `npm run db:migrate:dev` | Create + apply a new migration from a schema change (dev only) |
| `npm run db:seed` | Run `packages/db/seed.ts` (evidence sources, ruleset placeholder, 13 draft + 1 published lesson, 2 staff accounts) |

## Environment variables

See `.env.example` — just `DATABASE_URL` and a placeholder `SESSION_SECRET`
(unused until auth lands in M1). No secrets are committed anywhere in this
repo; `.env` and `.env.test` are gitignored.

## Database

`engineering/schema.sql` is the authoritative shape (per
`README_START_HERE.md`'s source precedence). `packages/db/prisma/schema.prisma`
mirrors it field-for-field for the TypeScript client, and
`packages/db/prisma/migrations/20261206142313_init/migration.sql` is the
actual migration applied to Postgres — it includes everything Prisma
generated from the schema *plus* the `CHECK` constraints from `schema.sql`
that Prisma's schema language has no way to express, added by hand as plain
`ALTER TABLE ... ADD CONSTRAINT` statements at the end of that file.

`packages/db/seed.ts` only seeds: the evidence source URLs already listed in
`references/EVIDENCE_AND_REVIEW_REGISTER.md` (as unreviewed starting points,
exactly as that file describes them), and one `rulesets` row with
organization/division `"UNVERIFIED"` and `verifiedAt: null`. That row exists
to exercise the "unknown ruleset → don't schedule pitching" path that
`engineering/TRAINING_ENGINE.md` requires (built in M3) — it does not assert
any real league's rules, age bands, or pitch counts.

## Auth, consent, and authorization (M1)

**API surface** (`/api/v1/...`, matching `engineering/API_CONTRACT.md`):

| Route | Notes |
|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/logout` | Rate-limited (in-memory, per-process — see gaps below). `/logout` requires an active session. |
| `GET /me` | Current account + the families/players it belongs to. |
| `POST /families` | `{consentVersion}` → creates the family **and** its initial `terms_and_privacy` consent in one transaction. |
| `POST /families/:id/consents` | Grants an additional named consent. |
| `POST /families/:id/consents/:consentId/revoke` | **Not in the original `API_CONTRACT.md` route table** — added because `IMPLEMENTATION_PLAN_FOR_CLAUDE.md`'s M1 acceptance criteria explicitly requires testable consent revocation, and `consents.revoked_at` already exists in `schema.sql` for exactly this. Idempotent. |
| `POST /families/:id/players` | Blocked with `403 FORBIDDEN` unless the family has an active (non-revoked) `terms_and_privacy` consent. |
| `GET /players/:id`, `PATCH /players/:id/preferences` | Scoped to the caller's own family. |

**Authorization model**: every handler resolves the caller's account from the
session cookie, then scopes every database query by that account's family
membership (`lib/guards.ts`) — there is no "fetch by id, then check an
owner field" pattern that could be bypassed. Per `API_CONTRACT.md`'s "never
leak existence of another family's player," an unauthorized request to a
player/family-scoped route returns `404`, not `403` — confirmed by both the
Vitest integration tests (`app/api/v1/__tests__/authorization.test.ts`, which
mock `next/headers`' `cookies()` to drive real route handlers directly) and a
Playwright E2E test that creates two real accounts and tries to open one's
player page as the other.

**Known M1 gaps** (flagged rather than silently built around):

- **No email verification.** `API_CONTRACT.md` lists "verify email" as a
  register guard, but `accounts` has no column for it and no email-sending
  integration exists in this environment. Registration and login work
  without it. Add a verification-token column/flow once an email provider is
  chosen — likely alongside M6.
- **Rate limiting is in-memory and single-process** (`lib/http.ts`) — fine
  for exercising the "rate-limit" guard in dev/tests, but won't hold a limit
  across multiple server instances. A shared store (e.g. Redis) is M6 work.
- **CSRF protection is a same-origin header check** (`isSameOrigin` in
  `lib/http.ts`), not a full double-submit-token scheme. `API_CONTRACT.md`'s
  blanket "CSRF protection" note is addressed at this basic level; the
  audited version is M6.
- **No real terms/privacy document or verifiable parental consent (VPC).**
  `CURRENT_TERMS_VERSION` in `lib/constants.ts` is a placeholder string; the
  consent *recording* mechanism works, but there is nothing to actually
  consent to yet, and COPPA-style VPC (required where applicable per
  `product/SCREENS_AND_FLOWS.md`) needs legal counsel before launch — already
  called out in `README_START_HERE.md`.
- A guardian can currently only create one family per account implicitly
  through the signup flow's combined register+create-family call; the API
  itself allows multiple families per account (untested, unused by the UI).

## Curriculum and lesson review (M2)

`curriculum/lessons.json`'s 12 lessons are seeded verbatim into the
`lessons` table (jsonb `content`) with the `DRAFT_NOT_FOR_PUBLICATION` status
the file already gives them — nothing here promotes or edits their content.
`packages/db/seed.ts` additionally creates:

- **One demo lesson** (`DEMO-ORIENT-001`, "Know the baseball diamond"),
  `PUBLISHED`, so the catalog/viewer has something real to show without
  exposing any unreviewed draft. Its content is deliberately *knowledge-only*
  (naming parts of a baseball field) — there's no technique, dosage, or
  medical claim in it, so there's no coaching or medical evidence to
  fabricate a review for. Its `lesson_reviews` row says explicitly that this
  is a prototype maintainer's engineering decision, not a licensed coaching
  or medical sign-off.
- **Two staff accounts** (`admin@prototype.local`, `reviewer@prototype.local`
  — passwords overridable via `SEED_ADMIN_PASSWORD` / `SEED_REVIEWER_PASSWORD`,
  dev/CI only) with the `admin`/`reviewer` roles `schema.sql` already defines,
  since nothing in the handoff docs specifies an account-provisioning flow for
  them.

**Routes:**

| Route | Guard |
|---|---|
| `GET /api/v1/lessons?track=&band=` | authenticated; `PUBLISHED` only |
| `GET /api/v1/lessons/:id` | authenticated; `404` unless `PUBLISHED` |
| `GET /api/v1/admin/lessons` | `admin`/`reviewer` only; every status |
| `GET /api/v1/admin/lessons/:id` | `admin`/`reviewer` only; full content + evidence + review history |

The admin routes aren't in `engineering/API_CONTRACT.md`'s table (that
document predates the content-review workflow) but are required by M2's
"admin-only review" acceptance criterion. Publication-gate *transitions*
(draft → reviewed → published) are M5 work; M2 is read-only review.

**Pages:** `/lessons` (catalog) and `/lessons/:id` (viewer, with a
Play/Pause button backed by `window.speechSynthesis` and an always-open,
always-visible transcript — so a browser without speech synthesis, or a
screen reader, still has everything) for guardians; `/admin/lessons` and
`/admin/lessons/:id` for staff. The dashboard branches early for staff
accounts (no family to manage) into its own small staff view.

## Safety and planner engine (M3)

`lib/planner.ts`'s `generateWeeklyPlan` is a pure function — same input,
same output, nothing time- or randomness-dependent — that implements
`engineering/TRAINING_ENGINE.md` end to end:

1. **Safety gate, first and absolute.** No check-in on file, or the latest
   one flags pain, a medical restriction, or possible heat illness → the
   whole plan is blocked with a parent-safe reason and next step (`422
   SAFETY_BLOCKED`); nothing past this point runs. Fatigue alone doesn't
   block, it reduces that day's sessions from two skill items to one.
   There is no field anywhere in the request (`{weekStart, gameDates?}` is
   the entire body `lib/validation.ts`'s `generatePlanSchema` accepts) that
   could skip this — it reads only data already on file.
2. **Candidate filtering.** Excludes anything not `PUBLISHED`, anything
   outside the player's age band, and (new in M3) a glove-requiring lesson
   when the family has declared equipment that doesn't include one.
3. **Pitching, specifically.** `requiresPitching`/`pitchingEligibility` are
   real, independently tested functions — but *eligible* never comes back
   `true` right now, for one of three distinct, logged reasons (no verified
   ruleset; a verified ruleset but no throwing history; or — the honest one
   — a verified ruleset *with* history but still no reviewed age/division
   pitch-count table anywhere in this codebase). None of the 12 curriculum
   lessons are pitching lessons anyway; this exists so a future one is
   excluded by default the moment it's added. Plain throwing drills (track
   `THROW`) aren't gated the same way — rule 4's point about them is that
   they're logged for a guardian's own judgment, never summed into a fake
   game pitch count.
4. **Composing the week.** At most two skill lessons a day plus a warm-up
   (`WELL`) and a recap (`MENTAL`) if the catalog has one; no throwing-track
   lesson lands on a date in `gameDates`.

**Routes added:** `POST /players/:id/checkins`, `POST`/`GET
/players/:id/throwing-activities`, `POST /players/:id/plans/generate`, `GET
/players/:id/plans/:weekStart`, `POST /plan-items/:id/results`. The last one
rejects (`409 CONFLICT`) a second completion of the same plan item rather
than recording it twice — `API_CONTRACT.md` calls for a real idempotency key
here, which doesn't exist yet (tracked for M6 with the rest of production
hardening); this is a narrower stand-in using the `plan_items.status` column
`schema.sql` already has.

**`gameDates` isn't in `API_CONTRACT.md`'s `{weekStart}` body** and isn't
backed by any table — there's no team-schedule table in `schema.sql` to add
one for — so it's accepted as an optional, non-persisted array in the same
request, purely so rule 6 ("avoid hard workouts on game days") has something
real to act on.

**Page:** `/dashboard/players/:id/plan` — a safety check-in form, a throwing
log, and plan generation with the result (or the safety-block message)
rendered directly. The preferences form's "available days" field also
changed in M3, from free text to a day picker — the planner maps each
selection onto an actual calendar date, so it has to be one of seven known
values now, not arbitrary text.

**Tests:** `lib/__tests__/planner.test.ts` and `lib/__tests__/dates.test.ts`
exercise every row of the decision table as pure-function unit tests (age
boundaries, null/unknown ruleset, game-day conflicts, leap-year dates,
determinism); `app/api/v1/__tests__/planner-routes.test.ts` covers the
request-scoped concerns a pure function can't (authentication, cross-family
IDOR on every new route, invalid dates rejected at the HTTP layer, duplicate
completion, and that only the *latest* of several check-ins is ever used).

Writing the M3 E2E test surfaced a real bug in M1's rate limiter, now fixed:
`clientKeyFromRequest` falls back to one shared `"unknown"` bucket whenever
`x-forwarded-for` is absent, which is exactly what happens on a direct
connection with no reverse proxy in front of it (this sandbox's own `next
start` for E2E tests, but also any real deployment without one) — every
caller lacking that header was sharing a single signup rate limit instead of
getting one each. `/auth/register`'s threshold is raised (5 → 30 per 15
minutes) as a stopgap; the real fix is the shared, real-IP-aware store
already tracked for M6.

## Guided session and progress (M4)

**Guided session page:** `/dashboard/players/:id/plan/items/:itemId` renders
a single scheduled `plan_item`'s lesson (reusing `lib/lessons.ts`'s
`lessonDetail` and the same `LessonAudioPlayer` the M2 catalog view uses, so
lesson content isn't shaped twice) plus, underneath, either the result form
or — once a result exists — the saved notes. The route double-checks that
the plan item's own plan belongs to *this* URL's player id, not just to the
caller's family: a sibling's plan item would otherwise also 200, since both
players share one family under `getAuthorizedPlayer`'s family-level check.

**Result entry:** posts to M3's existing `POST /plan-items/:id/results` with
`outcome: { countsOrObservations, oneThingLearned }` — both free text,
by design. There is no numeric score, star rating, or pass/fail field
anywhere in this form; `product/SCREENS_AND_FLOWS.md` screen 8 asks for
counts/observations and "one thing learned," not an assessment, and nothing
here invents one.

**Progress page and route:** `GET /players/:id/progress`
(`engineering/API_CONTRACT.md`: "track trends and history | guardian") is
backed by a pure function, `lib/progress.ts`'s `summarizeProgress` — same
session list and same `now` always produce the same summary, tested the
same way as `lib/planner.ts`. It buckets completed sessions into
Monday-aligned weeks for the trend chart, aggregates practice counts per
lesson, and surfaces the 10 most recent notes. `/dashboard/players/:id/progress`
renders it: a plain inline SVG bar chart (no charting library — this is
explicitly a "basic trend chart," not a dashboard), a practiced-lessons
list, and a notes feed. Every summary carries a fixed disclaimer —
*"Reflects practice participation logged by a parent, not a validated
measure of skill mastery"* — satisfying `SCREENS_AND_FLOWS.md` screen 9's
"distinguish practice participation from demonstrated mastery" requirement
by construction: there is no mastery field to confuse it with.

**Plan generation now returns each item's id.** `POST
/players/:id/plans/generate`'s response items gained an `id` field (not
contradicting `API_CONTRACT.md`'s example body, which doesn't preclude
additional fields) so the plan page can link straight from "this week's
plan" into a guided session. Internally this meant switching plan-item
creation from one `createMany` call to one `create` per item inside the same
transaction — `createMany` doesn't return the created rows, and relying on a
follow-up query's default ordering wasn't guaranteed to line back up with
the planner's own item order when several items share a date.

**Tests:** `lib/__tests__/progress.test.ts` covers `summarizeProgress` as a
pure function (week bucketing across weekday/year boundaries, multi-session
aggregation, the 10-item cap, non-string/blank outcome fields tolerated
rather than surfaced, determinism); `app/api/v1/__tests__/progress-routes.test.ts`
covers authentication, cross-family IDOR, and an end-to-end
checkin→generate→complete→progress flow;
`e2e/guided-session.spec.ts` drives the same flow through the browser,
including that a completed item shows its saved result instead of the form
on a second visit.

## Admin content workflow (M5)

`lib/publication.ts`'s `evaluateTransition` is the whole publication gate
as one pure, table-driven decision function (same shape as
`lib/planner.ts`): given a lesson's current `review_status`, the status a
staff member is requesting, the review `outcome`, and the caller's role, it
returns either `{ allowed: true }` or `{ allowed: false, code, reason }` —
`code` is one of the existing `ApiErrorCode`s (`FORBIDDEN` for a role that
can't do this action, `CONFLICT` for a transition that doesn't exist from
this status, `VALIDATION_ERROR` for a mismatched outcome), so the route
below never has to re-decide what each failure means.

**The gate itself:**

- `DRAFT_NOT_FOR_PUBLICATION → EXPERT_REVIEWED` (outcome `approved`) —
  reviewer or admin.
- `EXPERT_REVIEWED → DRAFT_NOT_FOR_PUBLICATION` (outcome `changes_requested`
  or `rejected`) — sends reviewed content back; reviewer or admin.
- `EXPERT_REVIEWED → PUBLISHED` (outcome `approved`) — **admin only.** A
  reviewer evaluates evidence; only an admin decides something actually
  goes live. There is no path to `PUBLISHED` directly from a draft.
- Any non-retired status `→ RETIRED` (outcome `retired`) — **admin only.**
  `RETIRED` is terminal: nothing (not even a comment-only review) can touch
  a lesson after that.
- Leaving the status unchanged is allowed for any staff role as a
  comment-only review (e.g. "needs more evidence, stays a draft") — as long
  as the outcome isn't `approved`, since an approval has to move something
  forward or it isn't approving anything.

`availableActions(currentStatus, actorRole)` brute-forces every
`(requestedStatus, outcome)` pair through `evaluateTransition` itself
(16 combinations) rather than re-deriving the rule, so the admin UI's
`<select>` can never offer an action the route would then reject.

**Route:** `PATCH /api/v1/admin/lessons/:id` — body
`{outcome, reviewerQualification, comments?, requestedStatus}`. Every call
writes one `lesson_reviews` row (whether or not the status actually
changes) and one `audit_events` row; a transition to `PUBLISHED` also sets
`published_at` and bumps `lessons.version` (`lib/publication.ts`'s
`bumpVersion` — increments the trailing numeric segment, e.g. `0.0.1 →
0.0.2`). This is the full extent of "version history" here: there's no
separate versions table anywhere in `schema.sql` to back a real diff view,
so the version number is the record of which reviewed revision is
currently live, read alongside the review history that already carries
timestamps and outcomes.

**Evidence citations:** `POST /api/v1/admin/lessons/:id/evidence` — body
`{sourceUrl, sourceTitle, sourceType, accessStatus, claim, evidenceGrade?}`,
staff-only. Reuses an existing `evidence_sources` row by URL (same as
`packages/db/seed.ts` does) instead of duplicating it, then
upserts the `lesson_evidence` link for that specific claim. `accessStatus`
is free text, not an enum — `schema.sql` declares it as plain text and the
only value ever seeded is `"unreviewed"`; inventing a closed vocabulary
(paywalled/licensed/etc.) here would misrepresent what the field actually
means in this codebase.

**Pages:** `/admin/lessons/:id` gained a review-action form (built from
`availableActions`, so it only ever shows what this account can actually
do right now) and an evidence-link form, both posting to the routes above
and re-rendering the page on success.

**Tests:** `lib/__tests__/publication.test.ts` exercises the gate as a pure
function (every role/status/outcome combination, the terminal `RETIRED`
state, comment-only reviews, `availableActions` never offering something
`evaluateTransition` would reject); `app/api/v1/__tests__/admin-lessons-review.test.ts`
covers the request-scoped concerns (authentication, staff-only access, 404
for an unknown lesson, a reviewer being refused a publish attempt with no
side effect, an admin's publish bumping the version, evidence-source
reuse); `e2e/admin-review.spec.ts` drives a reviewer approving a fresh
fixture lesson and an admin publishing then retiring it through the real
pages, confirming the retired lesson offers no further action at all.

## Security and privacy hardening (M6)

**CSRF — a second, independent layer.** Every mutating route already ran
`isSameOrigin` (lib/http.ts), which checks the `Origin` header — but that
check fails open when a browser omits the header (`if (!origin) return
true`), a real if rare gap. `middleware.ts` adds a double-submit-cookie
check on top: `/auth/register` and `/auth/login` issue a `csrf_token`
cookie (readable by client JS on purpose — that's the point of the
pattern) alongside the session cookie; every other mutating `/api/v1`
request from a signed-in session must echo that value back in an
`x-csrf-token` header, which `lib/api-client.ts`'s `apiFetch` now attaches
automatically by reading `document.cookie`. A cross-site attacker's page
can get the browser to send the session cookie, but — same-origin policy
— can't read `csrf_token` to put it in the header. `lib/auth/csrf.ts`
has no `node:crypto` import on purpose: it's imported by `middleware.ts`,
which runs on Next's Edge runtime by default, and that runtime can't load
`node:crypto` at all — an early version of this that imported
`SESSION_COOKIE_NAME` straight from `lib/auth/session.ts` (which does use
`node:crypto`, for the session HMAC) broke the whole app with "Failed to
load external module node:crypto" the moment middleware ran; the fix was
pulling the two cookie-name constants into a tiny `lib/auth/constants.ts`
both modules can import without dragging `node:crypto` along.
`e2e/security.spec.ts` proves it: a same-session `fetch` missing the
header gets `403`, and the session is still valid afterward (not a
disguised success).

**Rate limiting — a real bug, found and fixed.** `/auth/register` and
`/auth/login` each check two independent in-memory buckets: one keyed by
client IP, one by the target email. Fixing this properly surfaced a sharper
version of the bug the M3 README section already flagged: the IP-side
bucket is shared by *every* caller lacking a real client IP (true of any
direct connection with no reverse proxy — this sandbox's own `next start`
included), so tightening it punishes unrelated legitimate signups for
sharing one bucket. Raising register's single threshold to 30 (M3's
stopgap) actually *caused* a full E2E suite failure once M6 added more
specs that each sign up a fresh guardian: all of them still shared one
"unknown" IP bucket, and 9 signups in one run comfortably cleared any
single modest threshold. The actual fix is two different thresholds for
two different threats — the IP-side bucket stays generous (30/15min, since
many strangers share it under no proxy), the email-side bucket stays tight
(8/15min, since one email really is one target) — applied identically to
both routes. The deeper gap, this limiter not holding counts across
multiple server processes, still needs a shared store behind a real
reverse proxy for a multi-instance deployment; that's infrastructure to
add later, not a threshold.

**Secure cookies.** Already in place since M1 and unchanged: the session
cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` outside development
(`lib/auth/session.ts`). The new `csrf_token` cookie is deliberately *not*
`HttpOnly` (double-submit requires client JS to read it) but is otherwise
`SameSite=Lax` and `Secure` the same way.

**Data export and deletion.** `engineering/API_CONTRACT.md`'s
`POST /families/:id/export` and `POST /families/:id/delete-request` are
both owner-scoped (`lib/guards.ts`'s new `getOwnedFamily`, distinct from a
plain guardian family member) and reachable from a new `/dashboard/privacy`
page (product/SCREENS_AND_FLOWS.md screen 11's "parent center").

- **Export** builds the family's full data (players, preferences,
  check-ins, throwing log, plans, results, consents) and returns it
  directly — there's no job queue or exports table anywhere in
  `schema.sql` to back a real async job, and one family's data is small
  enough here to build synchronously. The response still carries a
  `jobId` for shape-compatibility with the contract's wording, but
  `status` is always `"completed"`. A deployment with real export
  volume needs an actual job queue and a signed download URL —
  infrastructure, not a logic gap.
- **Delete-request** just records the request (`deletion_requests`,
  already in `schema.sql`) and is idempotent while one is pending.
  Carrying it out is a separate, admin-only step
  (`POST /admin/deletion-requests/:id/complete`, with a matching
  `/admin/deletion-requests` staff page) — a request isn't fulfilled
  the moment it's filed. Fulfillment anonymizes every account on the
  family (email replaced with a non-functional placeholder, password
  replaced with an unusable hash) and soft-deletes its players
  (`players.deleted_at`, which every authorization check already treats
  as gone); consents, check-ins, and audit history are kept, anonymized,
  rather than hard-deleted, since erasing them would break the audit
  trail `API_CONTRACT.md` itself calls for. **What "deleted" must mean
  here — timing, whether backups also need purging, third-party
  processors — is a COPPA counsel question this prototype doesn't
  answer.** This is the mechanism a real policy would plug into, not a
  finished one.

**Retention.** There's no automated purge job of any kind — nothing here
ages data out on a schedule. The honest position for this prototype is
that every table's data lives indefinitely until a deletion request is
filed and completed; a real retention policy (how long does an audit
event live, does a declined signup's data get purged, what about backups)
is a product and legal decision for M7 and counsel review, not an
engineering default to invent silently.

**A second real bug, found while re-verifying this milestone:** the
integration test suite runs its files in parallel by default, but several
of them generate a plan against the *global* published-lesson catalog
(by design — it isn't tenant-scoped) while creating and deleting their
own `PUBLISHED` fixture lessons in that same catalog. Two files' fixtures
coexisting mid-run could make one file's `plan.generate` assertion
intermittently miss its own fixture lesson among another file's, and — worse
— could make a file's own cleanup fail with a foreign-key violation if a
concurrently-running file's plan happened to schedule an item against a
lesson this file was about to delete. `vitest.config.ts` now sets
`fileParallelism: false`; `lessons.test.ts` and
`admin-lessons-review.test.ts` also gained the
plan-items-then-reviews-then-lesson deletion order the other suites
already used. Confirmed stable across repeated full runs.

**Explicitly out of scope, and why no amount of further coding closes it:**

- **Real penetration testing** needs an independent tester (or firm)
  actually attacking a running deployment — `npm audit` (0 vulnerabilities,
  checked again after this milestone) and the IDOR/CSRF/rate-limit tests
  already in this repo are necessary, not sufficient.
- **COPPA counsel review** needs a lawyer, not a decision this codebase can
  make for itself — the deletion-fulfillment mechanism above is deliberately
  mechanism, not policy, for exactly this reason.
- **Backups** need real infrastructure (a managed Postgres instance with
  point-in-time recovery, a tested restore process) that doesn't exist for
  this sandbox's database and can't be simulated meaningfully in it.
- **External youth-coaching review** needs a qualified human reviewer
  signing off on content — the publication gate (M5) is exactly the
  mechanism that review would use, once someone with standing to do it
  exists.

## Family pilot readiness (M7)

`product/IMPLEMENTATION_PLAN_FOR_CLAUDE.md`'s M7 bullet is: "10–20
consenting families, usability feedback, parent comprehension, coach
review, revise before paid rollout." Read literally, most of that sentence
describes things a person does, not something a prototype's codebase can
build its way into having already happened. This section says plainly
what was built, what it's for, and what still needs real people — the
same split M6 used for penetration testing and COPPA counsel review.

**What was built: a feedback mechanism.** There was no way for a pilot
family to report a usability or comprehension problem before this
milestone, and no table to hold one — `engineering/schema.sql` gained a
new `pilot_feedback` table (family-scoped, optional player reference,
a fixed `category`, an optional `rating`, and an optional
`understood_instructions` boolean for the parent-comprehension check
M7 specifically asks for).

- `POST /api/v1/families/:id/feedback` — any guardian member of the
  family (not owner-only, unlike export/delete-request: whoever is
  running a session with their kid when something is confusing should be
  able to say so) submits a category, an optional player, an optional
  1–5 ease rating, an optional yes/no "could you follow the instructions
  without extra help?", and a required free-text message. `GET` on the
  same route lets a family see its own submission history.
- `/dashboard/feedback` is the guardian-facing form and history; it's
  linked from the family dashboard next to Privacy.
- `GET /api/v1/admin/feedback` and `/admin/feedback` are the staff-only
  triage queue — every family's feedback, newest first. This is as far
  as code can take M7's "usability feedback, parent comprehension": it
  can collect what a real pilot family reports, but reading it, deciding
  what it means, and acting on it is the actual review step, and that
  needs a person.
- **Coach review** isn't a new mechanism — M5's publication gate
  (reviewer role, `reviewerQualification` field, approve/changes
  requested/rejected outcomes) already is that mechanism. What M7 adds
  isn't new code, it's a real qualified person actually using it against
  this curriculum's content, which hasn't happened and can't be faked
  here.

**What this milestone cannot do, and why no amount of further coding
closes it:**

- **Recruiting and running an actual 10–20 family pilot** needs real
  families who consent to try the app with their own kids over real
  weeks of use. This repo's consent flow (M1) and the feedback mechanism
  above are what a real pilot would run on — they are not a substitute
  for one happening.
- **Observing real usability and real parent comprehension** needs
  people encountering the app for the first time, in their own home, on
  their own device, without a developer nearby to explain a confusing
  screen. No synthetic test (unit, integration, or scripted E2E) can
  stand in for that, and none of this repo's test results should be read
  as if they did.
- **A real coach's review** needs a qualified person's judgment on the
  curriculum's content and safety framing, not just that the publication
  workflow correctly enforces who is allowed to submit one.
- **"Revise before paid rollout"** is explicitly gated behind the three
  points above actually happening — and separately, behind the paid
  billing this prototype was told at M0 not to build, and the pricing
  validation `README_START_HERE.md` lists as still required. M7 doesn't
  remove any of M6's other carve-outs (penetration test, COPPA counsel,
  backups infrastructure); a real pilot and a real paid launch both sit
  behind those too.

No pilot results, parent quotes, usability findings, or coach feedback
appear anywhere in this repository. Reporting any of those without an
actual pilot having happened would be exactly the kind of fabrication the
standing instructions for this project rule out.

## Instructor-led lesson player (design handoff)

A separate design handoff (`references/design/`) supplied an AI-generated
concept mockup of a richer lesson-player screen — instructor video pane,
a "Lesson 1: The Proper Batting Stance and Setup" overlay, a technique
checklist, chapter navigation, captions, and playback controls — and asked
for a responsive, functional implementation of that layout. Its own
instructions were explicit that the mockup is reference art only, not a
real photo, real video, or approved branding, and that no control should
fake working playback. This section covers what was actually built from
it.

**The mockup itself never ships.** `coach_lesson_concept.png` and the
handoff's instructions live in `references/design/`, outside
`apps/web/public/`, specifically so nothing in that directory is servable
by the app. Nothing in the UI links to it or embeds it.

**`LessonChapterPlayer`** (`app/_components/lesson-chapter-player.tsx`) is
the screen built from the layout, reusing the browser's built-in speech
synthesis already established in M2's `LessonAudioPlayer` rather than any
video element — there is no licensed instructor footage for this
prototype to play, and fabricating a working video control around content
that doesn't exist was explicitly ruled out by the handoff itself. It's
additive, not a replacement: `LessonContentSchema` gained optional
`chapters` (each with its own narration, spoken on its own so chapter
navigation and the checklist track real playback position) and
`instructor` fields; the 13 lessons that don't set them keep rendering
through the original `LessonAudioPlayer` play/pause-plus-transcript view
unchanged.

- **Chapter navigation** — one button per chapter, speech-driven: playing
  auto-advances to the next chapter, or a chapter button jumps directly
  to it. `aria-current="step"` marks the active one; all buttons are
  plain, keyboard-reachable `<button>`s.
- **Technique checklist** — only the chapters that set one show a
  checklist entry (matching the mockup's Stance/Balance/Posture/Ready
  Position callouts, with Intro and Practice Drill having none); an item
  is marked reached once its chapter's index is at or behind the current
  one, so the checkmarks track real progress, not a static image.
- **Captions, settings, and fullscreen** — a CC toggle shows/hides the
  current chapter's narration as an on-screen caption while playing;
  Settings exposes real `SpeechSynthesisUtterance` rate and volume
  controls; Fullscreen uses the real Fullscreen API on the media pane,
  with a plain "not supported" fallback message rather than a silent
  failure, the same pattern `LessonAudioPlayer` already used for
  unsupported speech synthesis.
- **No real photo, video, or voice of anyone.** The media pane is a
  plain placeholder panel with an explicit "no recorded instructor video
  yet" notice — never a still frame pretending to be video, and never
  any photo (stock, generated, or otherwise) that could be mistaken for a
  real coach. The `instructor` record is a named, explicitly-flagged
  placeholder (`isPlaceholder: true`), not a hardcoded identity baked
  into the component — swapping in a real instructor's name, title, and
  (with their consent) a real bio is a content change, not a code change.
- **Reviewed before it could ever reach a guardian.** `HIT-STANCE-001`
  ("Proper batting stance and setup") is the one lesson using this
  player, and it carries real technique guidance (stance, balance,
  posture, grip) — unlike the M2 demo lesson's deliberately claim-free
  vocabulary content, this is exactly the kind of content the hard
  constraint on this project says must stay an unreviewed draft until a
  qualified reviewer signs off. It's seeded `DRAFT_NOT_FOR_PUBLICATION`
  like the other 12 curriculum drafts; a guardian cannot reach it, and
  the only way to see the chapter player live today is a reviewer's
  `/admin/lessons/HIT-STANCE-001` preview (added so a reviewer can
  actually see what they'd be approving, not just read the audio
  script). The handedness note on its Ready Position checklist item is
  wording only — there's no second, mirrored diagram, because no
  left-handed reference image exists either.

**Missing production assets (this is the literal answer to the handoff's
own "list missing production assets" instruction):**

- A real, licensed instructor video — there is still no video asset
  pipeline, no `video_asset_id` that resolves to anything, and no consent
  from any real person to appear on camera or have their voice used.
- A real consenting instructor's identity to replace the placeholder
  record, and a real bio/qualifications to show alongside it.
- Professionally recorded or produced narration audio, as an alternative
  to browser speech synthesis, with real word-level caption timing (the
  current captions show one whole chapter's text at a time, not
  synced per word, because no timed transcript exists to sync against).
- A second, mirrored diagram or demonstration for left-handed batters —
  today's handedness support is a text note, not a visual asset.
- A qualified coach's actual sign-off on `HIT-STANCE-001` through the M5
  review workflow (nothing here claims that has happened).

## Known limitations / assumptions made in M0

- **TypeScript version**: pinned to 5.9.3, not the newer 6.x/7.x line,
  because `eslint-config-next@16.5.0` currently requires
  `typescript: ">=4.8.4 <6.1.0"`.
- **ESLint version**: pinned to `^9.39.5` (the latest 9.x), not ESLint 10.
  `eslint-config-next@16.5.0` declares a `>=9.0.0` peer range but its
  bundled tooling (`@eslint/eslintrc`'s `FlatCompat`, used in an earlier
  draft of this config) crashes under ESLint 10 with a circular-JSON error;
  using `eslint-config-next`'s own flat-config export directly (no
  `FlatCompat`) under ESLint 9.39.5 works cleanly. Worth revisiting once
  `eslint-config-next` ships real ESLint 10 support upstream.
- **Prisma 7's new client**: uses the `prisma-client` generator (TS source
  output, driver adapters) rather than the older `prisma-client-js`. This
  requires an explicit adapter (`@prisma/adapter-pg`, see
  `packages/db/src/index.ts`) instead of Prisma reading `DATABASE_URL`
  implicitly.
- **PWA**: responsive layout and a web manifest are in place; a service
  worker (for installability/offline) is deferred — not a safety gap, just
  not built yet.
- **This sandbox's Docker cannot publish container ports to the host**
  (`docker compose up -d` does start a healthy Postgres container here, and
  `docker exec`-ing into it confirms Postgres itself works fine — but the
  `5432:5432` port mapping doesn't bind due to this environment's container
  networking, so local tooling connects to a natively-installed Postgres
  instead during development in *this* sandbox). On a normal workstation or
  CI runner, `docker compose up -d` + the `DATABASE_URL` in `.env.example`
  should work unmodified — this is a property of this specific cloud sandbox,
  not of `docker-compose.yml`.

## CI

`.github/workflows/ci.yml` runs lint, typecheck, migrations, seed, unit
tests, a production build, and the Playwright E2E suite against a real
Postgres service container on every push/PR.
