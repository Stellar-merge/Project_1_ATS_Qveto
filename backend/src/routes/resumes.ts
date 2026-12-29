import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router, type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { analyzeResumeWithGemini } from "../services/atsAnalyzer.js";
import { extractResumeText, ResumeParseError } from "../utils/resumeParser.js";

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

const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many ATS analysis requests. Please wait a few minutes and try again.",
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

function validateUploadedFile(file: Express.Multer.File): {
  fileExt: string;
  normalizedMime: string;
} | { error: string } {
  const fileExt = getExtension(file.originalname);
  if (!ALLOWED_EXTENSIONS.has(fileExt)) {
    return {
      error: "Unsupported file type. Allowed formats: PDF, DOCX, or TXT.",
    };
  }

  const mime = file.mimetype.toLowerCase();
  if (
    !ALLOWED_MIME_TYPES.has(mime) &&
    !(
      mime === "application/octet-stream" &&
      (fileExt === ".docx" || fileExt === ".txt")
    )
  ) {
    return {
      error: `Invalid MIME type (${file.mimetype}). Allowed: PDF, DOCX, or TXT.`,
    };
  }

  if (file.size <= 0) {
    return { error: "Uploaded file cannot be empty." };
  }

  const normalizedMime =
    mime === "application/octet-stream" && fileExt === ".docx"
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : mime === "application/octet-stream" && fileExt === ".txt"
      ? "text/plain"
      : file.mimetype;

  return { fileExt, normalizedMime };
}

async function resolveTargetJobDescription(
  jobId: string,
  explicitDescription: string
): Promise<string> {
  if (explicitDescription || !jobId) {
    return explicitDescription;
  }

  const jobIdValid = uuidSchema.safeParse(jobId);
  if (!jobIdValid.success) {
    return "";
  }

  try {
    const jobRes = await pool.query<{
      description: string;
      requirements: string[];
    }>(
      "SELECT description, requirements FROM jobs WHERE id = $1 AND status = 'published'",
      [jobIdValid.data]
    );
    if (!jobRes.rows[0]) {
      return "";
    }
    return `${jobRes.rows[0].description}\n${(
      jobRes.rows[0].requirements ?? []
    ).join(" ")}`.trim();
  } catch (err) {
    console.warn("Could not load job description from DB for ATS analysis:", err);
    return "";
  }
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
 * Shared ATS pipeline: validates file/text, extracts PDF/DOCX/TXT text,
 * optionally persists private file metadata, and scores via Gemini 2.5 Flash.
 */
async function handleResumePipeline(
  req: Request,
  res: Response,
  options: { persistFile: boolean }
): Promise<void> {
  const file = req.file;
  const jobId = typeof req.body?.jobId === "string" ? req.body.jobId.trim() : "";
  const explicitJd =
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

  let fileExt = "";
  let normalizedMime = "";
  if (file) {
    const check = validateUploadedFile(file);
    if ("error" in check) {
      res.status(400).json({ error: check.error });
      return;
    }
    fileExt = check.fileExt;
    normalizedMime = check.normalizedMime;
  }

  try {
    const parsed = await extractResumeText({
      buffer: file?.buffer,
      fileExt,
      pastedText,
    });

    const jobDescription = await resolveTargetJobDescription(jobId, explicitJd);

    let savedResume:
      | {
          id: string;
          candidateId: string;
          originalFilename: string;
          mimeType: string;
          fileSizeBytes: number;
          checksumSha256: string;
          uploadedAt: string;
        }
      | undefined;

    if (options.persistFile && file && req.user) {
      fs.mkdirSync(uploadRoot, { recursive: true });
      const storageKey = `${crypto.randomUUID()}${fileExt}`;
      const destination = path.join(uploadRoot, storageKey);
      await fs.promises.writeFile(destination, file.buffer);

      const checksum = crypto
        .createHash("sha256")
        .update(file.buffer)
        .digest("hex");
      const safeOriginalName = sanitizeFilename(file.originalname);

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
          req.user.id,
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

    const analysis = await analyzeResumeWithGemini({
      parsed,
      jobDescription,
      fileExt,
    });

    const providerLabel =
      analysis.provider === "gemini"
        ? `Analyzed with ${analysis.model ?? env.geminiModel}.`
        : "Analyzed with local ATS fallback.";

    res.status(savedResume ? 201 : 200).json({
      ...(savedResume ? { resume: savedResume } : {}),
      analysis,
      message: savedResume
        ? `Resume uploaded privately. ${providerLabel}`
        : providerLabel,
    });
  } catch (err) {
    if (err instanceof ResumeParseError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error("Resume pipeline error:", err);
    res.status(500).json({ error: "Failed to upload or analyze resume" });
  }
}

/**
 * POST /api/resumes/analyze
 * Public endpoint allowing any visitor (no auth required) to parse a resume
 * and receive ATS scoring via Gemini 2.5 Flash without persisting files.
 */
router.post(
  "/analyze",
  analyzeLimiter,
  upload.single("file"),
  handleMulterError,
  async (req: Request, res: Response) => {
    await handleResumePipeline(req, res, { persistFile: false });
  }
);

/**
 * POST /api/resumes/upload
 * Authenticated upload: validates file type & size, stores file privately
 * outside public/, records metadata in resume_metadata, and returns ATS analysis.
 */
router.post(
  "/upload",
  authenticate,
  requireRole(["CANDIDATE", "HR", "ADMIN"]),
  upload.single("file"),
  handleMulterError,
  async (req: Request, res: Response) => {
    await handleResumePipeline(req, res, { persistFile: true });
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
