import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  Application,
  InterviewEvent,
  InterviewFeedback,
  type IApplication,
  type ICompany,
  type IInterviewEvent,
  type IInterviewFeedback,
  type IJob,
  type IUser,
} from "../models/index.js";

const router = Router();

const interviewTypeEnum = z.enum(["PHONE", "VIDEO", "ONSITE", "TECHNICAL"]);
const interviewStatusEnum = z.enum([
  "scheduled",
  "rescheduled",
  "completed",
  "cancelled",
]);
const recommendationEnum = z.enum([
  "strong_yes",
  "yes",
  "neutral",
  "no",
  "strong_no",
]);

const TO_MONGO_TYPE: Record<
  z.infer<typeof interviewTypeEnum>,
  IInterviewEvent["interviewType"]
> = {
  PHONE: "phone",
  VIDEO: "video",
  ONSITE: "in_person",
  TECHNICAL: "technical",
};

const FROM_MONGO_TYPE: Record<
  IInterviewEvent["interviewType"],
  z.infer<typeof interviewTypeEnum>
> = {
  phone: "PHONE",
  video: "VIDEO",
  in_person: "ONSITE",
  technical: "TECHNICAL",
};

const createInterviewSchema = z
  .object({
    applicationId: z
      .string()
      .refine((v) => mongoose.isValidObjectId(v), "Valid application ID is required"),
    interviewerId: z
      .string()
      .refine((v) => mongoose.isValidObjectId(v), "Invalid interviewer ID")
      .optional(),
    title: z.string().trim().min(2, "Title is required").max(180),
    interviewType: interviewTypeEnum.default("VIDEO"),
    scheduledStart: z.string().datetime({ message: "Valid ISO start time is required" }),
    scheduledEnd: z.string().datetime({ message: "Valid ISO end time is required" }),
    meetingLinkOrLocation: z.string().trim().max(255).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
  })
  .refine(
    (data) =>
      new Date(data.scheduledEnd).getTime() > new Date(data.scheduledStart).getTime(),
    {
      message: "scheduledEnd must be after scheduledStart",
      path: ["scheduledEnd"],
    }
  );

const updateInterviewSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  interviewType: interviewTypeEnum.optional(),
  scheduledStart: z.string().datetime().optional(),
  scheduledEnd: z.string().datetime().optional(),
  meetingLinkOrLocation: z.string().trim().max(255).optional().nullable(),
  status: interviewStatusEnum.optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  recommendation: recommendationEnum,
  strengths: z.string().trim().max(2000).optional().nullable(),
  concerns: z.string().trim().max(2000).optional().nullable(),
  summary: z.string().trim().min(3, "Feedback summary is required").max(4000),
});

function formatInterview(
  doc: IInterviewEvent & {
    applicationId: IApplication & {
      jobId: IJob & { companyId: ICompany };
      userId: IUser;
    };
    interviewerId: IUser;
  },
  fb?: IInterviewFeedback | null
) {
  const endMs = doc.scheduledAt.getTime() + doc.durationMinutes * 60_000;
  return {
    id: String(doc._id),
    applicationId: String(doc.applicationId._id),
    jobId: String(doc.applicationId.jobId._id),
    jobTitle: doc.applicationId.jobId.title,
    companyId: String(
      doc.applicationId.jobId.companyId?._id ?? doc.applicationId.jobId.companyId
    ),
    companyName: doc.applicationId.jobId.companyId?.name ?? "Qveto Systems Inc.",
    candidateId: String(doc.applicationId.userId._id),
    candidateName: doc.applicationId.userId.name,
    candidateEmail: doc.applicationId.userId.email,
    interviewerId: String(doc.interviewerId._id),
    interviewerName: doc.interviewerId.name,
    scheduledBy: String(doc.scheduledBy),
    title: doc.title,
    interviewType: FROM_MONGO_TYPE[doc.interviewType] ?? "VIDEO",
    scheduledStart: doc.scheduledAt.toISOString(),
    scheduledEnd: new Date(endMs).toISOString(),
    meetingLinkOrLocation: doc.meetingLink ?? doc.location ?? "",
    status: doc.status,
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    ...(fb
      ? {
          feedback: {
            rating: fb.rating,
            recommendation: fb.recommendation,
            strengths: fb.strengths.join(", "),
            concerns: fb.weaknesses.join(", "),
            summary: fb.comments ?? "",
          },
        }
      : {}),
  };
}

async function fetchPopulatedInterview(id: string | mongoose.Types.ObjectId) {
  const doc = await InterviewEvent.findById(id)
    .populate<{
      applicationId: IApplication & {
        jobId: IJob & { companyId: ICompany };
        userId: IUser;
      };
    }>({
      path: "applicationId",
      populate: [
        { path: "jobId", populate: { path: "companyId" } },
        { path: "userId" },
      ],
    })
    .populate<{ interviewerId: IUser }>("interviewerId")
    .lean();

  if (!doc) return null;
  const fb = await InterviewFeedback.findOne({ interviewId: doc._id })
    .sort({ updatedAt: -1 })
    .lean();
  return formatInterview(
    doc as unknown as Parameters<typeof formatInterview>[0],
    fb
  );
}

/**
 * GET /api/interviews
 */
router.get("/", authenticate, async (req, res) => {
  const user = req.user!;
  const statusFilter =
    typeof req.query.status === "string" ? req.query.status.trim() : "";

  try {
    await connectMongo();
    const filter: Record<string, unknown> = {};
    if (statusFilter && interviewStatusEnum.safeParse(statusFilter).success) {
      filter.status = statusFilter;
    }

    const docs = await InterviewEvent.find(filter)
      .populate<{
        applicationId: IApplication & {
          jobId: IJob & { companyId: ICompany };
          userId: IUser;
        };
      }>({
        path: "applicationId",
        populate: [
          { path: "jobId", populate: { path: "companyId" } },
          { path: "userId" },
        ],
      })
      .populate<{ interviewerId: IUser }>("interviewerId")
      .sort({ scheduledAt: -1 })
      .lean();

    const scoped = docs.filter((doc) => {
      if (!doc.applicationId?.jobId || !doc.applicationId?.userId) return false;
      if (user.role === "ADMIN") return true;
      if (user.role === "CANDIDATE") {
        return String(doc.applicationId.userId._id) === user.id;
      }
      if (user.role === "HR") {
        return (
          Boolean(user.companyId) &&
          String(
            doc.applicationId.jobId.companyId?._id ??
              doc.applicationId.jobId.companyId
          ) === user.companyId
        );
      }
      return false;
    });

    const fbs = await InterviewFeedback.find({
      interviewId: { $in: scoped.map((d) => d._id) },
    })
      .sort({ updatedAt: -1 })
      .lean();
    const fbMap = new Map<string, IInterviewFeedback>();
    for (const fb of fbs) {
      const key = String(fb.interviewId);
      if (!fbMap.has(key)) fbMap.set(key, fb);
    }

    res.json({
      interviews: scoped.map((doc) =>
        formatInterview(
          doc as unknown as Parameters<typeof formatInterview>[0],
          fbMap.get(String(doc._id))
        )
      ),
    });
  } catch (err) {
    console.error("List interviews error:", err);
    res.status(500).json({ error: "Failed to load interviews" });
  }
});

/**
 * POST /api/interviews
 */
router.post(
  "/",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const parsed = createInterviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid interview payload",
      });
      return;
    }

    const data = parsed.data;
    const user = req.user!;

    try {
      await connectMongo();
      const appDoc = await Application.findById(data.applicationId)
        .populate<{ jobId: IJob }>("jobId")
        .lean();

      if (!appDoc || !appDoc.jobId) {
        res.status(404).json({ error: "Application not found" });
        return;
      }
      if (user.role === "HR" && String(appDoc.jobId.companyId) !== user.companyId) {
        res.status(403).json({
          error: "Forbidden: cannot schedule interviews for another company",
        });
        return;
      }

      const startMs = new Date(data.scheduledStart).getTime();
      const endMs = new Date(data.scheduledEnd).getTime();
      const durationMinutes = Math.max(1, Math.round((endMs - startMs) / 60_000));

      const created = await InterviewEvent.create({
        applicationId: data.applicationId,
        interviewerId: data.interviewerId ?? user.id,
        scheduledBy: user.id,
        title: data.title,
        interviewType: TO_MONGO_TYPE[data.interviewType],
        scheduledAt: new Date(startMs),
        durationMinutes,
        meetingLink: data.meetingLinkOrLocation || undefined,
        notes: data.notes || undefined,
        status: "scheduled",
      });

      const formatted = await fetchPopulatedInterview(created._id);
      res.status(201).json({ interview: formatted });
    } catch (err) {
      console.error("Create interview error:", err);
      res.status(500).json({ error: "Failed to schedule interview" });
    }
  }
);

/**
 * PATCH /api/interviews/:id
 */
router.patch(
  "/:id",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ error: "Invalid interview ID" });
      return;
    }

    const parsed = updateInterviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid interview update payload",
      });
      return;
    }

    const user = req.user!;
    const updates = parsed.data;

    try {
      await connectMongo();
      const existing = await InterviewEvent.findById(req.params.id).populate<{
        applicationId: IApplication & { jobId: IJob };
      }>({
        path: "applicationId",
        populate: { path: "jobId" },
      });

      if (!existing || !existing.applicationId?.jobId) {
        res.status(404).json({ error: "Interview not found" });
        return;
      }
      if (
        user.role === "HR" &&
        String(existing.applicationId.jobId.companyId) !== user.companyId
      ) {
        res.status(403).json({
          error: "Forbidden: cannot modify another company's interview",
        });
        return;
      }

      if (updates.title !== undefined) existing.title = updates.title;
      if (updates.interviewType !== undefined)
        existing.interviewType = TO_MONGO_TYPE[updates.interviewType];
      if (updates.scheduledStart !== undefined)
        existing.scheduledAt = new Date(updates.scheduledStart);
      if (updates.scheduledEnd !== undefined) {
        const startMs = existing.scheduledAt.getTime();
        const endMs = new Date(updates.scheduledEnd).getTime();
        if (endMs <= startMs) {
          res.status(400).json({ error: "scheduledEnd must be after scheduledStart" });
          return;
        }
        existing.durationMinutes = Math.max(1, Math.round((endMs - startMs) / 60_000));
      }
      if (updates.meetingLinkOrLocation !== undefined)
        existing.meetingLink = updates.meetingLinkOrLocation ?? undefined;
      if (updates.status !== undefined) existing.status = updates.status;
      if (updates.notes !== undefined) existing.notes = updates.notes ?? undefined;

      await existing.save();
      const formatted = await fetchPopulatedInterview(existing._id);
      res.json({ interview: formatted });
    } catch (err) {
      console.error("Update interview error:", err);
      res.status(500).json({ error: "Failed to update interview" });
    }
  }
);

/**
 * POST /api/interviews/:id/feedback
 */
router.post(
  "/:id/feedback",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ error: "Invalid interview ID" });
      return;
    }

    const parsed = feedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid feedback payload",
      });
      return;
    }

    const user = req.user!;
    const data = parsed.data;

    try {
      await connectMongo();
      const existing = await InterviewEvent.findById(req.params.id).populate<{
        applicationId: IApplication & { jobId: IJob };
      }>({
        path: "applicationId",
        populate: { path: "jobId" },
      });

      if (!existing || !existing.applicationId?.jobId) {
        res.status(404).json({ error: "Interview not found" });
        return;
      }
      if (
        user.role === "HR" &&
        String(existing.applicationId.jobId.companyId) !== user.companyId
      ) {
        res.status(403).json({
          error: "Forbidden: cannot submit feedback for another company's interview",
        });
        return;
      }

      await InterviewFeedback.findOneAndUpdate(
        { interviewId: existing._id, reviewerId: user.id },
        {
          $set: {
            rating: data.rating,
            recommendation: data.recommendation,
            strengths: data.strengths ? [data.strengths] : [],
            weaknesses: data.concerns ? [data.concerns] : [],
            comments: data.summary,
          },
          $setOnInsert: { interviewId: existing._id, reviewerId: user.id },
        },
        { upsert: true, new: true }
      );

      if (existing.status === "scheduled" || existing.status === "rescheduled") {
        existing.status = "completed";
        await existing.save();
      }

      const formatted = await fetchPopulatedInterview(existing._id);
      res.json({ interview: formatted });
    } catch (err) {
      console.error("Submit interview feedback error:", err);
      res.status(500).json({ error: "Failed to submit interview feedback" });
    }
  }
);

export default router;
