# Claude Code execution plan
## Technical defaults (adjust only with written rationale)
TypeScript monorepo; Next.js web app with responsive PWA; PostgreSQL 16; Prisma migrations; server-side authorization; Vitest unit tests; Playwright E2E; Docker Compose for local DB. No external AI APIs, camera/video analysis, child chat, social features or payments in first coding milestone. Keep content as imported JSON and make publication status enforceable.

## Milestones and acceptance criteria
**M0 — repo and architecture:** README, environment template without secrets, lint/typecheck/tests, DB migrations, seed data. `docker compose up` starts DB, web app starts locally, CI passes.
**M1 — guardian and consent:** signup/login, guardian-managed family and players, authorization. Test IDOR and consent revoke.
**M2 — curriculum viewer:** import 12 draft lessons to admin-only review; seed a separate explicitly approved demo lesson for non-public prototype; no DRAFT lessons in public catalog. Audio via browser speech synthesis is optional with visible transcript and fallback.
**M3 — safety and planner:** safety checks, workload log, verified-ruleset registry, deterministic planner, block unknown pitching eligibility. Exhaustive decision table tests.
**M4 — guided session and progress:** lesson steps, parent entry, history, basic chart, no unvalidated mastery claims.
**M5 — admin content workflow:** reviewer roles, evidence link fields, versioning, publication gate, audit logs.
**M6 — security/privacy hardening:** deletion/export flows, retention policy, rate limits, CSRF, secure cookies, backups, penetration testing, COPPA counsel review and external youth coaching review.
**M7 — family pilot:** 10–20 consenting families, usability feedback, parent comprehension, coach review, revise before paid rollout.

## Definition of done
Every story has tests, access controls, empty/error states, accessible UI, and no secrets in repository. No fake citations, no medical diagnosis, no invented official pitch counts, no fabricated video demonstrations.

## Paste into Claude Code
> You are building a parent-managed youth baseball academy web MVP. Read `README_START_HERE.md`, `engineering/schema.sql`, `engineering/API_CONTRACT.md`, `engineering/TRAINING_ENGINE.md`, `product/SCREENS_AND_FLOWS.md`, and `product/IMPLEMENTATION_PLAN_FOR_CLAUDE.md`. Treat all curriculum lessons as unreviewed drafts; do not publish them. Start with M0 only. Create the project files, tests, and setup instructions. Explain assumptions and show test results. Do not implement paid billing, AI biomechanics, or unverified pitching-rest rules. After M0, stop for code review, not product-scope clarification.
