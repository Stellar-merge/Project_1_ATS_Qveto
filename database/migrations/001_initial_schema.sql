-- ============================================================================
-- ATS Qveto — Initial PostgreSQL Schema Migration (Task 1.2)
-- ============================================================================
-- Covers all 12 PRD entities:
--   1. roles
--   2. companies
--   3. users
--   4. candidate_profiles
--   5. resume_metadata
--   6. jobs
--   7. applications
--   8. interview_events
--   9. interview_feedback
--  10. offer_records
--  11. notification_events
--  12. onboarding_tasks
-- ============================================================================

BEGIN;

-- Note: gen_random_uuid() is built into PostgreSQL 13+ (no pgcrypto needed).

-- ----------------------------------------------------------------------------
-- 1. Roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(32) NOT NULL UNIQUE CHECK (name IN ('ADMIN', 'HR', 'CANDIDATE')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Companies
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(160) NOT NULL UNIQUE,
  industry VARCHAR(120),
  website VARCHAR(255),
  location VARCHAR(160),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_company_id ON users(company_id);

-- ----------------------------------------------------------------------------
-- 4. Candidate Profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS candidate_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  headline VARCHAR(200),
  location VARCHAR(160),
  years_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_experience >= 0),
  skills TEXT[] NOT NULL DEFAULT '{}',
  portfolio_url VARCHAR(255),
  summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidate_profiles_skills ON candidate_profiles USING GIN (skills);

-- ----------------------------------------------------------------------------
-- 5. Resume Metadata (files stored privately outside public/)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resume_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_filename VARCHAR(255) NOT NULL,
  storage_key VARCHAR(512) NOT NULL UNIQUE,
  mime_type VARCHAR(150) NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  checksum_sha256 CHAR(64) NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resume_metadata_candidate_id ON resume_metadata(candidate_id);

-- ----------------------------------------------------------------------------
-- 6. Jobs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  department VARCHAR(120),
  location VARCHAR(160),
  employment_type VARCHAR(32) NOT NULL DEFAULT 'FULL_TIME'
    CHECK (employment_type IN ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP')),
  status VARCHAR(24) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  salary_min INTEGER CHECK (salary_min IS NULL OR salary_min >= 0),
  salary_max INTEGER CHECK (
    salary_max IS NULL OR (salary_max >= 0 AND (salary_min IS NULL OR salary_max >= salary_min))
  ),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  description TEXT NOT NULL,
  requirements TEXT[] NOT NULL DEFAULT '{}',
  published_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_company_id ON jobs(company_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_published_at ON jobs(published_at DESC);

-- ----------------------------------------------------------------------------
-- 7. Applications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resume_id UUID REFERENCES resume_metadata(id) ON DELETE SET NULL,
  stage VARCHAR(24) NOT NULL DEFAULT 'Applied'
    CHECK (stage IN ('Applied', 'Screening', 'Interview', 'Selected', 'Offered')),
  cover_note TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_applications_job_candidate UNIQUE (job_id, candidate_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_job_stage ON applications(job_id, stage);
CREATE INDEX IF NOT EXISTS idx_applications_candidate_id ON applications(candidate_id);

-- ----------------------------------------------------------------------------
-- 8. Interview Events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interview_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  interviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  scheduled_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title VARCHAR(180) NOT NULL,
  interview_type VARCHAR(32) NOT NULL DEFAULT 'VIDEO'
    CHECK (interview_type IN ('PHONE', 'VIDEO', 'ONSITE', 'TECHNICAL')),
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL CHECK (scheduled_end > scheduled_start),
  meeting_link_or_location VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'rescheduled', 'completed', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_events_application_id ON interview_events(application_id);
CREATE INDEX IF NOT EXISTS idx_interview_events_interviewer_start ON interview_events(interviewer_id, scheduled_start);

-- ----------------------------------------------------------------------------
-- 9. Interview Feedback
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interview_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES interview_events(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  recommendation VARCHAR(24) NOT NULL
    CHECK (recommendation IN ('strong_yes', 'yes', 'neutral', 'no', 'strong_no')),
  strengths TEXT,
  concerns TEXT,
  summary TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_interview_feedback_author UNIQUE (interview_id, author_id)
);

-- ----------------------------------------------------------------------------
-- 10. Offer Records
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS offer_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  issued_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  template_name VARCHAR(120) NOT NULL DEFAULT 'standard_offer_v1',
  salary_amount INTEGER NOT NULL CHECK (salary_amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  start_date DATE,
  expires_at TIMESTAMPTZ,
  letter_body TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'issued', 'accepted', 'declined')),
  issued_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offer_records_status ON offer_records(status);

-- ----------------------------------------------------------------------------
-- 11. Notification Events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body_preview TEXT,
  channel VARCHAR(24) NOT NULL DEFAULT 'email' CHECK (channel IN ('email')),
  delivery_mode VARCHAR(24) NOT NULL DEFAULT 'simulated' CHECK (delivery_mode IN ('simulated', 'smtp')),
  status VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'simulated')),
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  error_message TEXT,
  related_entity_type VARCHAR(48),
  related_entity_id UUID,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_events_status_created ON notification_events(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_events_recipient ON notification_events(recipient_user_id);

-- ----------------------------------------------------------------------------
-- 12. Onboarding Tasks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS onboarding_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID NOT NULL REFERENCES offer_records(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_onboarding_tasks_candidate_offer ON onboarding_tasks(candidate_id, offer_id);

COMMIT;
