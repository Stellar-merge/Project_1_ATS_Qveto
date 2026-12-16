# Project 1: Smart Recruitment & Applicant Tracking System (ATS)

**Web Development Internship --- Project Requirements and Four-Week
Implementation Plan**\
**Industry:** HR Tech / SaaS

Build a recruitment platform where companies manage job openings,
applicants, interviews, offer letters, and onboarding. The system should
provide role-specific workflows for administrators, HR staff, and
candidates, with clear application status tracking and hiring analytics.

## 1. System Context and Problem Statement

Recruitment teams often manage job posts, resumes, interview schedules,
and offer decisions across disconnected tools. This can create duplicate
records, missed follow-ups, inconsistent candidate communication, and
limited visibility into hiring performance.

Build a secure web application that centralizes the hiring lifecycle
from job publication through offer and onboarding, while enforcing
role-based access and maintaining a traceable history of
application-stage changes.

## 2. System Objectives and Success Metrics

  -----------------------------------------------------------------------
  Objective area                      Target
  ----------------------------------- -----------------------------------
  Role-specific access                Provide separate Admin, HR, and
                                      Candidate dashboards with
                                      permissions enforced on the server,
                                      not only hidden in the interface.

  Job and application workflow        Allow authorized staff to create,
                                      edit, publish, close, and archive
                                      jobs; allow candidates to submit
                                      applications through validated
                                      online forms.

  Pipeline visibility                 Track candidates through Applied →
                                      Screening → Interview → Selected →
                                      Offered, with controlled
                                      transitions and an audit trail.

  Communication and scheduling        Support interview scheduling and
                                      email notifications for meaningful
                                      application and interview events,
                                      with delivery status and retry
                                      handling where feasible.

  Offer and onboarding support        Generate offer letters from
                                      approved templates, record offer
                                      status, and track next steps
                                      without exposing other candidates'
                                      data.

  Hiring analytics                    Summarize job openings,
                                      applications, stage conversion,
                                      time-to-hire where dates exist, and
                                      offer acceptance where captured.

  Security and reliability            Protect resume files and personal
                                      information, validate inputs, and
                                      test authentication, authorization,
                                      and file-upload controls.
  -----------------------------------------------------------------------

## 3. Technology Stack

-   **Frontend:** React or a comparable component-based framework,
    HTML5, CSS, and JavaScript/TypeScript.
-   **Backend:** Node.js with Express or an equivalent REST API
    framework.
-   **Database:** PostgreSQL or MySQL.
-   **Authentication:** Secure sessions or token-based authentication
    with appropriate expiration and password hashing.
-   **File storage:** Private local storage for development or a
    controlled object-storage service.
-   **Email:** SMTP or a transactional email provider.
-   **Testing:** Unit/integration tests and browser-based end-to-end
    tests.
-   Use environment variables for secrets and document the selected
    stack in `README.md`.

## 4. Data Requirements and Assumptions

Entities should include:

-   Users
-   Roles
-   Companies or organizations
-   Jobs
-   Candidate profiles
-   Applications
-   Resume metadata
-   Interview events
-   Interview feedback
-   Offer records
-   Email/notification events
-   Onboarding tasks

Define primary/foreign keys, status enums, timestamps, and ownership
relationships.

Additional requirements:

-   Resume files should be stored privately; store metadata and a
    controlled file reference in the database.
-   Use synthetic candidate data for demonstrations.
-   Do not use real resumes or personal data in a public repository.
-   Document retention/deletion assumptions and avoid collecting fields
    that are not needed.

## 5. Core KPI Definitions and Evaluation Metrics

  -----------------------------------------------------------------------
  Metric                              Definition / evaluation guidance
  ----------------------------------- -----------------------------------
  Application completion rate         Completed applications divided by
                                      application starts, if starts are
                                      tracked; otherwise report completed
                                      application count only.

  Pipeline conversion                 Candidates entering a stage divided
                                      by candidates entering the
                                      preceding stage, using a documented
                                      cohort and time window.

  Time-to-hire                        Days between application or
                                      requisition approval and offer
                                      acceptance/hire, only when the
                                      required dates are captured. State
                                      the chosen definition.

  Interview scheduling reliability    Scheduled interviews with valid
                                      date/time and assigned
                                      participants; track cancellations
                                      or reschedules if implemented.

  Notification success                Successful email deliveries divided
                                      by attempted deliveries, based on
                                      provider responses or a clearly
                                      labeled simulated mode.

  Access-control coverage             Automated tests confirming each
                                      role can perform allowed actions
                                      and is denied unauthorized actions.

  Application data integrity          Valid application records with
                                      required references, allowed
                                      statuses, and consistent
                                      timestamps.
  -----------------------------------------------------------------------

## 6. Four-Week Development Lifecycle

### Week 1: Requirements, Architecture & Core Data Model

**Engineering focus:** Establish requirements, architecture, data
structures, and a reproducible development environment.

**Technical implementation details:**

-   Define user journeys for Admin, HR, and Candidate roles.
-   Create wireframes, route map, API contract, database schema, and
    permission matrix.
-   Set up the repository, environment configuration, linting, and test
    framework.
-   Implement authentication foundations and seed synthetic users, jobs,
    and candidate records.

**Deliverables:**

-   Requirements document
-   Wireframes
-   ER diagram
-   Permission matrix
-   Initial database migrations
-   Project skeleton
-   Setup instructions

### Week 2: Job Posting, Candidate Applications & Pipeline

**Engineering focus:** Implement the primary user-facing workflows with
secure server-side validation.

**Technical implementation details:**

-   Build job listing/detail pages and job management forms.
-   Build candidate profile, resume upload validation, and application
    submission.
-   Implement server-side validation, secure file handling, and pipeline
    stage transitions.
-   Add search/filter for candidates and applications, with pagination
    and empty/error states.

**Deliverables:**

-   Working job and application workflows
-   Validated upload flow
-   Candidate search
-   Pipeline UI
-   API tests
-   Documented status-transition rules

### Week 3: Interviews, Notifications & Offer Letters

**Engineering focus:** Add collaboration or business-process features
and integrate supporting services.

**Technical implementation details:**

-   Implement interview creation, scheduling, rescheduling/cancellation,
    and candidate/HR views.
-   Trigger email notifications for application receipt, interview
    updates, and offer status where configured.
-   Generate offer letters from a controlled template and record
    draft/issued/accepted/declined states.
-   Add activity history and authorization tests.

**Deliverables:**

-   Interview calendar/workflow
-   Notification service or clearly documented mock
-   Offer generation
-   Activity log
-   Integration tests

### Week 4: Analytics, Security Hardening & Deployment

**Engineering focus:** Complete analytics, testing, security review,
deployment, and documentation.

**Technical implementation details:**

-   Build hiring analytics using accurately defined counts and rates.
-   Add filters by job, date, and status; handle empty datasets and
    inconsistent dates.
-   Review authentication, authorization, upload limits, file access,
    validation, secrets, and error handling.
-   Test key end-to-end journeys, deploy a demo, and prepare
    documentation and presentation.

**Deliverables:**

-   Admin/HR analytics dashboard
-   Test report
-   Deployed demo or deployment guide
-   README
-   Sample data
-   Final presentation

## 7. Dashboard / Application Scope

Suggested pages:

1.  **Admin Overview** --- users, roles, company configuration, and
    system activity.
2.  **Job Management** --- create/edit/publish/close jobs.
3.  **Candidate Dashboard** --- profile, resume, applications, and
    current status.
4.  **HR Pipeline** --- candidate search, filters, stage transitions,
    and activity history.
5.  **Interviews** --- calendar/list, participant details, and
    rescheduling.
6.  **Offers & Onboarding** --- template-based offer documents and
    onboarding checklist.
7.  **Hiring Analytics** --- application volume, stage conversion,
    time-to-hire where measurable, and offer outcomes.

## 8. Repository Structure and Reproducibility

Use a structure such as:

``` text
frontend/
backend/                 # or src/
database/
  migrations/
  seed/
tests/
docs/
uploads/                  # ignored by Git
```

Requirements:

-   Keep uploaded resumes and secrets out of version control.
-   Provide `.env.example` without real credentials.
-   Include API documentation, schema/migrations, synthetic seed data,
    test commands, and setup/deployment instructions.

## 9. Final Deliverable

A working recruitment and applicant tracking web application with:

-   Separate Admin, HR, and Candidate experiences
-   Job posting and application workflows
-   A traceable candidate pipeline
-   Resume upload/search
-   Interview scheduling
-   Email notification support
-   Offer-letter generation
-   Application status tracking
-   Hiring analytics

Include source code, database setup, tests, synthetic demo data,
documentation, and a short technical presentation.

## 10. Universal Analytical Standards

-   Validate all user input on the server and apply appropriate
    client-side validation for usability.
-   Enforce authorization at the API/data layer, not only in the
    interface.
-   Use consistent status definitions, timestamps, and timezone rules;
    handle empty states and errors clearly.
-   Protect personal information, uploaded files, credentials, and
    secrets.
-   Use synthetic demonstration data, document assumptions and
    limitations, and avoid claiming that mocked integrations are
    production-connected.

## 11. Version Control and Work Discipline

Use Git and GitHub to maintain a meaningful, incremental record of
development across all four weeks.

-   Commit logical changes with clear messages for architecture, data
    model, core workflows, integrations, testing, and UI improvements.
-   Keep secrets, local environment files, uploaded documents, payment
    credentials, and production data out of version control.
-   Review changes before merging and keep the main branch runnable.

## 12. Final Submission Requirements

Submit a GitHub repository containing:

-   Source code
-   Database migrations/seeds
-   Automated tests
-   Setup instructions
-   A README describing architecture, features, roles, environment
    configuration, and limitations
-   Screenshots or a deployed demo
-   Test evidence
-   A final report explaining design decisions, security controls, known
    gaps, and future improvements

Include only synthetic demo data and provide an `.env.example` without
real secrets.

## 13. Technical Presentation and Evaluation

Evaluate:

-   Role separation and server-side authorization
-   Completeness of the recruitment lifecycle
-   Usability of pipeline/search/scheduling flows
-   Secure handling of resumes and personal data
-   Data integrity
-   Notification and offer workflows
-   Test coverage
-   Deployment/reproducibility
-   Ability to explain limitations

Analytics must use defined denominators and date rules; do not claim
real email delivery if the demo uses a mock service.
