# REST API contract — v0.1
Base `/api/v1`; JSON; secure HttpOnly SameSite cookie sessions; CSRF protection; server-side authorization on every resource. Guardian owns family; no child email or independent social login in MVP.

| Method | Route | Body / response | Guard |
|---|---|---|---|
| POST | `/auth/register` | `{email,password}` -> `{accountId}` | rate-limit, verify email |
| POST | `/auth/login` | `{email,password}` -> session cookie | rate-limit |
| POST | `/auth/logout` | 204 | authenticated |
| GET | `/me` | account and family summaries | authenticated |
| POST | `/families` | `{consentVersion}` -> family | guardian |
| POST | `/families/:id/consents` | `{type,version,granted}` -> receipt | family guardian |
| POST | `/families/:id/players` | `{nickname,ageBand,rulesetId}` -> player | consent and guardian |
| GET | `/players/:id` | player + preferences | same family |
| PATCH | `/players/:id/preferences` | positions, equipment, availability | same family |
| POST | `/players/:id/checkins` | pain/fatigue/heat/restriction booleans | guardian; no diagnoses |
| POST | `/players/:id/throwing-activities` | date/type/count/duration | guardian |
| GET | `/players/:id/throwing-activities?from=&to=` | logs | guardian |
| GET | `/lessons?track=&band=` | published, age-appropriate catalog | consent if personalized |
| GET | `/lessons/:id` | published lesson with script | published only |
| POST | `/players/:id/plans/generate` | `{weekStart}` -> draft plan + exclusions | guardian, safety engine |
| GET | `/players/:id/plans/:weekStart` | plan | guardian |
| POST | `/plan-items/:id/results` | `{outcome,completed}` | same family, completed item |
| GET | `/players/:id/progress` | track trends and history | guardian |
| POST | `/families/:id/export` | async export job ID | owner |
| POST | `/families/:id/delete-request` | request receipt | owner |

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `422 SAFETY_BLOCKED`, `429 RATE_LIMITED`. Never leak existence of another family's player. `SAFETY_BLOCKED` returns parent-safe reason and next step, no medical diagnosis. Use idempotency keys for session result and throwing log writes. Audit consent, profile changes, exports, deletions, overrides, and staff access.

Example `POST /players/{id}/plans/generate` result:
```json
{"weekStart":"2026-12-07","status":"draft","items":[{"date":"2026-12-07","lessonId":"WELL-WARM-001"},{"date":"2026-12-07","lessonId":"INF-ROLL-001"}],"excluded":[{"lessonId":"THROW-TARGET-001","reason":"throwing eligibility not verified"}],"disclaimer":"Prototype plan; parent supervision required."}
```
