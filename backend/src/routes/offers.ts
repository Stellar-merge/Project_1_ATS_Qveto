import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

const uuidSchema = z.string().uuid("Invalid offer ID");
const offerStatusEnum = z.enum(["draft", "issued", "accepted", "declined"]);
type OfferStatus = z.infer<typeof offerStatusEnum>;

const createOfferSchema = z.object({
  applicationId: z.string().uuid("Valid application ID is required"),
  templateName: z.string().trim().min(1, "Template is required").max(64),
  salaryAmount: z.number().finite().min(0, "Salary must be non-negative"),
  currency: z.string().trim().min(3).max(8).default("USD"),
  startDate: z.string().trim().optional().nullable(),
  expiresAt: z.string().trim().optional().nullable(),
  letterBody: z.string().trim().min(10, "Offer letter body is required").max(20000),
});

const updateOfferStatusSchema = z.object({
  status: offerStatusEnum,
});

interface OfferJoinRow {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string;
  company_id: string;
  company_name: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  issued_by: string | null;
  issued_by_name: string | null;
  template_name: string;
  salary_amount: string | number;
  currency: string;
  start_date: string | null;
  expires_at: string | null;
  letter_body: string;
  status: OfferStatus;
  issued_at: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

const OFFER_SELECT_SQL = `
  SELECT
    o.id,
    o.application_id,
    j.id AS job_id,
    j.title AS job_title,
    c.id AS company_id,
    c.name AS company_name,
    a.candidate_id,
    cand.full_name AS candidate_name,
    cand.email AS candidate_email,
    o.issued_by,
    issuer.full_name AS issued_by_name,
    o.template_name,
    o.salary_amount,
    o.currency,
    o.start_date::text AS start_date,
    o.expires_at::text AS expires_at,
    o.letter_body,
    o.status,
    o.issued_at,
    o.responded_at,
    o.created_at,
    o.updated_at
  FROM offer_records o
  INNER JOIN applications a ON a.id = o.application_id
  INNER JOIN jobs j ON j.id = a.job_id
  INNER JOIN companies c ON c.id = j.company_id
  INNER JOIN users cand ON cand.id = a.candidate_id
  LEFT JOIN users issuer ON issuer.id = o.issued_by
`;

function formatOffer(row: OfferJoinRow) {
  return {
    id: row.id,
    applicationId: row.application_id,
    jobId: row.job_id,
    jobTitle: row.job_title,
    companyId: row.company_id,
    companyName: row.company_name,
    candidateId: row.candidate_id,
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    issuedBy: row.issued_by ?? "",
    issuedByName: row.issued_by_name,
    templateName: row.template_name,
    salaryAmount: Number(row.salary_amount),
    currency: row.currency,
    startDate: row.start_date,
    expiresAt: row.expires_at,
    letterBody: row.letter_body,
    status: row.status,
    issuedAt: row.issued_at,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/offers
 * Lists offers scoped to the authenticated user's role.
 */
router.get("/", authenticate, async (req, res) => {
  const user = req.user!;
  const statusParam =
    typeof req.query.status === "string" ? req.query.status.trim() : "";
  const searchParam =
    typeof req.query.search === "string" ? req.query.search.trim() : "";

  if (statusParam && !offerStatusEnum.safeParse(statusParam).success) {
    res.status(400).json({ error: "Invalid offer status filter" });
    return;
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (user.role === "CANDIDATE") {
    params.push(user.id);
    conditions.push(`a.candidate_id = $${params.length}`);
    conditions.push(`o.status <> 'draft'`);
  } else if (user.role === "HR") {
    if (!user.companyId) {
      res.status(403).json({ error: "HR account is not linked to a company" });
      return;
    }
    params.push(user.companyId);
    conditions.push(`j.company_id = $${params.length}`);
  }

  if (statusParam) {
    params.push(statusParam);
    conditions.push(`o.status = $${params.length}`);
  }

  if (searchParam) {
    params.push(`%${searchParam}%`);
    const idx = params.length;
    conditions.push(
      `(cand.full_name ILIKE $${idx} OR cand.email ILIKE $${idx} OR j.title ILIKE $${idx} OR c.name ILIKE $${idx})`
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const result = await pool.query<OfferJoinRow>(
      `${OFFER_SELECT_SQL} ${whereClause} ORDER BY o.created_at DESC`,
      params
    );
    res.json({ offers: result.rows.map(formatOffer) });
  } catch (err) {
    console.error("Error listing offers:", err);
    res.status(500).json({ error: "Failed to load offers" });
  }
});

/**
 * GET /api/offers/:id
 * Fetches a single offer with strict RBAC and ownership checks.
 */
router.get("/:id", authenticate, async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: idParsed.error.issues[0]?.message ?? "Invalid ID" });
    return;
  }

  try {
    const result = await pool.query<OfferJoinRow>(
      `${OFFER_SELECT_SQL} WHERE o.id = $1`,
      [idParsed.data]
    );
    const row = result.rows[0];
    if (!row) {
      res.status(404).json({ error: "Offer not found" });
      return;
    }

    const user = req.user!;
    if (user.role === "CANDIDATE") {
      if (row.candidate_id !== user.id || row.status === "draft") {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    } else if (user.role === "HR" && row.company_id !== user.companyId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    res.json({ offer: formatOffer(row) });
  } catch (err) {
    console.error("Error fetching offer:", err);
    res.status(500).json({ error: "Failed to load offer" });
  }
});

/**
 * POST /api/offers
 * Creates a draft offer letter for an application (HR/ADMIN only).
 */
router.post(
  "/",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const parsed = createOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid offer payload",
      });
      return;
    }

    const {
      applicationId,
      templateName,
      salaryAmount,
      currency,
      startDate,
      expiresAt,
      letterBody,
    } = parsed.data;
    const user = req.user!;

    try {
      const appRes = await pool.query<{ id: string; company_id: string }>(
        `SELECT a.id, j.company_id
         FROM applications a
         INNER JOIN jobs j ON j.id = a.job_id
         WHERE a.id = $1`,
        [applicationId]
      );
      const application = appRes.rows[0];
      if (!application) {
        res.status(404).json({ error: "Application not found" });
        return;
      }

      if (user.role === "HR" && application.company_id !== user.companyId) {
        res.status(403).json({ error: "Forbidden: application belongs to another company" });
        return;
      }

      const insertRes = await pool.query<{ id: string }>(
        `INSERT INTO offer_records (
           application_id,
           issued_by,
           template_name,
           salary_amount,
           currency,
           start_date,
           expires_at,
           letter_body,
           status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'draft')
         RETURNING id`,
        [
          applicationId,
          user.id,
          templateName,
          salaryAmount,
          currency.toUpperCase(),
          startDate || null,
          expiresAt || null,
          letterBody,
        ]
      );

      const fullRes = await pool.query<OfferJoinRow>(
        `${OFFER_SELECT_SQL} WHERE o.id = $1`,
        [insertRes.rows[0].id]
      );

      res.status(201).json({ offer: formatOffer(fullRes.rows[0]) });
    } catch (err) {
      console.error("Error creating offer:", err);
      res.status(500).json({ error: "Failed to create offer" });
    }
  }
);

/**
 * PATCH /api/offers/:id/status
 * Enforces offer lifecycle transitions: draft -> issued -> accepted | declined.
 */
router.patch("/:id/status", authenticate, async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: idParsed.error.issues[0]?.message ?? "Invalid ID" });
    return;
  }

  const bodyParsed = updateOfferStatusSchema.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({
      error: bodyParsed.error.issues[0]?.message ?? "Invalid status payload",
    });
    return;
  }

  const nextStatus = bodyParsed.data.status;
  const user = req.user!;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingRes = await client.query<{
      id: string;
      status: OfferStatus;
      application_id: string;
      application_stage: string;
      candidate_id: string;
      company_id: string;
    }>(
      `SELECT o.id, o.status, o.application_id, a.stage AS application_stage,
              a.candidate_id, j.company_id
       FROM offer_records o
       INNER JOIN applications a ON a.id = o.application_id
       INNER JOIN jobs j ON j.id = a.job_id
       WHERE o.id = $1
       FOR UPDATE`,
      [idParsed.data]
    );

    const existing = existingRes.rows[0];
    if (!existing) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Offer not found" });
      return;
    }

    if (nextStatus === "issued") {
      if (user.role !== "HR" && user.role !== "ADMIN") {
        await client.query("ROLLBACK");
        res.status(403).json({ error: "Only HR or Admin can issue offers" });
        return;
      }
      if (user.role === "HR" && existing.company_id !== user.companyId) {
        await client.query("ROLLBACK");
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      if (existing.status !== "draft") {
        await client.query("ROLLBACK");
        res.status(400).json({ error: "Only draft offers can be issued" });
        return;
      }

      await client.query(
        `UPDATE offer_records
         SET status = 'issued',
             issued_by = COALESCE(issued_by, $2),
             issued_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [existing.id, user.id]
      );

      if (existing.application_stage === "Selected") {
        await client.query(
          `UPDATE applications SET stage = 'Offered', updated_at = NOW() WHERE id = $1`,
          [existing.application_id]
        );
        await client.query(
          `INSERT INTO application_stage_history (application_id, changed_by, from_stage, to_stage, notes)
           VALUES ($1, $2, 'Selected', 'Offered', 'Offer letter issued')`,
          [existing.application_id, user.id]
        );
      }
    } else if (nextStatus === "accepted" || nextStatus === "declined") {
      if (user.role === "CANDIDATE") {
        if (existing.candidate_id !== user.id) {
          await client.query("ROLLBACK");
          res.status(403).json({ error: "Forbidden" });
          return;
        }
      } else if (user.role !== "ADMIN") {
        await client.query("ROLLBACK");
        res.status(403).json({ error: "Only the candidate can respond to an offer" });
        return;
      }

      if (existing.status !== "issued") {
        await client.query("ROLLBACK");
        res.status(400).json({ error: "Only issued offers can be accepted or declined" });
        return;
      }

      await client.query(
        `UPDATE offer_records
         SET status = $2,
             responded_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [existing.id, nextStatus]
      );
    } else {
      await client.query("ROLLBACK");
      res.status(400).json({
        error: `Invalid transition from '${existing.status}' to '${nextStatus}'`,
      });
      return;
    }

    await client.query("COMMIT");

    const updatedRes = await pool.query<OfferJoinRow>(
      `${OFFER_SELECT_SQL} WHERE o.id = $1`,
      [existing.id]
    );
    res.json({ offer: formatOffer(updatedRes.rows[0]) });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error updating offer status:", err);
    res.status(500).json({ error: "Failed to update offer status" });
  } finally {
    client.release();
  }
});

export default router;
