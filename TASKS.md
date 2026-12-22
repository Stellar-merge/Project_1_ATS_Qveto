# ATS Qveto — Master Implementation Task List

Structured, step-by-step task list derived from [PRDmd](./PRDmd) and an audit of the current frontend (`src/`) and backend (`backend/`). Work through each phase sequentially and check off items as you complete them.

---

## Current Baseline & Frontend Audit

**What exists today:**
- [x] Next.js 16.4.6 (App Router, TypeScript, Tailwind CSS, `lucide-react`) initialized
- [x] Dark-themed UI foundation (`#111317` background, `#181a20` / `#1c1f26` surfaces, `#05d686` mint accent)
- [x] `backend/` Node.js + Express + TypeScript + PostgreSQL (`pg`) skeleton with `GET /api/health`

**Frontend gaps identified (to be resolved across the tasks below):**
- `src/components/Navbar.tsx`: All links (`Home`, `About Us`, `Login`, `Sign Up`) point to `href="#"`; no authenticated user state, role-based nav links, or `Logout` action.
- `src/components/ATSChecker.tsx`: Uses a `1200ms` `setTimeout` with hardcoded mock scores (`87/100`), no client-side size/MIME validation feedback, no job description input/selector, and no API integration.
- `src/app/layout.tsx` & `src/app/page.tsx`: No global `AuthProvider`, API client, or navigation to role dashboards / job board.
- Missing routes: `/login`, `/signup`, `/about`, `/jobs`, `/jobs/[id]`, and role dashboards (`/dashboard/admin`, `/dashboard/jobs`, `/dashboard/hr`, `/dashboard/candidate`, `/dashboard/interviews`, `/dashboard/offers`, `/dashboard/analytics`).

---

## Phase 1: Foundation, Database & Auth (Week 1)

### Task 1.1 — Repo & Environment Setup
**Role:** DevOps / Backend Lead
- [x] Choose backend architecture (Dedicated Node.js + Express REST API in `backend/`)
- [x] Choose database (PostgreSQL) — `docker-compose.yml` added for local PostgreSQL
- [x] Create `.env.example` with all required environment variable keys (no real secrets)
- [x] Add `.env` and `uploads/` to `.gitignore`
- [ ] Verify local PostgreSQL connection (`Copy-Item .env.example .env` and run `docker compose up -d` or connect local Postgres)
- [ ] **Done when:** Local DB connects (`/api/health` returns `"database": "connected"`).

### Task 1.2 — Database Schema & Migrations
**Role:** Database Architect
- [x] Define PostgreSQL schema with PKs, FKs, status enums, timestamps, and ownership relationships for all 12 PRD entities:
  - `users`, `roles`, `companies`, `jobs`, `candidate_profiles`, `applications`, `resume_metadata`, `interview_events`, `interview_feedback`, `offer_records`, `notification_events`, `onboarding_tasks`
- [x] Add migration runner script in `backend/` and initial SQL migrations in `database/migrations/`
- [x] Document ER diagram and role permission matrix (`Admin`, `HR`, `Candidate`) in `docs/`
- [x] **Done when:** Migrations run cleanly from scratch and `docs/` contains the ER diagram and permission matrix. *(Verified via `migrate.ts` against in-process PostgreSQL / PGlite; also run `npm run migrate` once your Task 1.1 `.env` DB is connected)*

### Task 1.3 — Synthetic Seed Data
**Role:** Backend Engineer
- [x] Create seed script (`database/seed/`) with synthetic Admin, HR, and Candidate accounts
- [x] Seed sample companies, open/closed jobs, and sample applications (no real resumes or PII)
- [x] **Done when:** Running the seed command populates a reproducible demo dataset. *(Verified via `seed.ts` against in-process PostgreSQL / PGlite; also run `npm run seed` once your Task 1.1 `.env` DB is connected)*

### Task 1.4 — Authentication, RBAC & Auth UI
**Role:** Security & Full-Stack Engineer
- **Backend (`backend/`):**
  - [x] Implement password hashing (`bcryptjs`) and JWT/httpOnly cookie auth with expiration
  - [x] Build `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
  - [x] Build server-side RBAC middleware (`authenticate`, `requireRole(['ADMIN', 'HR', 'CANDIDATE'])`)
- **Frontend (`src/`):**
  - [x] Create `src/lib/api.ts` (typed fetch wrapper targeting `NEXT_PUBLIC_API_URL` with auth token/cookies and error handling)
  - [x] Create `src/context/AuthContext.tsx` and wrap `src/app/layout.tsx`
  - [x] Create `src/components/ProtectedRoute.tsx` for role-gated dashboard routes
  - [x] Build `/login` and `/signup` pages matching the `#111317` / `#05d686` theme with form validation and error states
  - [x] Build `/about` page and wire all `href="#"` links in `src/components/Navbar.tsx`
  - [x] Update `src/components/Navbar.tsx` to show user badge + `Dashboard` link + `Logout` when signed in
- [x] **Done when:** Users can register/log in from the UI, Navbar reflects auth state, and unauthorized API calls return `401`/`403`.

### Task 1.5 — Shared Dashboard Shell & Layout
**Role:** Frontend Engineer
- [x] Build reusable `src/components/DashboardShell.tsx` (sidebar + top header + mobile drawer) in the dark `#111317` / `#181a20` / `#05d686` theme
- [x] Render role-appropriate sidebar navigation items (`Admin`, `HR`, `Candidate`)
- [x] Add reusable UI primitives (`StatusBadge`, `EmptyState`, `LoadingSpinner`, `ErrorBanner`)
- [x] **Done when:** All `/dashboard/*` routes share a consistent, responsive shell. *(Integrated with `AuthContext` & `ProtectedRoute` via `src/components/DashboardLayoutClient.tsx` and `src/app/dashboard/layout.tsx`)*

---

## Phase 2: Jobs, Applications & Pipeline (Week 2)

### Task 2.1 — Job Management (HR & Admin) + Public Job Board
**Role:** Full-Stack Engineer
- **Backend (`backend/`):**
  - [x] Build `GET /api/jobs` (public published jobs with search/filter/pagination), `GET /api/jobs/:id`, `POST /api/jobs`, `PATCH /api/jobs/:id`, `PATCH /api/jobs/:id/status` (`draft`, `published`, `closed`, `archived`)
  - [x] Enforce server-side validation and `HR`/`Admin` permissions on mutations
- **Frontend (`src/`):**
  - [x] Build `/jobs` (search, filters, pagination, empty state) and `/jobs/[id]` (full description + Apply CTA)
  - [x] Build `/dashboard/jobs` for HR/Admin to create, edit, publish, close, and archive jobs
  - [x] Update `src/app/page.tsx` to link cleanly to `/jobs` and role dashboards alongside `ATSChecker`
- [x] **Done when:** HR/Admin can manage job lifecycles and candidates only see published jobs. *(Verified with ESLint and `next build`; live DB end-to-end check requires local Postgres running)*

### Task 2.2 — Private Resume Upload & Candidate Profile
**Role:** Backend & Security Engineer
- **Backend (`backend/`):**
  - [ ] Build `GET/PUT /api/candidate/profile`
  - [ ] Build `POST /api/resumes/upload` saving files to private `uploads/` (outside `public/`) using `multer`
  - [ ] Enforce server-side MIME/extension (`PDF`, `DOCX`, `TXT`) and file size (`MAX_FILE_SIZE_MB`) checks; store metadata in `resume_metadata`
  - [ ] Build `GET /api/resumes/:id/download` accessible only to the owning Candidate and authorized HR/Admin
- **Frontend (`src/`):**
  - [x] Update `src/components/ATSChecker.tsx`:
    - Add client-side file type/size validation before upload
    - Add job description textarea or published-job selector (matching the subtitle)
    - Replace hardcoded `setTimeout` mock results with real backend upload/analysis API calls (and error handling)
  - [x] Add profile & resume management section in `/dashboard/candidate`
- [ ] **Done when:** Uploaded resumes are stored privately, never publicly served, and protected by RBAC. *(Frontend complete and wired to `/api/candidate/profile`, `/api/resumes/upload`, `/api/resumes/:id/download`; awaiting Task 2.2 backend routes for end-to-end verification)*

### Task 2.3 — Application Submission & Candidate Dashboard
**Role:** Full-Stack Engineer
- **Backend (`backend/`):**
  - [ ] Build `POST /api/applications` (validated online form linking job, candidate, and resume) and `GET /api/applications/me`
  - [ ] Prevent duplicate applications for the same job by the same candidate
- **Frontend (`src/`):**
  - [ ] Build Apply modal/page on `/jobs/[id]` (select saved resume or upload new one)
  - [ ] Build `/dashboard/candidate` showing submitted applications, live stage tracker (`Applied → Screening → Interview → Selected → Offered`), and empty states
- [ ] **Done when:** Candidates can apply to published jobs and only see their own applications.

### Task 2.4 — HR Pipeline & Audit Trail
**Role:** Full-Stack Engineer
- **Backend (`backend/`):**
  - [ ] Build `GET /api/hr/applications` (search by candidate/skills, filter by job/stage, pagination)
  - [ ] Build `PATCH /api/hr/applications/:id/stage` enforcing valid transitions (`Applied → Screening → Interview → Selected → Offered`)
  - [ ] Record every transition in an application activity/audit log (actor, timestamp, previous/new stage, notes)
- **Frontend (`src/`):**
  - [ ] Build `/dashboard/hr` pipeline view (table/board toggle, search/filters, pagination, empty/error states)
  - [ ] Add stage-transition controls and an application detail drawer showing resume download + audit trail history
- [ ] **Done when:** Invalid transitions are rejected by the server and full transition history is visible per application.

---

## Phase 3: Interviews, Notifications & Offers (Week 3)

### Task 3.1 — Interview Scheduling & Feedback
**Role:** Full-Stack Engineer
- **Backend (`backend/`):**
  - [ ] Build `POST /api/interviews`, `PATCH /api/interviews/:id` (reschedule/cancel), `GET /api/interviews`, and `POST /api/interviews/:id/feedback`
  - [ ] Enforce participant/role access so candidates only view their own interviews
- **Frontend (`src/`):**
  - [ ] Build `/dashboard/interviews` list/calendar view for HR and Candidate participants
  - [ ] Add schedule/reschedule/cancel modal and interviewer feedback form
- [ ] **Done when:** HR can schedule/reschedule/cancel interviews, record feedback, and candidates see updates.

### Task 3.2 — Email / Notification Service
**Role:** Backend Integrations Engineer
- **Backend (`backend/`):**
  - [ ] Implement notification service (SMTP or clearly labeled `simulated` mode via `EMAIL_MODE`)
  - [ ] Trigger notifications on application receipt, interview scheduling/updates, and offer status changes
  - [ ] Persist delivery status and retry metadata in `notification_events`
- **Frontend (`src/`):**
  - [ ] Display notification delivery log/status in Admin/HR activity views (clearly labeled if simulated)
- [ ] **Done when:** Lifecycle events log notification records with `sent` / `failed` / `simulated` status.

### Task 3.3 — Offer Letters & Onboarding Checklist
**Role:** Full-Stack Engineer
- **Backend (`backend/`):**
  - [ ] Build template-based offer endpoints (`POST /api/offers`, `PATCH /api/offers/:id/status` for `draft → issued → accepted → declined`)
  - [ ] Build onboarding task endpoints (`GET/POST/PATCH /api/onboarding`) scoped to the candidate/HR
- **Frontend (`src/`):**
  - [ ] Build `/dashboard/offers` for HR to draft/issue offer letters and track onboarding checklists
  - [ ] Add candidate offer review & accept/decline view + onboarding checklist in `/dashboard/candidate` (never exposing other candidates' data)
- [ ] **Done when:** HR can issue an offer, the candidate can respond, and onboarding tasks update accordingly.

---

## Phase 4: Analytics, Security, Testing & Submission (Week 4)

### Task 4.1 — Admin Overview & Hiring Analytics
**Role:** Full-Stack / Data Engineer
- **Backend (`backend/`):**
  - [ ] Build Admin endpoints (`GET/PATCH /api/admin/users`, company config, system activity log)
  - [ ] Build `GET /api/analytics/hiring` with `jobId`, `from`, `to`, `status` filters computing:
    - Open jobs & application volume
    - Stage conversion rates (documented cohort/denominator)
    - Time-to-hire (only when required dates exist, with documented definition)
    - Offer acceptance rate
- **Frontend (`src/`):**
  - [ ] Build `/dashboard/admin` (user/role table, company settings, activity log)
  - [ ] Build `/dashboard/analytics` with filter controls, KPI cards, stage conversion bars, and empty-dataset handling
- [ ] **Done when:** Metrics match database state and handle empty/incomplete date datasets cleanly.

### Task 4.2 — Automated Testing & Security Review
**Role:** QA & Security Engineer
- [ ] Write backend unit/integration tests (`tests/`) for auth, RBAC denial (`403`), upload validation, and pipeline transitions
- [ ] Write browser E2E tests (e.g., Playwright) covering Admin, HR, and Candidate core journeys
- [ ] Audit secrets, input validation, error handling, CORS, and private file access controls
- [ ] Save test evidence/report in `docs/` or `tests/`
- [ ] **Done when:** All automated tests pass and test evidence is documented.

### Task 4.3 — Documentation, Demo & Final Report
**Role:** Technical Writer / Project Lead
- [ ] Update `README.md` with architecture, selected stack, roles, setup/seed/test commands, and limitations
- [ ] Prepare screenshots or deployed demo
- [ ] Write final report in `docs/` covering design decisions, security controls, known gaps, and future improvements
- [ ] **Done when:** A fresh clone can be set up, seeded, tested, and run using only `README.md`.
