-- ============================================================================
-- ATS Qveto — Synthetic Seed Data (Task 1.3)
-- ============================================================================
-- Purely synthetic, reproducible demonstration dataset with NO real resumes
-- and NO real personally identifiable information (PII).
--
-- Idempotent: safe to run multiple times using ON CONFLICT DO NOTHING.
-- Assumed schema entities from PRD.md & TASKS.md (Task 1.2):
--   roles, users, companies, candidate_profiles, resume_metadata,
--   jobs, applications
--
-- Demo credentials (synthetic only; placeholder scrypt hashes below):
--   Admin:     admin.demo@ats-qveto.invalid      / DemoPass!Admin2026
--   HR 1:      hr.qveto@ats-qveto.invalid        / DemoPass!HR2026
--   HR 2:      hr.northstar@ats-qveto.invalid    / DemoPass!HR2026
--   Candidate: alex.rivera@ats-qveto.invalid     / DemoPass!Candidate2026
--   Candidate: priya.nair@ats-qveto.invalid      / DemoPass!Candidate2026
--   Candidate: jordan.lee@ats-qveto.invalid      / DemoPass!Candidate2026
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Roles
-- ----------------------------------------------------------------------------
INSERT INTO roles (id, name, description, created_at)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'ADMIN', 'System administrator with user, company, and audit oversight', NOW()),
  ('10000000-0000-4000-8000-000000000002', 'HR', 'Recruiter / HR staff managing jobs, pipeline stages, interviews, and offers', NOW()),
  ('10000000-0000-4000-8000-000000000003', 'CANDIDATE', 'Applicant managing profile, resumes, applications, and offers', NOW())
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Companies
-- ----------------------------------------------------------------------------
INSERT INTO companies (id, name, slug, industry, website, location, description, created_at, updated_at)
VALUES
  (
    '20000000-0000-4000-8000-000000000001',
    'Qveto Systems Inc.',
    'qveto-systems',
    'Enterprise SaaS',
    'https://qveto-systems.example.invalid',
    'Remote / Austin, TX',
    'Synthetic B2B developer tooling and recruitment workflow software company.',
    NOW(),
    NOW()
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'Northstar Cloud Labs',
    'northstar-cloud-labs',
    'Cloud Infrastructure',
    'https://northstar-labs.example.invalid',
    'Hybrid / Seattle, WA',
    'Synthetic distributed systems and observability platform engineering organization.',
    NOW(),
    NOW()
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Synthetic Users (Admin, HR, Candidates)
-- Note: Password hashes are synthetic placeholders generated for demo seeding.
--       When Task 1.4 auth is wired, replace or verify with your auth hasher.
-- ----------------------------------------------------------------------------
INSERT INTO users (id, role_id, company_id, email, password_hash, full_name, is_active, created_at, updated_at)
VALUES
  -- Admin (platform-wide)
  (
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'admin.demo@ats-qveto.invalid',
    'scrypt$synthetic_salt_admin$0000000000000000000000000000000000000000000000000000000000000001',
    'Taylor Morgan (Demo Admin)',
    TRUE,
    NOW(),
    NOW()
  ),
  -- HR User 1 (Qveto Systems Inc.)
  (
    '30000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000001',
    'hr.qveto@ats-qveto.invalid',
    'scrypt$synthetic_salt_hr1$0000000000000000000000000000000000000000000000000000000000000002',
    'Casey Patel (Demo HR)',
    TRUE,
    NOW(),
    NOW()
  ),
  -- HR User 2 (Northstar Cloud Labs)
  (
    '30000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    'hr.northstar@ats-qveto.invalid',
    'scrypt$synthetic_salt_hr2$0000000000000000000000000000000000000000000000000000000000000003',
    'Devon Brooks (Demo HR)',
    TRUE,
    NOW(),
    NOW()
  ),
  -- Candidate 1
  (
    '30000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000003',
    NULL,
    'alex.rivera@ats-qveto.invalid',
    'scrypt$synthetic_salt_cand1$0000000000000000000000000000000000000000000000000000000000000004',
    'Alex Rivera (Demo Candidate)',
    TRUE,
    NOW(),
    NOW()
  ),
  -- Candidate 2
  (
    '30000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000003',
    NULL,
    'priya.nair@ats-qveto.invalid',
    'scrypt$synthetic_salt_cand2$0000000000000000000000000000000000000000000000000000000000000005',
    'Priya Nair (Demo Candidate)',
    TRUE,
    NOW(),
    NOW()
  ),
  -- Candidate 3
  (
    '30000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000003',
    NULL,
    'jordan.lee@ats-qveto.invalid',
    'scrypt$synthetic_salt_cand3$0000000000000000000000000000000000000000000000000000000000000006',
    'Jordan Lee (Demo Candidate)',
    TRUE,
    NOW(),
    NOW()
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Candidate Profiles
-- ----------------------------------------------------------------------------
INSERT INTO candidate_profiles (id, user_id, headline, location, years_experience, skills, portfolio_url, summary, created_at, updated_at)
VALUES
  (
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000004',
    'Full-Stack TypeScript & Next.js Engineer',
    'Austin, TX (Remote)',
    4,
    ARRAY['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL', 'REST APIs'],
    'https://alex-rivera.example.invalid',
    'Synthetic candidate profile focused on web applications, PostgreSQL data modeling, and API design.',
    NOW(),
    NOW()
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000005',
    'Backend & Distributed Systems Engineer',
    'Seattle, WA',
    6,
    ARRAY['Node.js', 'TypeScript', 'PostgreSQL', 'Docker', 'Redis', 'CI/CD'],
    'https://priya-nair.example.invalid',
    'Synthetic candidate profile specializing in high-throughput APIs, relational databases, and cloud reliability.',
    NOW(),
    NOW()
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000006',
    'Product Designer & Frontend Developer',
    'Chicago, IL (Hybrid)',
    3,
    ARRAY['UI/UX', 'Figma', 'React', 'Tailwind CSS', 'Accessibility', 'TypeScript'],
    'https://jordan-lee.example.invalid',
    'Synthetic candidate profile bridging design systems, accessible interfaces, and modern React frontends.',
    NOW(),
    NOW()
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Resume Metadata (Synthetic references; no real files or PII)
-- ----------------------------------------------------------------------------
INSERT INTO resume_metadata (id, candidate_id, original_filename, storage_key, mime_type, file_size_bytes, checksum_sha256, uploaded_at)
VALUES
  (
    '50000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000004',
    'alex_rivera_synthetic_resume.pdf',
    'synthetic/30000000-0000-4000-8000-000000000004/alex_rivera_synthetic_resume.pdf',
    'application/pdf',
    184320,
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    NOW() - INTERVAL '10 days'
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000005',
    'priya_nair_synthetic_resume.docx',
    'synthetic/30000000-0000-4000-8000-000000000005/priya_nair_synthetic_resume.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    215040,
    '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    NOW() - INTERVAL '8 days'
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000006',
    'jordan_lee_synthetic_resume.txt',
    'synthetic/30000000-0000-4000-8000-000000000006/jordan_lee_synthetic_resume.txt',
    'text/plain',
    12480,
    '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
    NOW() - INTERVAL '5 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. Jobs (Published / Open, Closed, and Draft)
-- ----------------------------------------------------------------------------
INSERT INTO jobs (
  id, company_id, created_by, title, department, location, employment_type,
  status, salary_min, salary_max, currency, description, requirements,
  published_at, closed_at, created_at, updated_at
)
VALUES
  -- Open / Published Job 1
  (
    '60000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
    'Senior Full-Stack Engineer (Next.js & Node.js)',
    'Engineering',
    'Remote (US)',
    'FULL_TIME',
    'published',
    135000,
    165000,
    'USD',
    'Build and scale candidate-facing and HR recruitment workflows using Next.js, TypeScript, Express, and PostgreSQL.',
    ARRAY['4+ years TypeScript/React experience', 'Node.js & PostgreSQL schema design', 'Automated testing & REST API security'],
    NOW() - INTERVAL '14 days',
    NULL,
    NOW() - INTERVAL '15 days',
    NOW() - INTERVAL '14 days'
  ),
  -- Open / Published Job 2
  (
    '60000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000003',
    'Backend Platform Engineer',
    'Platform',
    'Seattle, WA (Hybrid)',
    'FULL_TIME',
    'published',
    140000,
    175000,
    'USD',
    'Design resilient backend services, job queues, and observability pipelines for multi-tenant cloud workloads.',
    ARRAY['5+ years Node.js or Go', 'Deep PostgreSQL performance tuning', 'Docker & CI/CD automation'],
    NOW() - INTERVAL '12 days',
    NULL,
    NOW() - INTERVAL '13 days',
    NOW() - INTERVAL '12 days'
  ),
  -- Open / Published Job 3
  (
    '60000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
    'Product Designer — Design Systems',
    'Design',
    'Remote',
    'FULL_TIME',
    'published',
    115000,
    140000,
    'USD',
    'Own accessible dark-mode UI components, dashboards, and candidate application flows across ATS Qveto.',
    ARRAY['3+ years SaaS product design', 'Figma component libraries', 'WCAG accessibility & Tailwind familiarity'],
    NOW() - INTERVAL '9 days',
    NULL,
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '9 days'
  ),
  -- Closed Job 4
  (
    '60000000-0000-4000-8000-000000000004',
    '20000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000003',
    'QA Automation Engineer (Closed)',
    'Quality Engineering',
    'Seattle, WA (Hybrid)',
    'FULL_TIME',
    'closed',
    105000,
    130000,
    'USD',
    'Previously open requisition for end-to-end Playwright and API integration test automation.',
    ARRAY['Playwright or Cypress', 'API contract testing', 'CI test reporting'],
    NOW() - INTERVAL '45 days',
    NOW() - INTERVAL '7 days',
    NOW() - INTERVAL '46 days',
    NOW() - INTERVAL '7 days'
  ),
  -- Draft Job 5 (not visible on public job board)
  (
    '60000000-0000-4000-8000-000000000005',
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
    'Technical Recruiter (Draft)',
    'People Operations',
    'Austin, TX',
    'CONTRACT',
    'draft',
    90000,
    110000,
    'USD',
    'Internal draft requisition pending headcount sign-off before publication.',
    ARRAY['Technical sourcing', 'Structured interviewing', 'ATS pipeline management'],
    NULL,
    NULL,
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '2 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Sample Applications (spanning Applied -> Screening -> Interview -> Selected -> Offered)
-- ----------------------------------------------------------------------------
INSERT INTO applications (
  id, job_id, candidate_id, resume_id, stage, cover_note,
  applied_at, updated_at
)
VALUES
  (
    '70000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000001',
    'Interview',
    'Excited to contribute Next.js App Router and PostgreSQL engineering experience to Qveto Systems.',
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '3 days'
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000005',
    '50000000-0000-4000-8000-000000000002',
    'Offered',
    'Bringing 6 years of distributed Node.js and PostgreSQL reliability engineering.',
    NOW() - INTERVAL '11 days',
    NOW() - INTERVAL '1 day'
  ),
  (
    '70000000-0000-4000-8000-000000000003',
    '60000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000006',
    '50000000-0000-4000-8000-000000000003',
    'Screening',
    'Passionate about accessible dark-mode design systems and React component architecture.',
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '2 days'
  ),
  (
    '70000000-0000-4000-8000-000000000004',
    '60000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000005',
    '50000000-0000-4000-8000-000000000002',
    'Applied',
    'Interested in full-stack platform work across the ATS backend and API layer.',
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '2 days'
  ),
  (
    '70000000-0000-4000-8000-000000000005',
    '60000000-0000-4000-8000-000000000004',
    '30000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000001',
    'Selected',
    'Applied prior to role closure with automated Playwright and REST API testing background.',
    NOW() - INTERVAL '20 days',
    NOW() - INTERVAL '8 days'
  )
ON CONFLICT (id) DO NOTHING;

COMMIT;
