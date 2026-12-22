import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  fetchStageHistoryByApplicationIds,
  type ApplicationStage,
} from "../utils/pipeline.js";

const router = Router();

const createApplicationSchema = z.object({
  jobId: z.string().uuid("Valid job ID is required"),
  resumeId: z.string().uuid("Invalid resume ID").optional().nullable(),
  coverNote: z.string().trim().max(3000, "Cover note is too long").optional().nullable(),
});

interface CandidateApplicationRow {
  id: string;
  job_id: string;
  job_title: string;
  job_location: string | null;
  job_employment_type: string;
  job_status: string;
  company_id: string;
  company_name: string;
  candidate_id: string;
  resume_id: string | null;
  resume_filename: string | null;
  stage: ApplicationStage;
  cover_note: string | null;
  applied_at: string;
  updated_at: string;
}

/**
 * POST /api/applications
 * Submits a validated application for a published job (CANDIDATE only).
 */
router.post(
  "/",
  authenticate,
  requireRole(["CANDIDATE"]),
  async (req, res) => {
    const parsed = createApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid application payload",
      });
      return;
    }

    const { jobId, resumeId, coverNote } = parsed.data;
    const candidateId = req.user!.id;
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const jobRes = await client.query<{ id: string; status: string }>(
        "SELECT id, status FROM jobs WHERE id = $1",
        [jobId]
      );
      const job = jobRes.rows[0];
      if (!job) {
        await client.query("ROLLBACK");
        res.status(404).json({ error: "Job not found" });
        return;
      }
      if (job.status !== "published") {
        await client.query("ROLLBACK");
        res.status(400).json({
          error: "Applications are only accepted for published jobs",
        });
        return;
      }

      if (resumeId) {
        const resumeRes = await client.query<{ candidate_id: string }>(
          "SELECT candidate_id FROM resume_metadata WHERE id = $1",
          [resumeId]
        );
        const resume = resumeRes.rows[0];
        if (!resume) {
          await client.query("ROLLBACK");
          res.status(404).json({ error: "Selected resume was not found" });
          return;
        }
        if (resume.candidate_id !== candidateId) {
          await client.query("ROLLBACK");
          res.status(403).json({
            error: "Forbidden: you can only attach your own resume",
          });
          return;
        }
      }

      const duplicateCheck = await client.query(
        "SELECT id FROM applications WHERE job_id = $1 AND candidate_id = $2",
        [jobId, candidateId]
      );
      if (duplicateCheck.rows.length > 0) {
        await client.query("ROLLBACK");
        res.status(409).json({
          error: "You have already submitted an application for this job",
        });
        return;
      }

      const insertApp = await client.query<{ id: string }>(
        `INSERT INTO applications (job_id, candidate_id, resume_id, stage, cover_note)
         VALUES ($1, $2, $3, 'Applied', $4)
         RETURNING id`,
        [jobId, candidateId, resumeId ?? null, coverNote || null]
      );
      const applicationId = insertApp.rows[0].id;

      await client.query(
        `INSERT INTO application_stage_history (application_id, changed_by, from_stage, to_stage, notes)
         VALUES ($1, $2, NULL, 'Applied', 'Application submitted')`,
        [applicationId, candidateId]
      );

      await client.query("COMMIT");

      const detailRes = await pool.query<CandidateApplicationRow>(
        `SELECT
           a.id, a.job_id, j.title AS job_title, j.location AS job_location,
           j.employment_type AS job_employment_type, j.status AS job_status,
           c.id AS company_id, c.name AS company_name,
           a.candidate_id, a.resume_id, rm.original_filename AS resume_filename,
           a.stage, a.cover_note, a.applied_at, a.updated_at
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         LEFT JOIN resume_metadata rm ON rm.id = a.resume_id
         WHERE a.id = $1`,
        [applicationId]
      );
      const row = detailRes.rows[0];
      const historyMap = await fetchStageHistoryByApplicationIds([applicationId]);

      res.status(201).json({
        application: {
          id: row.id,
          jobId: row.job_id,
          jobTitle: row.job_title,
          jobLocation: row.job_location,
          jobEmploymentType: row.job_employment_type,
          jobStatus: row.job_status,
          companyId: row.company_id,
          companyName: row.company_name,
          candidateId: row.candidate_id,
          resumeId: row.resume_id,
          resumeFilename: row.resume_filename,
          stage: row.stage,
          coverNote: row.cover_note,
          appliedAt: row.applied_at,
          updatedAt: row.updated_at,
          stageHistory: historyMap.get(row.id) ?? [],
        },
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Create application error:", err);
      res.status(500).json({ error: "Failed to submit application" });
    } finally {
      client.release();
    }
  }
);

/**
 * GET /api/applications/me
 * Returns the authenticated candidate's own applications and stage history.
 */
router.get(
  "/me",
  authenticate,
  requireRole(["CANDIDATE"]),
  async (req, res) => {
    try {
      const result = await pool.query<CandidateApplicationRow>(
        `SELECT
           a.id, a.job_id, j.title AS job_title, j.location AS job_location,
           j.employment_type AS job_employment_type, j.status AS job_status,
           c.id AS company_id, c.name AS company_name,
           a.candidate_id, a.resume_id, rm.original_filename AS resume_filename,
           a.stage, a.cover_note, a.applied_at, a.updated_at
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         LEFT JOIN resume_metadata rm ON rm.id = a.resume_id
         WHERE a.candidate_id = $1
         ORDER BY a.applied_at DESC`,
        [req.user!.id]
      );

      const ids = result.rows.map((r) => r.id);
      const historyMap = await fetchStageHistoryByApplicationIds(ids);

      const applications = result.rows.map((row) => ({
        id: row.id,
        jobId: row.job_id,
        jobTitle: row.job_title,
        jobLocation: row.job_location,
        jobEmploymentType: row.job_employment_type,
        jobStatus: row.job_status,
        companyId: row.company_id,
        companyName: row.company_name,
        candidateId: row.candidate_id,
        resumeId: row.resume_id,
        resumeFilename: row.resume_filename,
        stage: row.stage,
        coverNote: row.cover_note,
        appliedAt: row.applied_at,
        updatedAt: row.updated_at,
        stageHistory: historyMap.get(row.id) ?? [],
      }));

      res.json({ applications });
    } catch (err) {
      console.error("List my applications error:", err);
      res.status(500).json({ error: "Failed to load your applications" });
    }
  }
);

export default router;
