import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

const uuidSchema = z.string().uuid("Invalid task ID");
const taskStatusEnum = z.enum(["pending", "in_progress", "completed"]);
type OnboardingTaskStatus = z.infer<typeof taskStatusEnum>;

const createTaskSchema = z.object({
  offerId: z.string().uuid("Valid offer ID is required"),
  title: z.string().trim().min(1, "Task title is required").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: z.string().trim().optional().nullable(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  status: taskStatusEnum.optional(),
  dueDate: z.string().trim().optional().nullable(),
});

interface OnboardingJoinRow {
  id: string;
  offer_id: string;
  candidate_id: string;
  candidate_name: string | null;
  job_title: string | null;
  company_id: string;
  offer_status: string;
  assigned_by: string | null;
  assigned_by_name: string | null;
  title: string;
  description: string | null;
  status: OnboardingTaskStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

const TASK_SELECT_SQL = `
  SELECT
    t.id,
    t.offer_id,
    t.candidate_id,
    cand.full_name AS candidate_name,
    j.title AS job_title,
    j.company_id,
    o.status AS offer_status,
    t.assigned_by,
    assigner.full_name AS assigned_by_name,
    t.title,
    t.description,
    t.status,
    t.due_date::text AS due_date,
    t.completed_at,
    t.created_at,
    t.updated_at
  FROM onboarding_tasks t
  INNER JOIN offer_records o ON o.id = t.offer_id
  INNER JOIN applications a ON a.id = o.application_id
  INNER JOIN jobs j ON j.id = a.job_id
  INNER JOIN users cand ON cand.id = t.candidate_id
  LEFT JOIN users assigner ON assigner.id = t.assigned_by
`;

function formatTask(row: OnboardingJoinRow) {
  return {
    id: row.id,
    offerId: row.offer_id,
    candidateId: row.candidate_id,
    candidateName: row.candidate_name,
    jobTitle: row.job_title,
    assignedBy: row.assigned_by,
    assignedByName: row.assigned_by_name,
    title: row.title,
    description: row.description,
    status: row.status,
    dueDate: row.due_date,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/onboarding
 * Lists onboarding tasks scoped to candidate ownership or HR company.
 */
router.get("/", authenticate, async (req, res) => {
  const user = req.user!;
  const offerIdParam =
    typeof req.query.offerId === "string" ? req.query.offerId.trim() : "";
  const statusParam =
    typeof req.query.status === "string" ? req.query.status.trim() : "";

  if (offerIdParam && !uuidSchema.safeParse(offerIdParam).success) {
    res.status(400).json({ error: "Invalid offerId filter" });
    return;
  }

  if (statusParam && !taskStatusEnum.safeParse(statusParam).success) {
    res.status(400).json({ error: "Invalid task status filter" });
    return;
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (user.role === "CANDIDATE") {
    params.push(user.id);
    conditions.push(`t.candidate_id = $${params.length}`);
    conditions.push(`o.status <> 'draft'`);
  } else if (user.role === "HR") {
    if (!user.companyId) {
      res.status(403).json({ error: "HR account is not linked to a company" });
      return;
    }
    params.push(user.companyId);
    conditions.push(`j.company_id = $${params.length}`);
  }

  if (offerIdParam) {
    params.push(offerIdParam);
    conditions.push(`t.offer_id = $${params.length}`);
  }

  if (statusParam) {
    params.push(statusParam);
    conditions.push(`t.status = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const result = await pool.query<OnboardingJoinRow>(
      `${TASK_SELECT_SQL} ${whereClause} ORDER BY t.created_at ASC`,
      params
    );
    res.json({ tasks: result.rows.map(formatTask) });
  } catch (err) {
    console.error("Error listing onboarding tasks:", err);
    res.status(500).json({ error: "Failed to load onboarding tasks" });
  }
});

/**
 * POST /api/onboarding
 * Creates an onboarding task for an offer (HR/ADMIN only).
 */
router.post(
  "/",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid onboarding task payload",
      });
      return;
    }

    const { offerId, title, description, dueDate } = parsed.data;
    const user = req.user!;

    try {
      const offerRes = await pool.query<{
        id: string;
        candidate_id: string;
        company_id: string;
      }>(
        `SELECT o.id, a.candidate_id, j.company_id
         FROM offer_records o
         INNER JOIN applications a ON a.id = o.application_id
         INNER JOIN jobs j ON j.id = a.job_id
         WHERE o.id = $1`,
        [offerId]
      );
      const offer = offerRes.rows[0];
      if (!offer) {
        res.status(404).json({ error: "Offer not found" });
        return;
      }

      if (user.role === "HR" && offer.company_id !== user.companyId) {
        res.status(403).json({ error: "Forbidden: offer belongs to another company" });
        return;
      }

      const insertRes = await pool.query<{ id: string }>(
        `INSERT INTO onboarding_tasks (
           offer_id,
           candidate_id,
           assigned_by,
           title,
           description,
           due_date,
           status
         )
         VALUES ($1, $2, $3, $4, $5, $6, 'pending')
         RETURNING id`,
        [
          offer.id,
          offer.candidate_id,
          user.id,
          title,
          description || null,
          dueDate || null,
        ]
      );

      const fullRes = await pool.query<OnboardingJoinRow>(
        `${TASK_SELECT_SQL} WHERE t.id = $1`,
        [insertRes.rows[0].id]
      );
      res.status(201).json({ task: formatTask(fullRes.rows[0]) });
    } catch (err) {
      console.error("Error creating onboarding task:", err);
      res.status(500).json({ error: "Failed to create onboarding task" });
    }
  }
);

/**
 * PATCH /api/onboarding/:id
 * Updates an onboarding task (candidate can update status; HR/ADMIN can update all fields).
 */
router.patch("/:id", authenticate, async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: idParsed.error.issues[0]?.message ?? "Invalid ID" });
    return;
  }

  const bodyParsed = updateTaskSchema.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({
      error: bodyParsed.error.issues[0]?.message ?? "Invalid update payload",
    });
    return;
  }

  const user = req.user!;
  const updates = bodyParsed.data;

  try {
    const existingRes = await pool.query<{
      id: string;
      candidate_id: string;
      company_id: string;
      offer_status: string;
      status: OnboardingTaskStatus;
    }>(
      `SELECT t.id, t.candidate_id, j.company_id, o.status AS offer_status, t.status
       FROM onboarding_tasks t
       INNER JOIN offer_records o ON o.id = t.offer_id
       INNER JOIN applications a ON a.id = o.application_id
       INNER JOIN jobs j ON j.id = a.job_id
       WHERE t.id = $1`,
      [idParsed.data]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      res.status(404).json({ error: "Onboarding task not found" });
      return;
    }

    if (user.role === "CANDIDATE") {
      if (existing.candidate_id !== user.id || existing.offer_status === "draft") {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      if (
        updates.title !== undefined ||
        updates.description !== undefined ||
        updates.dueDate !== undefined
      ) {
        res.status(403).json({ error: "Candidates can only update task status" });
        return;
      }
    } else if (user.role === "HR" && existing.company_id !== user.companyId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const setClauses: string[] = ["updated_at = NOW()"];
    const params: unknown[] = [existing.id];

    if (updates.title !== undefined) {
      params.push(updates.title);
      setClauses.push(`title = $${params.length}`);
    }
    if (updates.description !== undefined) {
      params.push(updates.description || null);
      setClauses.push(`description = $${params.length}`);
    }
    if (updates.dueDate !== undefined) {
      params.push(updates.dueDate || null);
      setClauses.push(`due_date = $${params.length}`);
    }
    if (updates.status !== undefined) {
      params.push(updates.status);
      setClauses.push(`status = $${params.length}`);
      setClauses.push(
        updates.status === "completed"
          ? "completed_at = NOW()"
          : "completed_at = NULL"
      );
    }

    await pool.query(
      `UPDATE onboarding_tasks SET ${setClauses.join(", ")} WHERE id = $1`,
      params
    );

    const fullRes = await pool.query<OnboardingJoinRow>(
      `${TASK_SELECT_SQL} WHERE t.id = $1`,
      [existing.id]
    );
    res.json({ task: formatTask(fullRes.rows[0]) });
  } catch (err) {
    console.error("Error updating onboarding task:", err);
    res.status(500).json({ error: "Failed to update onboarding task" });
  }
});

export default router;
