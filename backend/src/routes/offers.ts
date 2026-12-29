import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  Application,
  OfferRecord,
  type IApplication,
  type ICompany,
  type IJob,
  type IOfferRecord,
  type IUser,
} from "../models/index.js";

const router = Router();

const offerStatusEnum = z.enum(["draft", "issued", "accepted", "declined"]);
type OfferStatus = z.infer<typeof offerStatusEnum>;

const createOfferSchema = z.object({
  applicationId: z
    .string()
    .refine((v) => mongoose.isValidObjectId(v), "Valid application ID is required"),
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

function formatOffer(
  doc: IOfferRecord & {
    applicationId: IApplication & {
      jobId: IJob & { companyId: ICompany };
      userId: IUser;
    };
    companyId: ICompany;
    createdBy: IUser;
  }
) {
  return {
    id: String(doc._id),
    applicationId: String(doc.applicationId._id),
    jobId: String(doc.applicationId.jobId._id),
    jobTitle: doc.applicationId.jobId.title,
    companyId: String(doc.companyId?._id ?? doc.companyId),
    companyName: doc.companyId?.name ?? "Qveto Systems Inc.",
    candidateId: String(doc.applicationId.userId._id),
    candidateName: doc.applicationId.userId.name,
    candidateEmail: doc.applicationId.userId.email,
    issuedBy: doc.createdBy ? String(doc.createdBy._id) : null,
    issuedByName: doc.createdBy?.name ?? null,
    templateName: doc.templateName,
    salaryAmount: doc.offeredSalary,
    currency: doc.currency,
    startDate: doc.joiningDate ? doc.joiningDate.toISOString().slice(0, 10) : null,
    expiresAt: doc.offerExpiryDate ? doc.offerExpiryDate.toISOString() : null,
    letterBody: doc.letterBody,
    status: doc.status,
    issuedAt: doc.issuedAt ? doc.issuedAt.toISOString() : null,
    respondedAt: doc.respondedAt ? doc.respondedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedOffer(id: string | mongoose.Types.ObjectId) {
  const doc = await OfferRecord.findById(id)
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
    .populate<{ companyId: ICompany }>("companyId")
    .populate<{ createdBy: IUser }>("createdBy")
    .lean();

  if (!doc || !doc.applicationId?.jobId || !doc.applicationId?.userId) return null;
  return formatOffer(doc as unknown as Parameters<typeof formatOffer>[0]);
}

/**
 * GET /api/offers
 */
router.get("/", authenticate, async (req, res) => {
  const user = req.user!;
  const statusFilter =
    typeof req.query.status === "string" ? req.query.status.trim() : "";

  try {
    await connectMongo();
    const filter: Record<string, unknown> = {};
    if (statusFilter && offerStatusEnum.safeParse(statusFilter).success) {
      filter.status = statusFilter;
    }

    const docs = await OfferRecord.find(filter)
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
      .populate<{ companyId: ICompany }>("companyId")
      .populate<{ createdBy: IUser }>("createdBy")
      .sort({ updatedAt: -1 })
      .lean();

    const scoped = docs.filter((doc) => {
      if (!doc.applicationId?.jobId || !doc.applicationId?.userId) return false;
      if (user.role === "ADMIN") return true;
      if (user.role === "CANDIDATE") {
        return (
          String(doc.applicationId.userId._id) === user.id &&
          doc.status !== "draft"
        );
      }
      if (user.role === "HR") {
        return (
          Boolean(user.companyId) &&
          String(doc.companyId?._id ?? doc.companyId) === user.companyId
        );
      }
      return false;
    });

    res.json({
      offers: scoped.map((d) =>
        formatOffer(d as unknown as Parameters<typeof formatOffer>[0])
      ),
    });
  } catch (err) {
    console.error("List offers error:", err);
    res.status(500).json({ error: "Failed to fetch offers" });
  }
});

/**
 * POST /api/offers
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
          error: "Forbidden: cannot create an offer for another company",
        });
        return;
      }

      if (appDoc.stage !== "Selected" && appDoc.stage !== "Offered") {
        res.status(400).json({
          error: `Application must be in 'Selected' or 'Offered' stage before creating an offer (current stage: '${appDoc.stage}').`,
        });
        return;
      }

      const existing = await OfferRecord.findOne({
        applicationId: data.applicationId,
      }).lean();
      if (existing) {
        res.status(409).json({
          error: "An offer already exists for this application",
        });
        return;
      }

      const created = await OfferRecord.create({
        applicationId: data.applicationId,
        companyId: appDoc.jobId.companyId,
        createdBy: user.id,
        templateName: data.templateName,
        offeredSalary: Math.round(data.salaryAmount),
        currency: data.currency.toUpperCase(),
        joiningDate: data.startDate ? new Date(data.startDate) : null,
        offerExpiryDate: data.expiresAt ? new Date(data.expiresAt) : null,
        letterBody: data.letterBody,
        status: "draft",
      });

      const formatted = await fetchPopulatedOffer(created._id);
      res.status(201).json({ offer: formatted });
    } catch (err) {
      console.error("Create offer error:", err);
      res.status(500).json({ error: "Failed to create offer" });
    }
  }
);

/**
 * PATCH /api/offers/:id/status
 */
router.patch("/:id/status", authenticate, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: "Invalid offer ID" });
    return;
  }

  const parsed = updateOfferStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid status",
    });
    return;
  }

  const nextStatus: OfferStatus = parsed.data.status;
  const user = req.user!;

  try {
    await connectMongo();
    const existing = await OfferRecord.findById(req.params.id).populate<{
      applicationId: IApplication;
    }>("applicationId");

    if (!existing || !existing.applicationId) {
      res.status(404).json({ error: "Offer not found" });
      return;
    }

    if (user.role === "CANDIDATE") {
      if (String(existing.applicationId.userId) !== user.id) {
        res.status(403).json({
          error: "Forbidden: you can only respond to your own offers",
        });
        return;
      }
      if (existing.status !== "issued") {
        res.status(400).json({
          error: `Only issued offers can be accepted or declined (current: '${existing.status}')`,
        });
        return;
      }
      if (nextStatus !== "accepted" && nextStatus !== "declined") {
        res.status(400).json({
          error: "Candidates can only transition an offer to 'accepted' or 'declined'",
        });
        return;
      }
      existing.status = nextStatus;
      existing.respondedAt = new Date();
    } else if (user.role === "HR" || user.role === "ADMIN") {
      if (user.role === "HR" && String(existing.companyId) !== user.companyId) {
        res.status(403).json({
          error: "Forbidden: cannot modify another company's offer",
        });
        return;
      }
      if (existing.status !== "draft" || nextStatus !== "issued") {
        res.status(400).json({
          error: `Invalid HR transition from '${existing.status}' to '${nextStatus}'`,
        });
        return;
      }
      existing.status = "issued";
      existing.issuedAt = new Date();
    }

    await existing.save();
    const formatted = await fetchPopulatedOffer(existing._id);
    res.json({ offer: formatted });
  } catch (err) {
    console.error("Update offer status error:", err);
    res.status(500).json({ error: "Failed to update offer status" });
  }
});

export default router;
