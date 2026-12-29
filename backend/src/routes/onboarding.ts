import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  OfferRecord,
  OnboardingTask,
  type IApplication,
  type IJob,
  type IOfferRecord,
  type IOnboardingTask,
  type IUser,
} from "../models/index.js";

const router = Router();

const taskStatusEnum = z.enum(["pending", "in_progress", "completed"]);

const createTaskSchema = z.object({
  offerId: z
    .string()
    .refine((v) => mongoose.isValidObjectId(v), "Valid offer ID is required"),
  title: z.string().trim().min(1, "Task title is required").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: z.string().trim().optional().nullable(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  status: taskStatusEnum.optional(),
  dueDate: z.string().trim().optional().nullable(),
});

function formatTask(
  doc: IOnboardingTask & {
    offerId: IOfferRecord & {
      applicationId: IApplication & { jobId: IJob };
    };
    assignedTo: IUser;
    assignedBy?: IUser | null;
  }
) {
  return {
    id: String(doc._id),
    offerId: String(doc.offerId._id),
    candidateId: String(doc.assignedTo._id),
    candidateName: doc.assignedTo?.name ?? null,
    jobTitle: doc.offerId?.applicationId?.jobId?.title ?? null,
    offerStatus: doc.offerId?.status ?? "draft",
    assignedBy: doc.assignedBy ? String(doc.assignedBy._id) : null,
    assignedByName: doc.assignedBy?.name ?? null,
    title: doc.title,
    description: doc.description ?? null,
    status: doc.status,
    dueDate: doc.dueDate ? doc.dueDate.toISOString().slice(0, 10) : null,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedTask(id: string | mongoose.Types.ObjectId) {
  const doc = await OnboardingTask.findById(id)
    .populate<{
      offerId: IOfferRecord & {
        applicationId: IApplication & { jobId: IJob };
      };
    }>({
      path: "offerId",
      populate: { path: "applicationId", populate: { path: "jobId" } },
    })
    .populate<{ assignedTo: IUser }>("assignedTo")
    .populate<{ assignedBy: IUser | null }>("assignedBy")
    .lean();

  if (!doc || !doc.offerId || !doc.assignedTo) return null;
  return formatTask(doc as unknown as Parameters<typeof formatTask>[0]);
}

/**
 * GET /api/onboarding
 */
router.get("/", authenticate, async (req, res) => {
  const user = req.user!;
  const offerId =
    typeof req.query.offerId === "string" ? req.query.offerId.trim() : "";

  if (offerId && !mongoose.isValidObjectId(offerId)) {
    res.status(400).json({ error: "Invalid offerId filter" });
    return;
  }

  try {
    await connectMongo();
    const filter: Record<string, unknown> = {};
    if (offerId) filter.offerId = offerId;
    if (user.role === "CANDIDATE") {
      filter.assignedTo = user.id;
    }

    const docs = await OnboardingTask.find(filter)
      .populate<{
        offerId: IOfferRecord & {
          applicationId: IApplication & { jobId: IJob };
        };
      }>({
        path: "offerId",
        populate: { path: "applicationId", populate: { path: "jobId" } },
      })
      .populate<{ assignedTo: IUser }>("assignedTo")
      .populate<{ assignedBy: IUser | null }>("assignedBy")
      .sort({ dueDate: 1, createdAt: 1 })
      .lean();

    const scoped = docs.filter((doc) => {
      if (!doc.offerId || !doc.assignedTo) return false;
      if (user.role === "ADMIN" || user.role === "CANDIDATE") return true;
      if (user.role === "HR") {
        return (
          Boolean(user.companyId) &&
          String(doc.offerId.companyId) === user.companyId
        );
      }
      return false;
    });

    res.json({
      tasks: scoped.map((d) =>
        formatTask(d as unknown as Parameters<typeof formatTask>[0])
      ),
    });
  } catch (err) {
    console.error("List onboarding tasks error:", err);
    res.status(500).json({ error: "Failed to fetch onboarding tasks" });
  }
});

/**
 * POST /api/onboarding
 */
router.post(
  "/",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid onboarding task payload",
      });
      return;
    }

    const data = parsed.data;
    const user = req.user!;

    try {
      await connectMongo();
      const offer = await OfferRecord.findById(data.offerId)
        .populate<{ applicationId: IApplication }>("applicationId")
        .lean();

      if (!offer || !offer.applicationId) {
        res.status(404).json({ error: "Offer not found" });
        return;
      }

      if (user.role === "HR" && String(offer.companyId) !== user.companyId) {
        res.status(403).json({
          error: "Forbidden: cannot assign tasks for another company's offer",
        });
        return;
      }

      const created = await OnboardingTask.create({
        offerId: data.offerId,
        assignedTo: offer.applicationId.userId,
        assignedBy: user.id,
        title: data.title,
        description: data.description || undefined,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        status: "pending",
      });

      const formatted = await fetchPopulatedTask(created._id);
      res.status(201).json({ task: formatted });
    } catch (err) {
      console.error("Create onboarding task error:", err);
      res.status(500).json({ error: "Failed to create onboarding task" });
    }
  }
);

/**
 * PATCH /api/onboarding/:id
 */
router.patch("/:id", authenticate, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }

  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid task update payload",
    });
    return;
  }

  const user = req.user!;
  const updates = parsed.data;

  try {
    await connectMongo();
    const existing = await OnboardingTask.findById(req.params.id).populate<{
      offerId: IOfferRecord;
    }>("offerId");

    if (!existing || !existing.offerId) {
      res.status(404).json({ error: "Onboarding task not found" });
      return;
    }

    if (user.role === "CANDIDATE") {
      if (String(existing.assignedTo) !== user.id) {
        res.status(403).json({
          error: "Forbidden: you can only update your own onboarding tasks",
        });
        return;
      }
      if (updates.status !== undefined) {
        existing.status = updates.status;
        existing.completedAt = updates.status === "completed" ? new Date() : null;
      }
    } else if (user.role === "HR" || user.role === "ADMIN") {
      if (
        user.role === "HR" &&
        String(existing.offerId.companyId) !== user.companyId
      ) {
        res.status(403).json({
          error: "Forbidden: cannot modify tasks belonging to another company",
        });
        return;
      }
      if (updates.title !== undefined) existing.title = updates.title;
      if (updates.description !== undefined)
        existing.description = updates.description ?? undefined;
      if (updates.dueDate !== undefined)
        existing.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
      if (updates.status !== undefined) {
        existing.status = updates.status;
        existing.completedAt = updates.status === "completed" ? new Date() : null;
      }
    }

    await existing.save();
    const formatted = await fetchPopulatedTask(existing._id);
    res.json({ task: formatted });
  } catch (err) {
    console.error("Update onboarding task error:", err);
    res.status(500).json({ error: "Failed to update onboarding task" });
  }
});

export default router;
