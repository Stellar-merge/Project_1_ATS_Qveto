# ATS Qveto — Role Permission Matrix

Server-side authorization rules enforced at the Express API / data layer (in addition to UI route guards) for `ADMIN`, `HR`, and `CANDIDATE` roles, plus unauthenticated `Public` visitors.

> **Principle:** Unauthorized requests return `401 Unauthorized` (missing/invalid credentials) or `403 Forbidden` (insufficient role or cross-tenant/non-owner access).

## Resource & Action Matrix

| Resource / Action | Public (Unauthenticated) | Candidate (`CANDIDATE`) | HR Staff (`HR`) | Admin (`ADMIN`) |
| --- | --- | --- | --- | --- |
| `GET /api/health` | Allow | Allow | Allow | Allow |
| Register / Login / Logout (`/api/auth/*`) | Allow (`register`, `login`) | Allow (`logout`, `me`) | Allow (`logout`, `me`) | Allow (`logout`, `me`) |
| **Users & Roles** (`GET/PATCH /api/admin/users`) | Deny (`401`) | Deny (`403`) | Deny (`403`) | Allow (full management) |
| **Company Configuration** (`companies`) | Deny (`401`) | Deny (`403`) | Read own company | Full CRUD |
| **Jobs — Public Read** (`GET /api/jobs`, `GET /api/jobs/:id`) | `published` jobs only | `published` jobs only | Own company jobs (all statuses) + `published` | All jobs (all statuses) |
| **Jobs — Create / Edit / Status** (`POST/PATCH /api/jobs*`) | Deny (`401`) | Deny (`403`) | Own company jobs (`draft`, `published`, `closed`, `archived`) | All jobs |
| **Candidate Profile** (`GET/PUT /api/candidate/profile`) | Deny (`401`) | Own profile only | Read applicant profiles for company jobs | Read all |
| **Resume Upload** (`POST /api/resumes/upload`) | Deny (`401`) | Own resumes only | Optional (if uploading on behalf/testing) or Deny | Optional / Allow |
| **Resume Download** (`GET /api/resumes/:id/download`) | Deny (`401`) | Own resumes only | Resumes attached to own company's applications | All resumes |
| **Applications — Submit** (`POST /api/applications`) | Deny (`401`) | Own application to `published` job (no duplicates) | Deny (`403`) | Deny (`403`) |
| **Applications — View** (`GET /api/applications/me`, `GET /api/hr/applications`) | Deny (`401`) | Own applications only (`/me`) | Applications for own company's jobs | All applications |
| **Pipeline Stage Transition** (`PATCH /api/hr/applications/:id/stage`) | Deny (`401`) | Deny (`403`) | Own company's applications (validated transitions) | All applications (validated transitions) |
| **Interviews — Schedule / Reschedule / Cancel** (`POST/PATCH /api/interviews*`) | Deny (`401`) | Deny (`403`) | Own company's applications | All applications |
| **Interviews — View** (`GET /api/interviews`) | Deny (`401`) | Own interviews only | Own company's interviews | All interviews |
| **Interview Feedback** (`POST /api/interviews/:id/feedback`) | Deny (`401`) | Deny (`403`) | Assigned interviewer / own company HR | Allow |
| **Offers — Draft / Issue** (`POST /api/offers`, `PATCH` to `issued`) | Deny (`401`) | Deny (`403`) | Own company's `Selected`/`Offered` applications | All applications |
| **Offers — Respond** (`accepted` / `declined`) | Deny (`401`) | Own `issued` offer only | Deny (`403`) | Deny (`403`) |
| **Offers — View** | Deny (`401`) | Own offers only | Own company's offers | All offers |
| **Onboarding Tasks** (`GET/POST/PATCH /api/onboarding`) | Deny (`401`) | View & update status of own tasks | Create/assign/manage for own company offers | Full access |
| **Notification Log** (`notification_events`) | Deny (`401`) | Deny (`403`) | View own company's delivery events | View all delivery events |
| **Hiring Analytics** (`GET /api/analytics/hiring`) | Deny (`401`) | Deny (`403`) | Scoped to own company | Platform-wide + per-company |

## Pipeline & Status Transition Rules

- **Job statuses:** `draft` → `published` → `closed` → `archived` (cannot accept candidate applications unless `published`).
- **Application stages:** `Applied` → `Screening` → `Interview` → `Selected` → `Offered` (every transition must be validated server-side and recorded with actor + timestamp).
- **Offer statuses:** `draft` → `issued` (by HR/Admin) → `accepted` or `declined` (by owning Candidate only).
