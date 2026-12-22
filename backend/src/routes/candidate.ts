import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

const updateProfileSchema = z.object({
  headline: z.string().trim().max(200).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  yearsExperience: z.number().int().min(0).max(70).default(0),
  skills: z.array(z.string().trim().min(1).max(60)).max(50).default([]),
  portfolioUrl: z
    .string()
    .trim()
    .max(255)
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "Portfolio URL must be a valid http(s) URL" }
    )
    .nullable()
    .optional(),
  summary: z.string().trim().max(3000).nullable().optional(),
});

interface ProfileRow {
  id: string;
  user_id: string;
  headline: string | null;
  location: string | null;
  years_experience: number;
  skills: string[];
  portfolio_url: string | null;
  summary: string | null;
  updated_at: string;
}

interface ResumeRow {
  id: string;
  candidate_id: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: string;
  checksum_sha256: string;
  uploaded_at: string;
}

function formatProfile(row: ProfileRow) {
  return {
    id: row.id,
    userId: row.user_id,
    headline: row.headline ?? "",
    location: row.location ?? "",
    yearsExperience: row.years_experience,
    skills: row.skills ?? [],
    portfolioUrl: row.portfolio_url ?? "",
    summary: row.summary ?? "",
    updatedAt: row.updated_at,
  };
}

function formatResume(row: ResumeRow) {
  return {
    id: row.id,
    candidateId: row.candidate_id,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes),
    checksumSha256: row.checksum_sha256,
    uploadedAt: row.uploaded_at,
  };
}

/**
 * GET /api/candidate/profile
 * Returns the authenticated candidate's profile and uploaded resume metadata.
 */
router.get(
  "/profile",
  authenticate,
  requireRole(["CANDIDATE"]),
  async (req, res) => {
    const userId = req.user!.id;

    try {
      let profileRes = await pool.query<ProfileRow>(
        `SELECT * FROM candidate_profiles WHERE user_id = $1`,
        [userId]
      );

      if (profileRes.rows.length === 0) {
        profileRes = await pool.query<ProfileRow>(
          `INSERT INTO candidate_profiles (user_id) VALUES ($1) RETURNING *`,
          [userId]
        );
      }

      const resumesRes = await pool.query<ResumeRow>(
        `SELECT id, candidate_id, original_filename, mime_type, file_size_bytes, checksum_sha256, uploaded_at
         FROM resume_metadata
         WHERE candidate_id = $1
         ORDER BY uploaded_at DESC`,
        [userId]
      );

      res.json({
        profile: formatProfile(profileRes.rows[0]),
        resumes: resumesRes.rows.map(formatResume),
      });
    } catch (err) {
      console.error("Get candidate profile error:", err);
      res.status(500).json({ error: "Failed to load candidate profile" });
    }
  }
);

/**
 * PUT /api/candidate/profile
 * Updates the authenticated candidate's profile.
 */
router.put(
  "/profile",
  authenticate,
  requireRole(["CANDIDATE"]),
  async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid profile data",
      });
      return;
    }

    const userId = req.user!.id;
    const data = parsed.data;
    const normalizedSkills = Array.from(
      new Set(data.skills.map((s) => s.trim()).filter(Boolean))
    );

    try {
      const upsertRes = await pool.query<ProfileRow>(
        `INSERT INTO candidate_profiles (
           user_id, headline, location, years_experience, skills, portfolio_url, summary
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET
           headline = EXCLUDED.headline,
           location = EXCLUDED.location,
           years_experience = EXCLUDED.years_experience,
           skills = EXCLUDED.skills,
           portfolio_url = EXCLUDED.portfolio_url,
           summary = EXCLUDED.summary,
           updated_at = NOW()
         RETURNING *`,
        [
          userId,
          data.headline || null,
          data.location || null,
          data.yearsExperience,
          normalizedSkills,
          data.portfolioUrl || null,
          data.summary || null,
        ]
      );

      const resumesRes = await pool.query<ResumeRow>(
        `SELECT id, candidate_id, original_filename, mime_type, file_size_bytes, checksum_sha256, uploaded_at
         FROM resume_metadata
         WHERE candidate_id = $1
         ORDER BY uploaded_at DESC`,
        [userId]
      );

      res.json({
        profile: formatProfile(upsertRes.rows[0]),
        resumes: resumesRes.rows.map(formatResume),
      });
    } catch (err) {
      console.error("Update candidate profile error:", err);
      res.status(500).json({ error: "Failed to update candidate profile" });
    }
  }
);

export default router;
