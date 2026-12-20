# ATS Qveto — Entity-Relationship Diagram & Data Model

Schema reference for [001_initial_schema.sql](../database/migrations/001_initial_schema.sql) covering all 12 PRD entities.

## Entity-Relationship Diagram

```mermaid
erDiagram
  roles ||--o{ users : "assigned_to"
  companies ||--o{ users : "employs_staff"
  companies ||--o{ jobs : "owns"
  users ||--o| candidate_profiles : "has_profile"
  users ||--o{ resume_metadata : "uploads"
  users ||--o{ jobs : "creates"
  users ||--o{ applications : "submits"
  jobs ||--o{ applications : "receives"
  resume_metadata ||--o{ applications : "attached_to"
  applications ||--o{ interview_events : "schedules"
  users ||--o{ interview_events : "interviews_or_schedules"
  interview_events ||--o{ interview_feedback : "collects"
  users ||--o{ interview_feedback : "authors"
  applications ||--o| offer_records : "results_in"
  users ||--o{ offer_records : "issues"
  users ||--o{ notification_events : "receives"
  offer_records ||--o{ onboarding_tasks : "generates"
  users ||--o{ onboarding_tasks : "assigned_candidate"

  roles {
    uuid id PK
    varchar name UK "ADMIN | HR | CANDIDATE"
    text description
    timestamptz created_at
  }

  companies {
    uuid id PK
    varchar name
    varchar slug UK
    varchar industry
    varchar website
    varchar location
    text description
    timestamptz created_at
    timestamptz updated_at
  }

  users {
    uuid id PK
    uuid role_id FK
    uuid company_id FK "nullable for candidates"
    varchar email UK
    text password_hash
    varchar full_name
    boolean is_active
    timestamptz created_at
    timestamptz updated_at
  }

  candidate_profiles {
    uuid id PK
    uuid user_id FK "unique"
    varchar headline
    varchar location
    integer years_experience
    text[] skills
    varchar portfolio_url
    text summary
    timestamptz created_at
    timestamptz updated_at
  }

  resume_metadata {
    uuid id PK
    uuid candidate_id FK
    varchar original_filename
    varchar storage_key UK
    varchar mime_type
    bigint file_size_bytes
    char checksum_sha256
    timestamptz uploaded_at
  }

  jobs {
    uuid id PK
    uuid company_id FK
    uuid created_by FK
    varchar title
    varchar department
    varchar location
    varchar employment_type "FULL_TIME | PART_TIME | CONTRACT | INTERNSHIP"
    varchar status "draft | published | closed | archived"
    integer salary_min
    integer salary_max
    char currency
    text description
    text[] requirements
    timestamptz published_at
    timestamptz closed_at
    timestamptz created_at
    timestamptz updated_at
  }

  applications {
    uuid id PK
    uuid job_id FK
    uuid candidate_id FK
    uuid resume_id FK "nullable"
    varchar stage "Applied | Screening | Interview | Selected | Offered"
    text cover_note
    timestamptz applied_at
    timestamptz updated_at
  }

  interview_events {
    uuid id PK
    uuid application_id FK
    uuid interviewer_id FK
    uuid scheduled_by FK
    varchar title
    varchar interview_type "PHONE | VIDEO | ONSITE | TECHNICAL"
    timestamptz scheduled_start
    timestamptz scheduled_end
    varchar meeting_link_or_location
    varchar status "scheduled | rescheduled | completed | cancelled"
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  interview_feedback {
    uuid id PK
    uuid interview_id FK
    uuid author_id FK
    smallint rating "1..5"
    varchar recommendation "strong_yes | yes | neutral | no | strong_no"
    text strengths
    text concerns
    text summary
    timestamptz submitted_at
    timestamptz updated_at
  }

  offer_records {
    uuid id PK
    uuid application_id FK "unique"
    uuid issued_by FK
    varchar template_name
    integer salary_amount
    char currency
    date start_date
    timestamptz expires_at
    text letter_body
    varchar status "draft | issued | accepted | declined"
    timestamptz issued_at
    timestamptz responded_at
    timestamptz created_at
    timestamptz updated_at
  }

  notification_events {
    uuid id PK
    uuid recipient_user_id FK "nullable"
    varchar recipient_email
    varchar event_type
    varchar subject
    text body_preview
    varchar channel "email"
    varchar delivery_mode "simulated | smtp"
    varchar status "queued | sent | failed | simulated"
    integer retry_count
    text error_message
    varchar related_entity_type
    uuid related_entity_id
    timestamptz sent_at
    timestamptz created_at
  }

  onboarding_tasks {
    uuid id PK
    uuid offer_id FK
    uuid candidate_id FK
    uuid assigned_by FK "nullable"
    varchar title
    text description
    varchar status "pending | in_progress | completed"
    date due_date
    timestamptz completed_at
    timestamptz created_at
    timestamptz updated_at
  }
```

## Key Integrity, Ownership & Retention Rules

- **Unique application constraint:** `uq_applications_job_candidate` prevents a candidate from applying twice to the same job.
- **Unique feedback per interviewer:** `uq_interview_feedback_author` allows one structured feedback record per author per interview event.
- **One offer per application:** `offer_records.application_id` is unique.
- **Private file storage:** Resumes are stored outside `public/` under `UPLOAD_DIR` (`../uploads`); the database persists only `resume_metadata` (`storage_key`, `mime_type`, `file_size_bytes`, `checksum_sha256`).
- **Data minimization & retention assumptions:**
  - Only recruitment-essential fields are collected (no national IDs, banking info, or unnecessary sensitive PII).
  - Deleting a candidate user (`users`) cascades to `candidate_profiles`, `resume_metadata`, `applications`, and `onboarding_tasks`, and sets `notification_events.recipient_user_id` to `NULL` while preserving aggregate audit/delivery logs.
  - Only synthetic demonstration records belong in `database/seed/` and version control.
