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
  type ApplicationStage,
  type ICandidateProfile,
  type ICompany,
  type IJob,
  type IResumeMetadata,
  type IUser,
} from "../models/index.js";
import {
  ALLOWED_STAGE_TRANSITIONS,
  fetchStageHistoryByApplicationIds,
  type StageHistoryItem,
} from "../utils/pipeline.js";

const router = Router();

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

const STAGE_TO_STATUS = {
  Applied: "submitted",
  Screening: "under_review",
  Interview: "shortlisted",
  Selected: "shortlisted",
  Offered: "hired",
} as const;

function formatHrApplication(
  app: {
    _id: unknown;
    jobId: IJob & { companyId: ICompany };
    userId: IUser;
    resumeId: IResumeMetadata | null;
    stage: ApplicationStage;
    coverLetter?: string;
    appliedAt: Date;
    updatedAt: Date;
  },
  profile: ICandidateProfile | undefined,
  stageHistory: StageHistoryItem[]
) {
  return {
    id: String(app._id),
    jobId: String(app.jobId._id),
    jobTitle: app.jobId.title,
    companyId: String(app.jobId.companyId?._id ?? app.jobId.companyId),
    companyName: app.jobId.companyId?.name ?? "Qveto Systems Inc.",
    candidateId: String(app.userId._id),
    candidateName: app.userId.name,
    candidateEmail: app.userId.email,
    candidateHeadline: profile?.headline ?? "",
    candidateLocation: profile?.location ?? "",
    candidateYearsExperience: profile?.experienceYears ?? 0,
    candidateSkills: profile?.skills ?? [],
    resumeId: app.resumeId ? String(app.resumeId._id) : null,
    resumeFilename: app.resumeId?.fileName ?? null,
    stage: app.stage,
    coverNote: app.coverLetter ?? null,
    appliedAt: app.appliedAt.toISOString(),
    updatedAt: app.updatedAt.toISOString(),
    stageHistory,
  };
}

/**
 * GET /api/hr/applications
 */
router.get(
  "/applications",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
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

    const user = req.user!;
    if (user.role === "HR" && !user.companyId) {
      res.json({
        applications: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      });
      return;
    }

    if (jobId && !mongoose.isValidObjectId(jobId)) {
      res.status(400).json({ error: "Invalid jobId filter" });
      return;
    }

    try {
      await connectMongo();

      const jobFilter: Record<string, unknown> = {};
      if (user.role === "HR") {
        jobFilter.companyId = user.companyId;
      }
      if (jobId) {
        jobFilter._id = jobId;
      }

      const matchingJobs = await Job.find(jobFilter).select("_id").lean();
      const allowedJobIds = matchingJobs.map((j) => j._id);

      const appFilter: Record<string, unknown> = {
        jobId: { $in: allowedJobIds },
      };
      if (stage && stageEnum.safeParse(stage).success) {
        appFilter.stage = stage;
      }

      const allApps = await Application.find(appFilter)
        .populate<{ jobId: IJob & { companyId: ICompany } }>({
          path: "jobId",
          populate: { path: "companyId" },
        })
        .populate<{ userId: IUser }>("userId")
        .populate<{ resumeId: IResumeMetadata | null }>("resumeId")
        .sort({ updatedAt: -1 })
        .lean();

      const userIds = allApps.map((a) => a.userId?._id).filter(Boolean);
      const profiles = await CandidateProfile.find({
        userId: { $in: userIds },
      }).lean();
      const profileByUserId = new Map(
        profiles.map((p) => [String(p.userId), p])
      );

      const filtered = allApps.filter((app) => {
        if (!app.jobId || !app.userId) return false;
        if (!search) return true;
        const prof = profileByUserId.get(String(app.userId._id));
        const haystack = [
          app.userId.name,
          app.userId.email,
          app.jobId.title,
          prof?.headline ?? "",
          ...(prof?.skills ?? []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(search);
      });

      const total = filtered.length;
      const offset = (page - 1) * limit;
      const pageApps = filtered.slice(offset, offset + limit);

      const historyMap = await fetchStageHistoryByApplicationIds(
        pageApps.map((a) => a._id)
      );

      res.json({
        applications: pageApps.map((app) =>
          formatHrApplication(
            app as unknown as Parameters<typeof formatHrApplication>[0],
            profileByUserId.get(String(app.userId._id)),
            historyMap.get(String(app._id)) ?? []
          )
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
 */
router.patch(
  "/applications/:id/stage",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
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
    const user = req.user!;

    try {
      await connectMongo();
      const existing = await Application.findById(req.params.id).populate<{
        jobId: IJob;
      }>("jobId");

      if (!existing || !existing.jobId) {
        res.status(404).json({ error: "Application not found" });
        return;
      }

      if (
        user.role === "HR" &&
        String(existing.jobId.companyId) !== user.companyId
      ) {
        res.status(403).json({
          error: "Forbidden: cannot modify applications for another company",
        });
        return;
      }

      const allowedNext = ALLOWED_STAGE_TRANSITIONS[existing.stage] ?? [];
      if (!allowedNext.includes(nextStage)) {
        res.status(400).json({
          error: `Invalid stage transition from '${existing.stage}' to '${nextStage}'. Allowed next stage: ${
            allowedNext.length > 0 ? allowedNext.join(", ") : "none (terminal stage)"
          }.`,
        });
        return;
      }

      const prevStage = existing.stage;
      existing.stage = nextStage;
      existing.status = STAGE_TO_STATUS[nextStage];
      await existing.save();

      await ApplicationStageHistory.create({
        applicationId: existing._id,
        changedBy: user.id,
        fromStage: prevStage,
        toStage: nextStage,
        notes,
      });

      const updated = await Application.findById(existing._id)
        .populate<{ jobId: IJob & { companyId: ICompany } }>({
          path: "jobId",
          populate: { path: "companyId" },
        })
        .populate<{ userId: IUser }>("userId")
        .populate<{ resumeId: IResumeMetadata | null }>("resumeId")
        .lean();

      const profile = await CandidateProfile.findOne({
        userId: updated!.userId._id,
      }).lean();
      const historyMap = await fetchStageHistoryByApplicationIds([existing._id]);

      res.json({
        application: formatHrApplication(
          updated as unknown as Parameters<typeof formatHrApplication>[0],
          profile ?? undefined,
          historyMap.get(String(existing._id)) ?? []
        ),
      });
    } catch (err) {
      console.error("Stage transition error:", err);
      res.status(500).json({ error: "Failed to transition application stage" });
    }
  }
);

export default router;
