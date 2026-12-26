-- ============================================================================
-- ATS Qveto — Offer Records & Onboarding Tasks (Task 3.3)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS offer_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  template_name VARCHAR(64) NOT NULL DEFAULT 'standard_offer_v1',
  salary_amount NUMERIC(12, 2) NOT NULL CHECK (salary_amount >= 0),
  currency VARCHAR(8) NOT NULL DEFAULT 'USD',
  start_date DATE,
  expires_at DATE,
  letter_body TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'issued', 'accepted', 'declined')),
  issued_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offer_records_application
  ON offer_records(application_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_offer_records_status
  ON offer_records(status);

CREATE TABLE IF NOT EXISTS onboarding_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID NOT NULL REFERENCES offer_records(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'completed')),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_onboarding_tasks_offer
  ON onboarding_tasks(offer_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_onboarding_tasks_candidate
  ON onboarding_tasks(candidate_id, status);

COMMIT;
