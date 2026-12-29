import { Router } from "express";
import mongoose from "mongoose";
import { connectMongo } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { Application, Job, OfferRecord } from "../models/index.js";

const router = Router();
const STAGES = ["Applied", "Screening", "Interview", "Selected", "Offered"] as const;

/**
 * GET /api/analytics/hiring
 */
router.get(
  "/hiring",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const user = req.user!;
    const jobIdParam =
      typeof req.query.jobId === "string" ? req.query.jobId.trim() : "";

    if (jobIdParam && !mongoose.isValidObjectId(jobIdParam)) {
      res.status(400).json({ error: "Invalid jobId filter" });
      return;
    }

    if (user.role === "HR" && !user.companyId) {
      res.json({
        openJobsCount: 0,
        totalApplications: 0,
        avgTimeToHireDays: null,
        offerAcceptanceRate: 0,
        stageCounts: STAGES.map((stage) => ({ stage, count: 0 })),
      });
      return;
    }

    try {
      await connectMongo();

      const jobFilter: Record<string, unknown> = {};
      if (user.role === "HR") {
        jobFilter.companyId = user.companyId;
      }

      const openJobsCount = await Job.countDocuments({
        ...jobFilter,
        status: "published",
      });

      const scopedJobs = await Job.find(jobFilter).select("_id").lean();
      const allowedJobIds = jobIdParam
        ? scopedJobs
            .filter((j) => String(j._id) === jobIdParam)
            .map((j) => j._id)
        : scopedJobs.map((j) => j._id);

      const apps = await Application.find({
        jobId: { $in: allowedJobIds },
      })
        .select("_id stage appliedAt")
        .lean();

      const countMap = new Map<string, number>();
      const appAppliedMap = new Map<string, Date>();
      for (const app of apps) {
        countMap.set(app.stage, (countMap.get(app.stage) ?? 0) + 1);
        appAppliedMap.set(String(app._id), app.appliedAt);
      }

      const stageCounts = STAGES.map((stage) => ({
        stage,
        count: countMap.get(stage) ?? 0,
      }));
      const totalApplications = apps.length;

      const offers = await OfferRecord.find({
        applicationId: { $in: apps.map((a) => a._id) },
      }).lean();

      const issuedOrResponded = offers.filter(
        (o) =>
          o.status === "issued" ||
          o.status === "accepted" ||
          o.status === "declined"
      );
      const acceptedOffers = offers.filter((o) => o.status === "accepted");
      const offerAcceptanceRate =
        issuedOrResponded.length > 0
          ? Math.round((acceptedOffers.length / issuedOrResponded.length) * 100)
          : 0;

      const hireDurationsDays: number[] = [];
      for (const offer of acceptedOffers) {
        const appliedAt = appAppliedMap.get(String(offer.applicationId));
        if (appliedAt && offer.respondedAt) {
          const days = Math.round(
            (offer.respondedAt.getTime() - appliedAt.getTime()) / 86_400_000
          );
          if (days >= 0) hireDurationsDays.push(days);
        }
      }

      const avgTimeToHireDays =
        hireDurationsDays.length > 0
          ? Math.round(
              hireDurationsDays.reduce((a, b) => a + b, 0) /
                hireDurationsDays.length
            )
          : null;

      res.json({
        openJobsCount,
        totalApplications,
        avgTimeToHireDays,
        offerAcceptanceRate,
        stageCounts,
      });
    } catch (err) {
      console.error("Hiring analytics error:", err);
      res.status(500).json({ error: "Failed to load hiring analytics" });
    }
  }
);

export default router;
