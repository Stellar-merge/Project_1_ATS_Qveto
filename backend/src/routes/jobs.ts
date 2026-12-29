import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from "../middleware/auth.js";
import { Company, Job, type ICompany, type IJob } from "../models/index.js";

const router = Router();

const employmentTypeEnum = z.enum([
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERNSHIP",
]);
const jobStatusEnum = z.enum(["draft", "published", "closed", "archived"]);

const TO_MONGO_EMP_TYPE: Record<
  z.infer<typeof employmentTypeEnum>,
  IJob["employmentType"]
> = {
  FULL_TIME: "full-time",
  PART_TIME: "part-time",
  CONTRACT: "contract",
  INTERNSHIP: "internship",
};

const FROM_MONGO_EMP_TYPE: Record<
  IJob["employmentType"],
  z.infer<typeof employmentTypeEnum>
> = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACT",
  internship: "INTERNSHIP",
};

const createJobSchema = z
  .object({
    companyId: z.string().optional(),
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
    department: z.string().trim().max(120).optional().nullable(),
    location: z.string().trim().max(160).optional().nullable(),
    employmentType: employmentTypeEnum.default("FULL_TIME"),
    status: z.enum(["draft", "published"]).default("draft"),
    salaryMin: z.number().int().min(0).optional().nullable(),
    salaryMax: z.number().int().min(0).optional().nullable(),
    currency: z
      .string()
      .trim()
      .length(3, "Currency must be a 3-letter ISO code")
      .transform((val) => val.toUpperCase())
      .default("USD"),
    description: z.string().trim().min(20, "Description must be at least 20 characters"),
    requirements: z.array(z.string().trim().min(1)).default([]),
  })
  .refine(
    (data) =>
      data.salaryMin == null ||
      data.salaryMax == null ||
      data.salaryMax >= data.salaryMin,
    {
      message: "salaryMax must be greater than or equal to salaryMin",
      path: ["salaryMax"],
    }
  );

const updateJobSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    department: z.string().trim().max(120).optional().nullable(),
    location: z.string().trim().max(160).optional().nullable(),
    employmentType: employmentTypeEnum.optional(),
    salaryMin: z.number().int().min(0).optional().nullable(),
    salaryMax: z.number().int().min(0).optional().nullable(),
    currency: z
      .string()
      .trim()
      .length(3)
      .transform((val) => val.toUpperCase())
      .optional(),
    description: z.string().trim().min(20).optional(),
    requirements: z.array(z.string().trim().min(1)).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const updateStatusSchema = z.object({
  status: jobStatusEnum,
});

const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ["draft", "published", "archived"],
  published: ["published", "closed", "archived"],
  closed: ["closed", "published", "archived"],
  archived: ["archived"],
};

function formatJob(job: Omit<IJob, "companyId"> & { companyId: ICompany | mongoose.Types.ObjectId }) {
  const company =
    job.companyId && typeof job.companyId === "object" && "name" in job.companyId
      ? (job.companyId as ICompany)
      : null;

  return {
    id: String(job._id),
    companyId: company ? String(company._id) : String(job.companyId),
    companyName: company?.name ?? "Qveto Systems Inc.",
    companySlug: company?.slug ?? "qveto-systems",
    createdBy: String(job.createdBy),
    title: job.title,
    department: job.department ?? null,
    location: job.location ?? null,
    employmentType: FROM_MONGO_EMP_TYPE[job.employmentType] ?? "FULL_TIME",
    status: job.status,
    salaryMin: job.salaryMin ?? null,
    salaryMax: job.salaryMax ?? null,
    currency: job.currency ?? "USD",
    description: job.description,
    requirements: job.requirements ?? [],
    publishedAt: job.publishedAt ? job.publishedAt.toISOString() : null,
    closedAt: job.closedAt ? job.closedAt.toISOString() : null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

/**
 * GET /api/jobs
 */
router.get("/", optionalAuthenticate, async (req, res) => {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";
  const employmentType =
    typeof req.query.employmentType === "string"
      ? req.query.employmentType.trim()
      : "";
  const location =
    typeof req.query.location === "string" ? req.query.location.trim() : "";
  const department =
    typeof req.query.department === "string" ? req.query.department.trim() : "";
  const requestedStatus =
    typeof req.query.status === "string" ? req.query.status.trim() : "";
  const scope =
    typeof req.query.scope === "string" ? req.query.scope.trim() : "";

  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10)
  );
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  const role = req.user?.role;

  if (role === "ADMIN") {
    if (requestedStatus && jobStatusEnum.safeParse(requestedStatus).success) {
      filter.status = requestedStatus;
    }
  } else if (role === "HR") {
    if (scope === "manage") {
      if (!req.user?.companyId) {
        res.json({ jobs: [], pagination: { page, limit, total: 0, totalPages: 0 } });
        return;
      }
      filter.companyId = req.user.companyId;
      if (requestedStatus && jobStatusEnum.safeParse(requestedStatus).success) {
        filter.status = requestedStatus;
      }
    } else if (requestedStatus && jobStatusEnum.safeParse(requestedStatus).success) {
      if (requestedStatus === "published") {
        filter.status = "published";
      } else if (req.user?.companyId) {
        filter.companyId = req.user.companyId;
        filter.status = requestedStatus;
      } else {
        filter._id = null;
      }
    } else if (req.user?.companyId) {
      filter.$or = [{ status: "published" }, { companyId: req.user.companyId }];
    } else {
      filter.status = "published";
    }
  } else {
    filter.status = "published";
  }

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const searchCond = [
      { title: regex },
      { description: regex },
      { department: regex },
      { location: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const parsedEmp = employmentTypeEnum.safeParse(employmentType);
  if (employmentType && parsedEmp.success) {
    filter.employmentType = TO_MONGO_EMP_TYPE[parsedEmp.data];
  }

  if (location) {
    filter.location = new RegExp(location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  }

  if (department) {
    filter.department = new RegExp(department.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  }

  try {
    await connectMongo();
    const [total, docs] = await Promise.all([
      Job.countDocuments(filter),
      Job.find(filter)
        .populate<{ companyId: ICompany }>("companyId")
        .sort({ publishedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    res.json({
      jobs: docs.map((d) => formatJob(d)),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("List jobs error:", err);
    res.status(500).json({ error: "Failed to fetch jobs" });
  }
});

/**
 * GET /api/jobs/:id
 */
router.get("/:id", optionalAuthenticate, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  try {
    await connectMongo();
    const job = await Job.findById(req.params.id).populate<{ companyId: ICompany }>(
      "companyId"
    );
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    if (job.status !== "published") {
      const role = req.user?.role;
      const isAdmin = role === "ADMIN";
      const isOwnerHr =
        role === "HR" && req.user?.companyId === String(job.companyId?._id ?? job.companyId);

      if (!isAdmin && !isOwnerHr) {
        res.status(role === "HR" ? 403 : 404).json({
          error:
            role === "HR"
              ? "Forbidden: cannot view unpublished job from another company"
              : "Job not found",
        });
        return;
      }
    }

    res.json({ job: formatJob(job) });
  } catch (err) {
    console.error("Get job error:", err);
    res.status(500).json({ error: "Failed to fetch job" });
  }
});

/**
 * POST /api/jobs
 */
router.post("/", authenticate, requireRole(["HR", "ADMIN"]), async (req, res) => {
  const parsed = createJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid job payload",
    });
    return;
  }

  const data = parsed.data;
  const user = req.user!;

  let targetCompanyId = user.companyId;
  if (user.role === "ADMIN" && data.companyId) {
    targetCompanyId = data.companyId;
  } else if (
    user.role === "HR" &&
    data.companyId &&
    data.companyId !== user.companyId
  ) {
    res.status(403).json({
      error: "Forbidden: HR users can only create jobs for their own company",
    });
    return;
  }

  try {
    await connectMongo();
    if (!targetCompanyId || !mongoose.isValidObjectId(targetCompanyId)) {
      const defaultCompany = await Company.findOne({ status: "active" })
        .sort({ createdAt: 1 })
        .lean();
      if (!defaultCompany) {
        res.status(400).json({ error: "A valid companyId is required to create a job" });
        return;
      }
      targetCompanyId = String(defaultCompany._id);
    }

    const company = await Company.findById(targetCompanyId).lean();
    if (!company) {
      res.status(404).json({ error: "Company not found" });
      return;
    }

    const created = await Job.create({
      companyId: targetCompanyId,
      createdBy: user.id,
      title: data.title,
      department: data.department ?? undefined,
      location: data.location ?? "Remote",
      employmentType: TO_MONGO_EMP_TYPE[data.employmentType],
      status: data.status,
      salaryMin: data.salaryMin ?? undefined,
      salaryMax: data.salaryMax ?? undefined,
      currency: data.currency,
      description: data.description,
      requirements: data.requirements,
      publishedAt: data.status === "published" ? new Date() : null,
    });

    const populated = await Job.findById(created._id).populate<{ companyId: ICompany }>(
      "companyId"
    );
    res.status(201).json({ job: formatJob(populated!) });
  } catch (err) {
    console.error("Create job error:", err);
    res.status(500).json({ error: "Failed to create job" });
  }
});

/**
 * PATCH /api/jobs/:id
 */
router.patch("/:id", authenticate, requireRole(["HR", "ADMIN"]), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const parsed = updateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid job update payload",
    });
    return;
  }

  try {
    await connectMongo();
    const existing = await Job.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    if (
      req.user!.role === "HR" &&
      String(existing.companyId) !== req.user!.companyId
    ) {
      res.status(403).json({
        error: "Forbidden: cannot edit jobs belonging to another company",
      });
      return;
    }

    const updates = parsed.data;
    const effectiveMin =
      updates.salaryMin !== undefined ? updates.salaryMin : existing.salaryMin;
    const effectiveMax =
      updates.salaryMax !== undefined ? updates.salaryMax : existing.salaryMax;

    if (effectiveMin != null && effectiveMax != null && effectiveMax < effectiveMin) {
      res.status(400).json({
        error: "salaryMax must be greater than or equal to salaryMin",
      });
      return;
    }

    if (updates.title !== undefined) existing.title = updates.title;
    if (updates.department !== undefined)
      existing.department = updates.department ?? undefined;
    if (updates.location !== undefined)
      existing.location = updates.location ?? "Remote";
    if (updates.employmentType !== undefined)
      existing.employmentType = TO_MONGO_EMP_TYPE[updates.employmentType];
    if (updates.salaryMin !== undefined)
      existing.salaryMin = updates.salaryMin ?? undefined;
    if (updates.salaryMax !== undefined)
      existing.salaryMax = updates.salaryMax ?? undefined;
    if (updates.currency !== undefined) existing.currency = updates.currency;
    if (updates.description !== undefined)
      existing.description = updates.description;
    if (updates.requirements !== undefined)
      existing.requirements = updates.requirements;

    await existing.save();
    const populated = await Job.findById(existing._id).populate<{ companyId: ICompany }>(
      "companyId"
    );
    res.json({ job: formatJob(populated!) });
  } catch (err) {
    console.error("Update job error:", err);
    res.status(500).json({ error: "Failed to update job" });
  }
});

/**
 * PATCH /api/jobs/:id/status
 */
router.patch(
  "/:id/status",
  authenticate,
  requireRole(["HR", "ADMIN"]),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ error: "Invalid job ID" });
      return;
    }

    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid status",
      });
      return;
    }

    const nextStatus = parsed.data.status;

    try {
      await connectMongo();
      const existing = await Job.findById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: "Job not found" });
        return;
      }

      if (
        req.user!.role === "HR" &&
        String(existing.companyId) !== req.user!.companyId
      ) {
        res.status(403).json({
          error: "Forbidden: cannot change status of another company's job",
        });
        return;
      }

      const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        res.status(400).json({
          error: `Invalid status transition from '${existing.status}' to '${nextStatus}'`,
        });
        return;
      }

      if (nextStatus === "published" && !existing.publishedAt) {
        existing.publishedAt = new Date();
      }
      if (nextStatus === "closed") {
        existing.closedAt = new Date();
      } else if (nextStatus === "published") {
        existing.closedAt = null;
      }
      existing.status = nextStatus;

      await existing.save();
      const populated = await Job.findById(existing._id).populate<{ companyId: ICompany }>(
        "companyId"
      );
      res.json({ job: formatJob(populated!) });
    } catch (err) {
      console.error("Update job status error:", err);
      res.status(500).json({ error: "Failed to update job status" });
    }
  }
);

export default router;
