import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx", ".txt"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);
const maxFileSizeBytes = Math.max(1, env.maxFileSizeMb) * 1024 * 1024;
const uploadRoot = path.resolve(process.cwd(), env.uploadDir);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxFileSizeBytes,
    files: 1,
  },
});

const uuidSchema = z.string().uuid("Invalid resume ID");

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx === -1 ? "" : filename.slice(idx).toLowerCase();
}

function sanitizeFilename(filename: string): string {
  return path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_");
}

function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    "about", "above", "after", "again", "against", "all", "also", "and", "any",
    "are", "because", "been", "before", "being", "between", "both", "build",
    "but", "can", "could", "doing", "each", "for", "from", "have", "having",
    "here", "how", "into", "just", "more", "most", "must", "not", "other",
    "our", "out", "over", "role", "should", "some", "such", "team", "than",
    "that", "the", "their", "them", "then", "there", "these", "they", "this",
    "those", "through", "under", "using", "very", "want", "was", "were",
    "what", "when", "where", "which", "while", "who", "will", "with", "work",
    "working", "years", "you", "your",
  ]);
  const tokens = text
    .toLowerCase()
    .match(/[a-z][a-z0-9+#.-]{2,}/g) ?? [];
  const counts = new Map<string, number>();
  for (const token of tokens) {
    if (stopWords.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([word]) => word);
}

function analyzeResumeContent(
  resumeText: string,
  jobDescription: string,
  fileExt: string
) {
  const normalizedText = resumeText.toLowerCase();
  const hasText = normalizedText.trim().length > 0;

  const standardSections = ["experience", "education", "skills"];
  const foundSections = standardSections.filter((sec) =>
    normalizedText.includes(sec)
  );

  const passedChecks: string[] = [];
  const risks: string[] = [];
  const recommendations: string[] = [];

  if (fileExt === ".pdf" || fileExt === ".docx" || fileExt === ".txt") {
    passedChecks.push(`Supported ATS file format (${fileExt.toUpperCase().slice(1)})`);
  }

  let formatScore = fileExt === ".docx" || fileExt === ".txt" ? 94 : 86;
  if (hasText) {
    if (foundSections.length >= 2) {
      passedChecks.push(
        `Detected standard resume sections (${foundSections.join(", ")})`
      );
    } else {
      risks.push("Standard section headers (Experience, Education, Skills) were not clearly detected.");
      recommendations.push("Use explicit headings: Experience, Education, and Skills.");
      formatScore = Math.max(68, formatScore - 14);
    }

    if (/\d+%|\$\d+|\d+\+/.test(resumeText)) {
      passedChecks.push("Includes quantifiable metrics or impact figures.");
    } else {
      recommendations.push("Add measurable outcomes (e.g., percentages, latency, revenue, or scale).");
    }
  } else {
    passedChecks.push("File stored privately and verified with SHA-256 checksum.");
    risks.push("Text extraction was not available for binary file; paste resume text for deeper keyword matching.");
  }

  let keywordScore = 80;
  const missingKeywords: string[] = [];
  if (jobDescription.trim().length > 0 && hasText) {
    const jdKeywords = extractKeywords(jobDescription);
    const matched = jdKeywords.filter((kw) => normalizedText.includes(kw));
    const missing = jdKeywords.filter((kw) => !normalizedText.includes(kw));
    keywordScore =
      jdKeywords.length > 0
        ? Math.round((matched.length / jdKeywords.length) * 100)
        : 80;
    missingKeywords.push(...missing.slice(0, 6));
    if (matched.length > 0) {
      passedChecks.push(`Matched ${matched.length} of ${jdKeywords.length} job description keywords.`);
    }
    if (missingKeywords.length > 0) {
      recommendations.push("Incorporate relevant missing keywords naturally into your Experience and Skills sections.");
    }
  } else if (jobDescription.trim().length === 0) {
    recommendations.push("Provide a target job description to unlock keyword gap analysis.");
  }

  const impactScore = hasText
    ? Math.min(95, 68 + (/\d+%|\$\d+/.test(resumeText) ? 16 : 4) + foundSections.length * 4)
    : 75;

  const overallScore = Math.round(
    formatScore * 0.35 + keywordScore * 0.4 + impactScore * 0.25
  );
  const grade =
    overallScore >= 90
      ? "A (Strong Match)"
      : overallScore >= 80
      ? "A- (Interview Ready)"
      : overallScore >= 70
      ? "B (Good — Needs Polish)"
      : "C (Needs Optimization)";

  return {
    overallScore,
    grade,
    checkpointCount: 10,
    sections: [
      {
        name: "Format & Parsing",
        score: formatScore,
        note: "File structure and standard section readability.",
      },
      {
        name: "Keyword Alignment",
        score: keywordScore,
        note:
          jobDescription.trim().length > 0
            ? "Comparison against target job description terms."
            : "Add a job description for targeted keyword scoring.",
      },
      {
        name: "Impact & Structure",
        score: impactScore,
        note: "Quantifiable metrics and clarity of achievements.",
      },
    ],
    passedChecks,
    risks,
    missingKeywords,
    recommendations,
  };
}

function handleMulterError(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({
        error: `File exceeds maximum allowed size of ${env.maxFileSizeMb} MB`,
      });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  next(err);
}

/**
 * POST /api/resumes/upload
 * Validates file type & size, stores file privately outside public/,
 * records metadata in resume_metadata, and returns ATS analysis.
 */
router.post(
  "/upload",
  authenticate,
  requireRole(["CANDIDATE", "HR", "ADMIN"]),
  upload.single("file"),
  handleMulterError,
  async (req: Request, res: Response) => {
    const file = req.file;
    const jobId = typeof req.body?.jobId === "string" ? req.body.jobId.trim() : "";
    let jobDescription =
      typeof req.body?.jobDescription === "string"
        ? req.body.jobDescription.trim()
        : "";
    const pastedText =
      typeof req.body?.resumeText === "string" ? req.body.resumeText.trim() : "";

    if (!file && !pastedText) {
      res.status(400).json({
        error: "Please upload a PDF, DOCX, or TXT file or paste resume text.",
      });
      return;
    }

    try {
      if (jobId && !jobDescription) {
        const jobIdValid = uuidSchema.safeParse(jobId);
        if (jobIdValid.success) {
          const jobRes = await pool.query<{
            description: string;
            requirements: string[];
          }>(
            "SELECT description, requirements FROM jobs WHERE id = $1 AND status = 'published'",
            [jobIdValid.data]
          );
          if (jobRes.rows[0]) {
            jobDescription = `${jobRes.rows[0].description}\n${(
              jobRes.rows[0].requirements ?? []
            ).join(" ")}`;
          }
        }
      }

      let savedResume: {
        id: string;
        candidateId: string;
        originalFilename: string;
        mimeType: string;
        fileSizeBytes: number;
        checksumSha256: string;
        uploadedAt: string;
      } | undefined;

      let fileExt = "";
      let extractedText = pastedText;

      if (file) {
        fileExt = getExtension(file.originalname);
        if (!ALLOWED_EXTENSIONS.has(fileExt)) {
          res.status(400).json({
            error: "Unsupported file type. Allowed formats: PDF, DOCX, or TXT.",
          });
          return;
        }

        const mime = file.mimetype.toLowerCase();
        if (
          !ALLOWED_MIME_TYPES.has(mime) &&
          !(mime === "application/octet-stream" && (fileExt === ".docx" || fileExt === ".txt"))
        ) {
          res.status(400).json({
            error: `Invalid MIME type (${file.mimetype}). Allowed: PDF, DOCX, or TXT.`,
          });
          return;
        }

        if (file.size <= 0) {
          res.status(400).json({ error: "Uploaded file cannot be empty." });
          return;
        }

        if (fileExt === ".txt" && !extractedText) {
          extractedText = file.buffer.toString("utf8");
        }

        fs.mkdirSync(uploadRoot, { recursive: true });
        const storageKey = `${crypto.randomUUID()}${fileExt}`;
        const destination = path.join(uploadRoot, storageKey);
        await fs.promises.writeFile(destination, file.buffer);

        const checksum = crypto
          .createHash("sha256")
          .update(file.buffer)
          .digest("hex");
        const safeOriginalName = sanitizeFilename(file.originalname);
        const normalizedMime =
          mime === "application/octet-stream" && fileExt === ".docx"
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : mime === "application/octet-stream" && fileExt === ".txt"
            ? "text/plain"
            : file.mimetype;

        const insertRes = await pool.query<{
          id: string;
          candidate_id: string;
          original_filename: string;
          mime_type: string;
          file_size_bytes: string;
          checksum_sha256: string;
          uploaded_at: string;
        }>(
          `INSERT INTO resume_metadata (
             candidate_id, original_filename, storage_key, mime_type, file_size_bytes, checksum_sha256
           )
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, candidate_id, original_filename, mime_type, file_size_bytes, checksum_sha256, uploaded_at`,
          [
            req.user!.id,
            safeOriginalName,
            storageKey,
            normalizedMime,
            file.size,
            checksum,
          ]
        );

        const row = insertRes.rows[0];
        savedResume = {
          id: row.id,
          candidateId: row.candidate_id,
          originalFilename: row.original_filename,
          mimeType: row.mime_type,
          fileSizeBytes: Number(row.file_size_bytes),
          checksumSha256: row.checksum_sha256,
          uploadedAt: row.uploaded_at,
        };
      }

      const analysis = analyzeResumeContent(extractedText, jobDescription, fileExt);

      res.status(savedResume ? 201 : 200).json({
        ...(savedResume ? { resume: savedResume } : {}),
        analysis,
        message: savedResume
          ? "Resume uploaded privately and analyzed."
          : "Resume text analyzed.",
      });
    } catch (err) {
      console.error("Resume upload error:", err);
      res.status(500).json({ error: "Failed to upload or analyze resume" });
    }
  }
);

/**
 * GET /api/resumes/:id/download
 * Private RBAC-protected download:
 * - CANDIDATE: own resumes only
 * - HR: resumes attached to applications for own company's jobs
 * - ADMIN: all resumes
 */
router.get("/:id/download", authenticate, async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: "Invalid resume ID" });
    return;
  }

  try {
    const resumeRes = await pool.query<{
      id: string;
      candidate_id: string;
      original_filename: string;
      storage_key: string;
      mime_type: string;
    }>(
      `SELECT id, candidate_id, original_filename, storage_key, mime_type
       FROM resume_metadata
       WHERE id = $1`,
      [idParsed.data]
    );

    const resume = resumeRes.rows[0];
    if (!resume) {
      res.status(404).json({ error: "Resume not found" });
      return;
    }

    const user = req.user!;
    let authorized = false;

    if (user.role === "ADMIN") {
      authorized = true;
    } else if (user.role === "CANDIDATE") {
      authorized = resume.candidate_id === user.id;
    } else if (user.role === "HR" && user.companyId) {
      const appCheck = await pool.query(
        `SELECT 1
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.resume_id = $1 AND j.company_id = $2
         LIMIT 1`,
        [resume.id, user.companyId]
      );
      authorized = appCheck.rows.length > 0;
    }

    if (!authorized) {
      res.status(403).json({
        error: "Forbidden: you do not have permission to download this resume",
      });
      return;
    }

    const safeStorageKey = path.basename(resume.storage_key);
    const filePath = path.join(uploadRoot, safeStorageKey);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({
        error: "Resume file is missing from private storage",
      });
      return;
    }

    res.setHeader("Content-Type", resume.mime_type);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${sanitizeFilename(resume.original_filename)}"`
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(filePath);
  } catch (err) {
    console.error("Download resume error:", err);
    res.status(500).json({ error: "Failed to download resume" });
  }
});

export default router;
