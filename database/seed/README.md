# Synthetic Seed Dataset (`database/seed/`)

Reproducible, purely synthetic demonstration dataset for **ATS Qveto** (Task 1.3).
Contains **no real resumes** and **no real personally identifiable information (PII)**.

## Contents (`001_synthetic_seed.sql`)

| Table | Seeded Records | Notes |
| --- | --- | --- |
| `roles` | 3 | `ADMIN`, `HR`, `CANDIDATE` |
| `companies` | 2 | `Qveto Systems Inc.`, `Northstar Cloud Labs` |
| `users` | 6 | 1 Admin, 2 HR (one per company), 3 Candidates (`@ats-qveto.invalid`) |
| `candidate_profiles` | 3 | Synthetic skills, experience, summaries, `.example.invalid` URLs |
| `resume_metadata` | 3 | Synthetic private `storage_key` references & SHA-256 checksums |
| `jobs` | 5 | 3 `published` (open), 1 `closed`, 1 `draft` |
| `applications` | 5 | Spanning `Applied`, `Screening`, `Interview`, `Selected`, `Offered` |

## Synthetic Accounts

All emails use the reserved `.invalid` domain and deterministic UUIDs so re-running the seed is idempotent (`ON CONFLICT (id) DO NOTHING`):

| Role | Email | Name | Company |
| --- | --- | --- | --- |
| `ADMIN` | `admin.demo@ats-qveto.invalid` | Taylor Morgan (Demo Admin) | Qveto Systems Inc. |
| `HR` | `hr.qveto@ats-qveto.invalid` | Casey Patel (Demo HR) | Qveto Systems Inc. |
| `HR` | `hr.northstar@ats-qveto.invalid` | Devon Brooks (Demo HR) | Northstar Cloud Labs |
| `CANDIDATE` | `alex.rivera@ats-qveto.invalid` | Alex Rivera (Demo Candidate) | — |
| `CANDIDATE` | `priya.nair@ats-qveto.invalid` | Priya Nair (Demo Candidate) | — |
| `CANDIDATE` | `jordan.lee@ats-qveto.invalid` | Jordan Lee (Demo Candidate) | — |

> **Note on password hashes:** `001_synthetic_seed.sql` inserts placeholder `password_hash` values because Task 1.4 (bcrypt/argon2 auth) has not been finalized yet. When Task 1.4 is implemented, update the seed hashes or use the registration/reset flow for login tests.

## Running the Seed

### Option A — Backend Seed Runner (Recommended)

From `backend/` (with `.env` configured and Task 1.2 schema already applied):

```bash
npm run seed
```

### Option B — Direct `psql`

```bash
psql "$DATABASE_URL" -f database/seed/001_synthetic_seed.sql
```

## Schema Assumptions

If running against an external database schema, ensure the following tables and columns exist (matching PRD Section 4 / Task 1.2):

- `roles (id, name, description, created_at)`
- `companies (id, name, slug, industry, website, location, description, created_at, updated_at)`
- `users (id, role_id, company_id, email, password_hash, full_name, is_active, created_at, updated_at)`
- `candidate_profiles (id, user_id, headline, location, years_experience, skills, portfolio_url, summary, created_at, updated_at)`
- `resume_metadata (id, candidate_id, original_filename, storage_key, mime_type, file_size_bytes, checksum_sha256, uploaded_at)`
- `jobs (id, company_id, created_by, title, department, location, employment_type, status, salary_min, salary_max, currency, description, requirements, published_at, closed_at, created_at, updated_at)`
- `applications (id, job_id, candidate_id, resume_id, stage, cover_note, applied_at, updated_at)`
