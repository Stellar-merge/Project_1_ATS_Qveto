import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  Application,
  ApplicationStageHistory,
  CandidateProfile,
  Job,
  ResumeMetadata,
  type ICompany,
  type IJob,
  type IResumeMetadata,
} from "../models/index.js";
import { fetchStageHistoryByApplicationIds } from "../utils/pipeline.js";

const router = Router();

const createApplicationSchema = z.object({
  jobId: z.string().refine((v) => mongoose.isValidObjectId(v), "Valid job ID is required"),
  resumeId: z
    .string()
    .refine((v) => mongoose.isValidObjectId(v), "Invalid resume ID")
    .optional()
    .nullable(),
  coverNote: z.string().trim().max(3000, "Cover note is too long").optional().nullable(),
});

const EMP_TYPE_MAP: Record<string, string> = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACT",
  internship: "INTERNSHIP",
};

/**
 * POST /api/applications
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
    const userId = req.user!.id;

    try {
      await connectMongo();

      const job = await Job.findById(jobId).lean();
      if (!job) {
        res.status(404).json({ error: "Job not found" });
        return;
      }
      if (job.status !== "published") {
        res.status(400).json({
          error: "Applications are only accepted for published jobs",
        });
        return;
      }

      if (resumeId) {
        const resume = await ResumeMetadata.findById(resumeId).lean();
        if (!resume) {
          res.status(404).json({ error: "Selected resume was not found" });
          return;
        }
        if (String(resume.userId) !== userId) {
          res.status(403).json({
            error: "Forbidden: you can only attach your own resume",
          });
          return;
        }
      }

      const duplicate = await Application.findOne({ jobId, userId }).lean();
      if (duplicate) {
        res.status(409).json({
          error: "You have already submitted an application for this job",
        });
        return;
      }

      const profile = await CandidateProfile.findOne({ userId }).lean();

      const created = await Application.create({
        userId,
        candidateId: profile?._id,
        jobId,
        resumeId: resumeId ?? null,
        stage: "Applied",
        status: "submitted",
        coverLetter: coverNote || undefined,
      });

      await ApplicationStageHistory.create({
        applicationId: created._id,
        changedBy: userId,
        fromStage: null,
        toStage: "Applied",
        notes: "Application submitted",
      });

      const populated = await Application.findById(created._id)
        .populate<{ jobId: IJob & { companyId: ICompany } }>({
          path: "jobId",
          populate: { path: "companyId" },
        })
        .populate<{ resumeId: IResumeMetadata | null }>("resumeId")
        .lean();

      const historyMap = await fetchStageHistoryByApplicationIds([created._id]);
      const pJob = populated!.jobId;
      const pResume = populated!.resumeId;

      res.status(201).json({
        application: {
          id: String(populated!._id),
          jobId: String(pJob._id),
          jobTitle: pJob.title,
          jobLocation: pJob.location ?? null,
          jobEmploymentType: EMP_TYPE_MAP[pJob.employmentType] ?? "FULL_TIME",
          jobStatus: pJob.status,
          companyId: String(pJob.companyId?._id ?? pJob.companyId),
          companyName: pJob.companyId?.name ?? "Qveto Systems Inc.",
          candidateId: String(populated!.userId),
          resumeId: pResume ? String(pResume._id) : null,
          resumeFilename: pResume?.fileName ?? null,
          stage: populated!.stage,
          coverNote: populated!.coverLetter ?? null,
          appliedAt: populated!.appliedAt.toISOString(),
          updatedAt: populated!.updatedAt.toISOString(),
          stageHistory: historyMap.get(String(populated!._id)) ?? [],
        },
      });
    } catch (err) {
      console.error("Create application error:", err);
      res.status(500).json({ error: "Failed to submit application" });
    }
  }
);

/**
 * GET /api/applications/me
 */
router.get(
  "/me",
  authenticate,
  requireRole(["CANDIDATE"]),
  async (req, res) => {
    try {
      await connectMongo();
      const apps = await Application.find({ userId: req.user!.id })
        .populate<{ jobId: IJob & { companyId: ICompany } }>({
          path: "jobId",
          populate: { path: "companyId" },
        })
        .populate<{ resumeId: IResumeMetadata | null }>("resumeId")
        .sort({ appliedAt: -1 })
        .lean();

      const historyMap = await fetchStageHistoryByApplicationIds(
        apps.map((a) => a._id)
      );

      const applications = apps
        .filter((a) => Boolean(a.jobId))
        .map((app) => {
          const pJob = app.jobId;
          const pResume = app.resumeId;
          return {
            id: String(app._id),
            jobId: String(pJob._id),
            jobTitle: pJob.title,
            jobLocation: pJob.location ?? null,
            jobEmploymentType: EMP_TYPE_MAP[pJob.employmentType] ?? "FULL_TIME",
            jobStatus: pJob.status,
            companyId: String(pJob.companyId?._id ?? pJob.companyId),
            companyName: pJob.companyId?.name ?? "Qveto Systems Inc.",
            candidateId: String(app.userId),
            resumeId: pResume ? String(pResume._id) : null,
            resumeFilename: pResume?.fileName ?? null,
            stage: app.stage,
            coverNote: app.coverLetter ?? null,
            appliedAt: app.appliedAt.toISOString(),
            updatedAt: app.updatedAt.toISOString(),
            stageHistory: historyMap.get(String(app._id)) ?? [],
          };
        });

      res.json({ applications });
    } catch (err) {
      console.error("List my applications error:", err);
      res.status(500).json({ error: "Failed to load your applications" });
    }
  }
);

export default router;
