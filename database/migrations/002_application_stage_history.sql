-- ============================================================================
-- ATS Qveto — Application Stage History (Audit Trail for Task 2.3 & 2.4)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS application_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  from_stage VARCHAR(24)
    CHECK (from_stage IS NULL OR from_stage IN ('Applied', 'Screening', 'Interview', 'Selected', 'Offered')),
  to_stage VARCHAR(24) NOT NULL
    CHECK (to_stage IN ('Applied', 'Screening', 'Interview', 'Selected', 'Offered')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stage_history_application_created
  ON application_stage_history(application_id, created_at ASC);

COMMIT;
