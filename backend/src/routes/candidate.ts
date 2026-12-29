import { Router } from "express";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  CandidateProfile,
  ResumeMetadata,
  type ICandidateProfile,
  type IResumeMetadata,
} from "../models/index.js";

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

function formatProfile(doc: ICandidateProfile) {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    headline: doc.headline ?? "",
    location: doc.location ?? "",
    yearsExperience: doc.experienceYears ?? 0,
    skills: doc.skills ?? [],
    portfolioUrl: doc.portfolioUrl ?? "",
    summary: doc.summary ?? "",
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function formatResume(doc: IResumeMetadata) {
  return {
    id: String(doc._id),
    candidateId: String(doc.userId),
    originalFilename: doc.fileName,
    mimeType: doc.fileType,
    fileSizeBytes: doc.fileSize,
    checksumSha256: doc.checksumSha256 ?? "",
    uploadedAt: doc.uploadedAt.toISOString(),
  };
}

/**
 * GET /api/candidate/profile
 */
router.get(
  "/profile",
  authenticate,
  requireRole(["CANDIDATE"]),
  async (req, res) => {
    try {
      await connectMongo();
      let profile = await CandidateProfile.findOne({ userId: req.user!.id });
      if (!profile) {
        profile = await CandidateProfile.create({ userId: req.user!.id });
      }

      const resumes = await ResumeMetadata.find({ userId: req.user!.id }).sort({
        uploadedAt: -1,
      });

      res.json({
        profile: formatProfile(profile),
        resumes: resumes.map(formatResume),
      });
    } catch (err) {
      console.error("Get candidate profile error:", err);
      res.status(500).json({ error: "Failed to load candidate profile" });
    }
  }
);

/**
 * PUT /api/candidate/profile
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

    const data = parsed.data;
    const normalizedSkills = Array.from(
      new Set(data.skills.map((s) => s.trim()).filter(Boolean))
    );

    try {
      await connectMongo();
      const profile = await CandidateProfile.findOneAndUpdate(
        { userId: req.user!.id },
        {
          $set: {
            headline: data.headline || undefined,
            location: data.location || undefined,
            experienceYears: data.yearsExperience,
            skills: normalizedSkills,
            portfolioUrl: data.portfolioUrl || undefined,
            summary: data.summary || undefined,
          },
          $setOnInsert: { userId: req.user!.id },
        },
        { new: true, upsert: true }
      );

      const resumes = await ResumeMetadata.find({ userId: req.user!.id }).sort({
        uploadedAt: -1,
      });

      res.json({
        profile: formatProfile(profile),
        resumes: resumes.map(formatResume),
      });
    } catch (err) {
      console.error("Update candidate profile error:", err);
      res.status(500).json({ error: "Failed to update candidate profile" });
    }
  }
);

export default router;
