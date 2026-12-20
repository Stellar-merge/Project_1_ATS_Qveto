import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from "../middleware/auth.js";

const router = Router();

const uuidSchema = z.string().uuid("Invalid job ID");
const employmentTypeEnum = z.enum([
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERNSHIP",
]);
const jobStatusEnum = z.enum(["draft", "published", "closed", "archived"]);

const createJobSchema = z
  .object({
    companyId: z.string().uuid("Invalid company ID").optional(),
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
    department: z.string().trim().max(120).optional().nullable(),
    location: z.string().trim().max(160).optional().nullable(),
    employmentType: employmentTypeEnum.default("FULL_TIME"),
    status: z.enum(["draft", "published"]).default("draft"),
    salaryMin: z.number().int().min(0).optional().nullable(),
    salaryMax: z.number().int().min(0).optional().nullable(),
    currency: z
      .string()
      .trim()
      .length(3, "Currency must be a 3-letter ISO code")
      .transform((val) => val.toUpperCase())
      .default("USD"),
    description: z.string().trim().min(20, "Description must be at least 20 characters"),
    requirements: z.array(z.string().trim().min(1)).default([]),
  })
  .refine(
    (data) =>
      data.salaryMin == null ||
      data.salaryMax == null ||
      data.salaryMax >= data.salaryMin,
    {
      message: "salaryMax must be greater than or equal to salaryMin",
      path: ["salaryMax"],
    }
  );

const updateJobSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    department: z.string().trim().max(120).optional().nullable(),
    location: z.string().trim().max(160).optional().nullable(),
    employmentType: employmentTypeEnum.optional(),
    salaryMin: z.number().int().min(0).optional().nullable(),
    salaryMax: z.number().int().min(0).optional().nullable(),
    currency: z
      .string()
      .trim()
      .length(3)
      .transform((val) => val.toUpperCase())
      .optional(),
    description: z.string().trim().min(20).optional(),
    requirements: z.array(z.string().trim().min(1)).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const updateStatusSchema = z.object({
  status: jobStatusEnum,
});

const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ["draft", "published", "archived"],
  published: ["published", "closed", "archived"],
  closed: ["closed", "published", "archived"],
  archived: ["archived"],
};

interface JobRow {
  id: string;
  company_id: string;
  company_name: string;
  company_slug: string;
  created_by: string;
  title: string;
  department: string | null;
  location: string | null;
  employment_type: string;
  status: string;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  description: string;
  requirements: string[];
  published_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

function formatJob(row: JobRow) {
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: row.company_name,
    companySlug: row.company_slug,
    createdBy: row.created_by,
    title: row.title,
    department: row.department,
    location: row.location,
    employmentType: row.employment_type,
    status: row.status,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    currency: row.currency,
    description: row.description,
    requirements: row.requirements,
    publishedAt: row.published_at,
    closedAt: row.closed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/jobs
 * Public/Candidate: returns published jobs only.
 * HR: returns own company jobs (all statuses) + published jobs (or own company only when scope=manage).
 * Admin: returns all jobs across all statuses.
 */
router.get("/", optionalAuthenticate, async (req, res) => {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";
  const employmentType =
    typeof req.query.employmentType === "string"
      ? req.query.employmentType.trim()
      : "";
  const location =
    typeof req.query.location === "string" ? req.query.location.trim() : "";
  const department =
    typeof req.query.department === "string" ? req.query.department.trim() : "";
  const requestedStatus =
    typeof req.query.status === "string" ? req.query.status.trim() : "";
  const scope =
    typeof req.query.scope === "string" ? req.query.scope.trim() : "";

  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10)
  );
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: unknown[] = [];

  const pushParam = (val: unknown) => {
    params.push(val);
    return `$${params.length}`;
  };

  const role = req.user?.role;
  if (role === "ADMIN") {
    if (requestedStatus && jobStatusEnum.safeParse(requestedStatus).success) {
      conditions.push(`j.status = ${pushParam(requestedStatus)}`);
    }
  } else if (role === "HR") {
    if (scope === "manage") {
      if (!req.user?.companyId) {
        res.json({
          jobs: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        });
        return;
      }
      conditions.push(`j.company_id = ${pushParam(req.user.companyId)}`);
      if (requestedStatus && jobStatusEnum.safeParse(requestedStatus).success) {
        conditions.push(`j.status = ${pushParam(requestedStatus)}`);
      }
    } else if (requestedStatus && jobStatusEnum.safeParse(requestedStatus).success) {
      if (requestedStatus === "published") {
        conditions.push(`j.status = 'published'`);
      } else if (req.user?.companyId) {
        conditions.push(
          `(j.company_id = ${pushParam(req.user.companyId)} AND j.status = ${pushParam(requestedStatus)})`
        );
      } else {
        conditions.push("1 = 0");
      }
    } else if (req.user?.companyId) {
      conditions.push(
        `(j.status = 'published' OR j.company_id = ${pushParam(req.user.companyId)})`
      );
    } else {
      conditions.push(`j.status = 'published'`);
    }
  } else {
    // Public or CANDIDATE
    conditions.push(`j.status = 'published'`);
  }

  if (search) {
    const p = pushParam(`%${search}%`);
    conditions.push(
      `(j.title ILIKE ${p} OR j.description ILIKE ${p} OR COALESCE(j.department, '') ILIKE ${p} OR COALESCE(j.location, '') ILIKE ${p} OR c.name ILIKE ${p})`
    );
  }

  if (employmentType && employmentTypeEnum.safeParse(employmentType).success) {
    conditions.push(`j.employment_type = ${pushParam(employmentType)}`);
  }

  if (location) {
    conditions.push(`j.location ILIKE ${pushParam(`%${location}%`)}`);
  }

  if (department) {
    conditions.push(`j.department ILIKE ${pushParam(`%${department}%`)}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM jobs j
      JOIN companies c ON c.id = j.company_id
      ${whereClause}
    `;
    const countResult = await pool.query<{ total: number }>(countQuery, params);
    const total = countResult.rows[0]?.total ?? 0;

    const listParams = [...params, limit, offset];
    const limitParam = `$${listParams.length - 1}`;
    const offsetParam = `$${listParams.length}`;

    const listQuery = `
      SELECT
        j.*,
        c.name AS company_name,
        c.slug AS company_slug
      FROM jobs j
      JOIN companies c ON c.id = j.company_id
      ${whereClause}
      ORDER BY COALESCE(j.published_at, j.created_at) DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}
    `;

    const listResult = await pool.query<JobRow>(listQuery, listParams);

    res.json({
      jobs: listResult.rows.map(formatJob),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("List jobs error:", err);
    res.status(500).json({ error: "Failed to fetch jobs" });
  }
});

/**
 * GET /api/jobs/:id
 */
router.get("/:id", optionalAuthenticate, async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  try {
    const result = await pool.query<JobRow>(
      `SELECT j.*, c.name AS company_name, c.slug AS company_slug
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       WHERE j.id = $1`,
      [idParsed.data]
    );

    const job = result.rows[0];
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    if (job.status !== "published") {
      const role = req.user?.role;
      const isAdmin = role === "ADMIN";
      const isOwnerHr = role === "HR" && req.user?.companyId === job.company_id;

      if (!isAdmin && !isOwnerHr) {
        res.status(role === "HR" ? 403 : 404).json({
          error:
            role === "HR"
              ? "Forbidden: cannot view unpublished job from another company"
              : "Job not found",
        });
        return;
      }
    }

    res.json({ job: formatJob(job) });
  } catch (err) {
    console.error("Get job error:", err);
    res.status(500).json({ error: "Failed to fetch job" });
  }
});

/**
 * POST /api/jobs
 * HR (own company) or ADMIN only.
 */
router.post("/", authenticate, requireRole(["HR", "ADMIN"]), async (req, res) => {
  const parsed = createJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid job payload",
    });
    return;
  }

  const data = parsed.data;
  const user = req.user!;

  let targetCompanyId = user.companyId;
  if (user.role === "ADMIN" && data.companyId) {
    targetCompanyId = data.companyId;
  } else if (
    user.role === "HR" &&
    data.companyId &&
    data.companyId !== user.companyId
  ) {
    res.status(403).json({
      error: "Forbidden: HR users can only create jobs for their own company",
    });
    return;
  }

  if (!targetCompanyId) {
    res.status(400).json({
      error: "A valid companyId is required to create a job",
    });
    return;
  }

  try {
    const companyCheck = await pool.query(
      "SELECT id FROM companies WHERE id = $1",
      [targetCompanyId]
    );
    if (companyCheck.rows.length === 0) {
      res.status(404).json({ error: "Company not found" });
      return;
    }

    const publishedAt = data.status === "published" ? new Date().toISOString() : null;

    const insertResult = await pool.query<{ id: string }>(
      `INSERT INTO jobs (
        company_id, created_by, title, department, location,
        employment_type, status, salary_min, salary_max, currency,
        description, requirements, published_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id`,
      [
        targetCompanyId,
        user.id,
        data.title,
        data.department ?? null,
        data.location ?? null,
        data.employmentType,
        data.status,
        data.salaryMin ?? null,
        data.salaryMax ?? null,
        data.currency,
        data.description,
        data.requirements,
        publishedAt,
      ]
    );

    const createdId = insertResult.rows[0].id;
    const jobResult = await pool.query<JobRow>(
      `SELECT j.*, c.name AS company_name, c.slug AS company_slug
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       WHERE j.id = $1`,
      [createdId]
    );

    res.status(201).json({ job: formatJob(jobResult.rows[0]) });
  } catch (err) {
    console.error("Create job error:", err);
    res.status(500).json({ error: "Failed to create job" });
  }
});

/**
 * PATCH /api/jobs/:id
 * HR (own company) or ADMIN only.
 */
router.patch("/:id", authenticate, requireRole(["HR", "ADMIN"]), async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const parsed = updateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid job update payload",
    });
    return;
  }

  try {
    const existingRes = await pool.query<JobRow>(
      `SELECT j.*, c.name AS company_name, c.slug AS company_slug
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       WHERE j.id = $1`,
      [idParsed.data]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    if (
      req.user!.role === "HR" &&
      existing.company_id !== req.user!.companyId
    ) {
      res.status(403).json({
        error: "Forbidden: cannot edit jobs belonging to another company",
      });
      return;
    }

    const updates = parsed.data;
    const effectiveMin =
      updates.salaryMin !== undefined ? updates.salaryMin : existing.salary_min;
    const effectiveMax =
      updates.salaryMax !== undefined ? updates.salaryMax : existing.salary_max;

    if (
      effectiveMin != null &&
      effectiveMax != null &&
      effectiveMax < effectiveMin
    ) {
      res.status(400).json({
        error: "salaryMax must be greater than or equal to salaryMin",
      });
      return;
    }

    const setClauses: string[] = [];
    const values: unknown[] = [];
    const addUpdate = (column: string, value: unknown) => {
      values.push(value);
      setClauses.push(`${column} = $${values.length}`);
    };

    if (updates.title !== undefined) addUpdate("title", updates.title);
    if (updates.department !== undefined) addUpdate("department", updates.department);
    if (updates.location !== undefined) addUpdate("location", updates.location);
    if (updates.employmentType !== undefined)
      addUpdate("employment_type", updates.employmentType);
    if (updates.salaryMin !== undefined) addUpdate("salary_min", updates.salaryMin);
    if (updates.salaryMax !== undefined) addUpdate("salary_max", updates.salaryMax);
    if (updates.currency !== undefined) addUpdate("currency", updates.currency);
    if (updates.description !== undefined) addUpdate("description", updates.description);
    if (updates.requirements !== undefined)
      addUpdate("requirements", updates.requirements);

    setClauses.push("updated_at = NOW()");
    values.push(idParsed.data);

    await pool.query(
      `UPDATE jobs SET ${setClauses.join(", ")} WHERE id = $${values.length}`,
      values
    );

    const updatedRes = await pool.query<JobRow>(
      `SELECT j.*, c.name AS company_name, c.slug AS company_slug
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       WHERE j.id = $1`,
      [idParsed.data]
    );

    res.json({ job: formatJob(updatedRes.rows[0]) });
  } catch (err) {
    console.error("Update job error:", err);
    res.status(500).json({ error: "Failed to update job" });
  }
});

/**
 * PATCH /api/jobs/:id/status
 * Transitions job status: draft -> published -> closed -> archived.
 */
router.patch(
  "/:id/status",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const idParsed = uuidSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: "Invalid job ID" });
      return;
    }

    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid status",
      });
      return;
    }

    const nextStatus = parsed.data.status;

    try {
      const existingRes = await pool.query<JobRow>(
        `SELECT j.*, c.name AS company_name, c.slug AS company_slug
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         WHERE j.id = $1`,
        [idParsed.data]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        res.status(404).json({ error: "Job not found" });
        return;
      }

      if (
        req.user!.role === "HR" &&
        existing.company_id !== req.user!.companyId
      ) {
        res.status(403).json({
          error: "Forbidden: cannot change status of another company's job",
        });
        return;
      }

      const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        res.status(400).json({
          error: `Invalid status transition from '${existing.status}' to '${nextStatus}'`,
        });
        return;
      }

      const publishedAt =
        nextStatus === "published" && !existing.published_at
          ? new Date().toISOString()
          : existing.published_at;
      const closedAt =
        nextStatus === "closed"
          ? new Date().toISOString()
          : nextStatus === "published"
          ? null
          : existing.closed_at;

      await pool.query(
        `UPDATE jobs
         SET status = $1, published_at = $2, closed_at = $3, updated_at = NOW()
         WHERE id = $4`,
        [nextStatus, publishedAt, closedAt, idParsed.data]
      );

      const updatedRes = await pool.query<JobRow>(
        `SELECT j.*, c.name AS company_name, c.slug AS company_slug
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         WHERE j.id = $1`,
        [idParsed.data]
      );

      res.json({ job: formatJob(updatedRes.rows[0]) });
    } catch (err) {
      console.error("Update job status error:", err);
      res.status(500).json({ error: "Failed to update job status" });
    }
  }
);

export default router;
