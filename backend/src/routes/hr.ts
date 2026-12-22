import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  ALLOWED_STAGE_TRANSITIONS,
  fetchStageHistoryByApplicationIds,
  type ApplicationStage,
} from "../utils/pipeline.js";

const router = Router();

const uuidSchema = z.string().uuid("Invalid application ID");
const stageEnum = z.enum([
  "Applied",
  "Screening",
  "Interview",
  "Selected",
  "Offered",
]);

const transitionStageSchema = z.object({
  stage: stageEnum,
  notes: z.string().trim().max(1000, "Notes are too long").optional().nullable(),
});

interface HrApplicationRow {
  id: string;
  job_id: string;
  job_title: string;
  company_id: string;
  company_name: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_headline: string | null;
  candidate_location: string | null;
  candidate_years_experience: number | null;
  candidate_skills: string[] | null;
  resume_id: string | null;
  resume_filename: string | null;
  stage: ApplicationStage;
  cover_note: string | null;
  applied_at: string;
  updated_at: string;
}

function formatHrApplication(
  row: HrApplicationRow,
  stageHistory: ReturnType<typeof Array.prototype.slice>
) {
  return {
    id: row.id,
    jobId: row.job_id,
    jobTitle: row.job_title,
    companyId: row.company_id,
    companyName: row.company_name,
    candidateId: row.candidate_id,
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    candidateHeadline: row.candidate_headline ?? "",
    candidateLocation: row.candidate_location ?? "",
    candidateYearsExperience: row.candidate_years_experience ?? 0,
    candidateSkills: row.candidate_skills ?? [],
    resumeId: row.resume_id,
    resumeFilename: row.resume_filename,
    stage: row.stage,
    coverNote: row.cover_note,
    appliedAt: row.applied_at,
    updatedAt: row.updated_at,
    stageHistory,
  };
}

/**
 * GET /api/hr/applications
 * Search, filter, and paginate applications for HR (own company) or ADMIN (all).
 */
router.get(
  "/applications",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const jobId =
      typeof req.query.jobId === "string" ? req.query.jobId.trim() : "";
    const stage =
      typeof req.query.stage === "string" ? req.query.stage.trim() : "";

    const page = Math.max(
      1,
      Number.parseInt(String(req.query.page ?? "1"), 10) || 1
    );
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10)
    );
    const offset = (page - 1) * limit;

    const user = req.user!;
    if (user.role === "HR" && !user.companyId) {
      res.json({
        applications: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      });
      return;
    }

    const conditions: string[] = [];
    const params: unknown[] = [];
    const pushParam = (val: unknown) => {
      params.push(val);
      return `$${params.length}`;
    };

    if (user.role === "HR") {
      conditions.push(`j.company_id = ${pushParam(user.companyId)}`);
    }

    if (jobId) {
      if (!uuidSchema.safeParse(jobId).success) {
        res.status(400).json({ error: "Invalid jobId filter" });
        return;
      }
      conditions.push(`a.job_id = ${pushParam(jobId)}`);
    }

    if (stage && stageEnum.safeParse(stage).success) {
      conditions.push(`a.stage = ${pushParam(stage)}`);
    }

    if (search) {
      const p = pushParam(`%${search}%`);
      conditions.push(
        `(u.full_name ILIKE ${p} OR u.email ILIKE ${p} OR j.title ILIKE ${p} OR COALESCE(cp.headline, '') ILIKE ${p} OR array_to_string(COALESCE(cp.skills, '{}'), ' ') ILIKE ${p})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    try {
      const countRes = await pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN users u ON u.id = a.candidate_id
         LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
         ${whereClause}`,
        params
      );
      const total = countRes.rows[0]?.total ?? 0;

      const listParams = [...params, limit, offset];
      const limitParam = `$${listParams.length - 1}`;
      const offsetParam = `$${listParams.length}`;

      const listRes = await pool.query<HrApplicationRow>(
        `SELECT
           a.id,
           a.job_id,
           j.title AS job_title,
           c.id AS company_id,
           c.name AS company_name,
           a.candidate_id,
           u.full_name AS candidate_name,
           u.email AS candidate_email,
           cp.headline AS candidate_headline,
           cp.location AS candidate_location,
           cp.years_experience AS candidate_years_experience,
           cp.skills AS candidate_skills,
           a.resume_id,
           rm.original_filename AS resume_filename,
           a.stage,
           a.cover_note,
           a.applied_at,
           a.updated_at
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = a.candidate_id
         LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
         LEFT JOIN resume_metadata rm ON rm.id = a.resume_id
         ${whereClause}
         ORDER BY a.updated_at DESC
         LIMIT ${limitParam} OFFSET ${offsetParam}`,
        listParams
      );

      const ids = listRes.rows.map((r) => r.id);
      const historyMap = await fetchStageHistoryByApplicationIds(ids);

      res.json({
        applications: listRes.rows.map((row) =>
          formatHrApplication(row, historyMap.get(row.id) ?? [])
        ),
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      });
    } catch (err) {
      console.error("HR list applications error:", err);
      res.status(500).json({ error: "Failed to load applications pipeline" });
    }
  }
);

/**
 * PATCH /api/hr/applications/:id/stage
 * Transitions an application along Applied -> Screening -> Interview -> Selected -> Offered
 * and records an immutable audit trail entry.
 */
router.patch(
  "/applications/:id/stage",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const idParsed = uuidSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: "Invalid application ID" });
      return;
    }

    const parsed = transitionStageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid stage transition payload",
      });
      return;
    }

    const nextStage = parsed.data.stage;
    const notes = parsed.data.notes ?? null;
    const applicationId = idParsed.data;
    const user = req.user!;
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const existingRes = await client.query<{
        id: string;
        stage: ApplicationStage;
        company_id: string;
      }>(
        `SELECT a.id, a.stage, j.company_id
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.id = $1
         FOR UPDATE`,
        [applicationId]
      );

      const existing = existingRes.rows[0];
      if (!existing) {
        await client.query("ROLLBACK");
        res.status(404).json({ error: "Application not found" });
        return;
      }

      if (user.role === "HR" && existing.company_id !== user.companyId) {
        await client.query("ROLLBACK");
        res.status(403).json({
          error: "Forbidden: cannot modify applications for another company",
        });
        return;
      }

      const allowedNext = ALLOWED_STAGE_TRANSITIONS[existing.stage] ?? [];
      if (!allowedNext.includes(nextStage)) {
        await client.query("ROLLBACK");
        res.status(400).json({
          error: `Invalid stage transition from '${existing.stage}' to '${nextStage}'. Allowed next stage: ${
            allowedNext.length > 0 ? allowedNext.join(", ") : "none (terminal stage)"
          }.`,
        });
        return;
      }

      await client.query(
        `UPDATE applications SET stage = $1, updated_at = NOW() WHERE id = $2`,
        [nextStage, applicationId]
      );

      await client.query(
        `INSERT INTO application_stage_history (
           application_id, changed_by, from_stage, to_stage, notes
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [applicationId, user.id, existing.stage, nextStage, notes]
      );

      await client.query("COMMIT");

      const updatedRes = await pool.query<HrApplicationRow>(
        `SELECT
           a.id,
           a.job_id,
           j.title AS job_title,
           c.id AS company_id,
           c.name AS company_name,
           a.candidate_id,
           u.full_name AS candidate_name,
           u.email AS candidate_email,
           cp.headline AS candidate_headline,
           cp.location AS candidate_location,
           cp.years_experience AS candidate_years_experience,
           cp.skills AS candidate_skills,
           a.resume_id,
           rm.original_filename AS resume_filename,
           a.stage,
           a.cover_note,
           a.applied_at,
           a.updated_at
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = a.candidate_id
         LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
         LEFT JOIN resume_metadata rm ON rm.id = a.resume_id
         WHERE a.id = $1`,
        [applicationId]
      );

      const historyMap = await fetchStageHistoryByApplicationIds([applicationId]);
      res.json({
        application: formatHrApplication(
          updatedRes.rows[0],
          historyMap.get(applicationId) ?? []
        ),
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Stage transition error:", err);
      res.status(500).json({ error: "Failed to transition application stage" });
    } finally {
      client.release();
    }
  }
);

export default router;
