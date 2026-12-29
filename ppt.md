# ATS Qveto — Presentation Deck Outline (`ppt.md`)

> **Prompt Note for AI Slide Generators:** Use a sleek dark-mode tech theme (`#111317` background, `#181a20` cards, `#05d686` mint-green accents, crisp white typography). Keep each slide concise with 3–5 bullet points and clear visual placeholders.

---

## Slide 1: Title Slide
**Title:** Smart Recruitment & Applicant Tracking System (ATS Qveto)  
**Subtitle:** End-to-End Hiring Lifecycle Platform with Role-Based Workflows & Real-Time Pipeline Tracking  
**Metadata:**  
- Industry: HR Tech / SaaS  
- Stack: Next.js 16 · Express · PostgreSQL 16 · Supabase Google OAuth · Docker  
- Visual Suggestion: Clean hero card showing the dark-mode ATS UI (`#111317` + `#05d686` accent).

---

## Slide 2: Problem Statement
**Title:** Why Recruitment Teams Need a Centralized ATS  
**Bullets:**
- Hiring teams juggle job posts, resumes, interviews, and offers across disconnected spreadsheets and emails.
- Disconnected workflows cause duplicate applications, missed follow-ups, and inconsistent candidate communication.
- Lack of structured stage history limits visibility into hiring bottlenecks and time-to-hire.
- **Goal:** Centralize the entire recruitment lifecycle—from job publication to offer acceptance and onboarding—with server-enforced security.

---

## Slide 3: System Architecture & Tech Stack
**Title:** Full-Stack Architecture  
**Bullets:**
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons.
- **Backend REST API:** Node.js, Express, TypeScript, Zod validation, Multer private file handling.
- **Database:** PostgreSQL 16 with relational constraints, enums, and immutable stage audit history.
- **Authentication:** Supabase Google OAuth (`select_account`) exchanged for backend-signed JWTs (`httpOnly` cookies) and server-side RBAC.
- **Deployment:** Multi-stage Dockerfiles (`node:22-alpine`) + `docker-compose.yml` (`postgres`, `backend`, `frontend`).
**Visual Suggestion:** 3-tier architecture diagram: `Browser (Next.js :3000)` ↔ `Express API (:5000)` ↔ `PostgreSQL (:5432) + Private uploads/`.

---

## Slide 4: Role-Based Access & Authentication Flow
**Title:** Two-Way Role Selection & Server-Side RBAC  
**Bullets:**
- **Role-First Google OAuth:** Users choose **Candidate** or **HR** before signing in via Google OAuth (`/login`, `/signup`).
- **Token Exchange:** `/api/auth/supabase-exchange` verifies the Google/Supabase session, provisions the PostgreSQL user (`users` + `candidate_profiles` or company-scoped `HR`), and issues an `ats_token` JWT.
- **Server-Side Enforcement:** Every API route validates `authenticate` and `requireRole(['HR'])` / `requireRole(['CANDIDATE'])`—returning `401`/`403` on unauthorized access.
- **Global Logout:** Clears Express `httpOnly` cookie, local token, and revokes the Supabase/Google session globally.

---

## Slide 5: Candidate Experience
**Title:** Candidate Portal & ATS Resume Checker  
**Bullets:**
- **ATS Resume Checker (`/`):** Drag-and-drop PDF, DOCX, or TXT upload against a target job description with format, keyword, and impact scoring.
- **Private Resume Storage:** Files are validated by MIME/extension/size, hashed with SHA-256, stored outside `public/`, and downloaded only via RBAC-protected endpoints.
- **Job Board & Quick Apply:** Browse published jobs (`/jobs` or directly in `/dashboard/candidate`) with duplicate-application protection.
- **Live 5-Stage Tracker:** Track progress across `Applied → Screening → Interview → Selected → Offered`, view scheduled interviews, and accept/decline offers + onboarding tasks.

---

## Slide 6: HR Portal & Pipeline Management
**Title:** HR Workflows: Jobs, Pipeline & Audit Trail  
**Bullets:**
- **Job Lifecycle Management (`/dashboard/jobs`):** Create, edit, publish, close, and archive jobs (`draft → published → closed → archived`).
- **HR Pipeline (`/dashboard/hr`):** Search by candidate/skills, filter by job/stage, toggle Table/Board views, and download candidate resumes.
- **Controlled Transitions & Audit Log:** Server enforces sequential transitions (`Applied → Screening → Interview → Selected → Offered`) and logs actor, timestamp, and notes in `application_stage_history`.

---

## Slide 7: Interviews, Offers & Onboarding
**Title:** Collaboration: Interviews, Offers & Onboarding  
**Bullets:**
- **Interview Scheduling (`/dashboard/interviews`):** HR schedules `VIDEO`, `TECHNICAL`, `PHONE`, or `ONSITE` rounds linked to applications, cancels/updates events, and submits structured feedback (1–5 rating + recommendation).
- **Offer Management (`/dashboard/offers`):** HR drafts and issues template-based offer letters (`draft → issued → accepted → declined`) for `Selected` / `Offered` candidates.
- **Onboarding Checklist:** HR assigns post-offer tasks (`pending → in_progress → completed`) that candidates track and complete in their dashboard.

---

## Slide 8: Hiring Analytics
**Title:** Data-Driven Hiring Analytics (`/dashboard/analytics`)  
**Bullets:**
- Real-time PostgreSQL aggregations filtered by job opening:
  - **Open Jobs** (`published` requisitions)
  - **Total Applications** & **Pipeline Stage Distribution** funnel
  - **Average Time-to-Hire** (computed from application submission to offer acceptance)
  - **Offer Acceptance Rate** (`accepted / issued+responded`)

---

## Slide 9: Database Design & Security Controls
**Title:** Relational Data Model & Security Highlights  
**Bullets:**
- **Normalized PostgreSQL Schema:** `roles`, `companies`, `users`, `candidate_profiles`, `resume_metadata`, `jobs`, `applications`, `application_stage_history`, `interview_events`, `interview_feedback`, `offer_records`, `onboarding_tasks`, `notification_events`.
- **Security Practices:**
  - Parameterized SQL queries (`pg`) preventing SQL injection.
  - Zod schema validation on all API payloads.
  - Helmet security headers, strict CORS origin, `httpOnly` cookies, and non-root Docker runtime users.
  - Private `uploads/` storage with `X-Content-Type-Options: nosniff`.

---

## Slide 10: Testing & Containerized Deployment
**Title:** Verification, Testing & Docker Portability  
**Bullets:**
- **Automated Test Suite (`tests/`):**
  - Unit tests (`unit.pipeline-auth.test.ts`) + live PostgreSQL API integration tests (`api.integration.test.ts`) — **8/8 passing**.
  - Covers auth, `401`/`403` RBAC enforcement, resume upload validation, duplicate application prevention, and stage transition rules.
- **Code Quality:** TypeScript strict compilation (`tsc`) and ESLint (`0` errors).
- **One-Command Portability:** `docker compose up -d --build` spins up PostgreSQL, Express API, and Next.js standalone frontend on Windows, macOS, and Linux.

---

## Slide 11: Limitations & Future Roadmap
**Title:** Current Scope & Next Enhancements  
**Bullets:**
- **AI / LLM Semantic Resume Scoring:** Upgrade rule-based scoring with PDF/DOCX text extraction (`pdf-parse`, `mammoth`) and LLM-powered bullet-point rewrites.
- **Transactional Email Service:** Connect `notification_events` to live SMTP / Resend / SendGrid with retry queues.
- **End-to-End Browser Testing:** Add Playwright E2E coverage across full HR and Candidate journeys.

---

## Slide 12: Thank You / Live Demo
**Title:** Thank You — Q&A  
**Bullets:**
- **Frontend:** `http://localhost:3000`
- **Backend Health:** `http://localhost:5000/api/health`
- **Repository:** `Project_1_ATS_Qveto`
