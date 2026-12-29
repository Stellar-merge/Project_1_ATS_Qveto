import mongoose from "mongoose";
import { connectMongo } from "../config/db.js";
import { ensureBootstrapData } from "./bootstrap.js";
import {
  Application,
  ApplicationStageHistory,
  CandidateProfile,
  Company,
  Job,
  Role,
  User,
} from "../models/index.js";
import { hashPassword } from "../utils/auth.js";

async function seedMongo(): Promise<void> {
  await connectMongo();
  await ensureBootstrapData();

  const [hrRole, candRole, adminRole] = await Promise.all([
    Role.findOne({ name: "HR" }),
    Role.findOne({ name: "CANDIDATE" }),
    Role.findOne({ name: "ADMIN" }),
  ]);

  const company = await Company.findOne({ slug: "qveto-systems" });
  if (!hrRole || !candRole || !adminRole || !company) {
    throw new Error("Bootstrap roles/company missing");
  }

  const upsertUser = async (
    email: string,
    name: string,
    plainPassword: string,
    roleId: mongoose.Types.ObjectId,
    companyId: mongoose.Types.ObjectId | null
  ) => {
    const existing = await User.findOne({ email });
    if (existing) return existing;
    const passwordHash = await hashPassword(plainPassword);
    return User.create({
      name,
      email,
      passwordHash,
      roleId,
      companyId,
      status: "active",
    });
  };

  await upsertUser(
    "admin.demo@ats-qveto.invalid",
    "Taylor Morgan (Demo Admin)",
    "DemoPass!Admin2026",
    adminRole._id,
    company._id
  );
  const hrUser = await upsertUser(
    "hr.qveto@ats-qveto.invalid",
    "Casey Patel (Demo HR)",
    "DemoPass!HR2026",
    hrRole._id,
    company._id
  );
  const candUser = await upsertUser(
    "alex.rivera@ats-qveto.invalid",
    "Alex Rivera (Demo Candidate)",
    "DemoPass!Candidate2026",
    candRole._id,
    null
  );

  const profile = await CandidateProfile.findOneAndUpdate(
    { userId: candUser._id },
    {
      $setOnInsert: {
        userId: candUser._id,
        headline: "Full-Stack TypeScript & Next.js Engineer",
        location: "Austin, TX (Remote)",
        experienceYears: 4,
        skills: ["TypeScript", "Next.js", "Node.js", "MongoDB"],
        summary: "Building scalable HR Tech web applications.",
      },
    },
    { upsert: true, new: true }
  );

  const existingJobs = await Job.countDocuments();
  if (existingJobs === 0) {
    const job1 = await Job.create({
      companyId: company._id,
      createdBy: hrUser._id,
      title: "Senior Full-Stack Engineer (Next.js & Node.js)",
      department: "Engineering",
      location: "Remote (US / Global)",
      employmentType: "full-time",
      salaryMin: 130000,
      salaryMax: 165000,
      currency: "USD",
      description:
        "Lead architecture and feature delivery across our recruitment workflow platform using Next.js, TypeScript, Express, and MongoDB.",
      requirements: [
        "4+ years with React, Next.js, and TypeScript",
        "Experience with MongoDB & Node.js REST APIs",
      ],
      status: "published",
      publishedAt: new Date(),
    });

    await Job.create({
      companyId: company._id,
      createdBy: hrUser._id,
      title: "Backend Platform Engineer",
      department: "Platform",
      location: "Austin, TX (Hybrid)",
      employmentType: "full-time",
      salaryMin: 120000,
      salaryMax: 150000,
      currency: "USD",
      description:
        "Design high-reliability Node.js services, file-processing pipelines, and automated test suites.",
      requirements: ["Node.js & TypeScript", "MongoDB indexing & aggregations"],
      status: "published",
      publishedAt: new Date(),
    });

    const app = await Application.create({
      userId: candUser._id,
      candidateId: profile._id,
      jobId: job1._id,
      stage: "Applied",
      status: "submitted",
      coverLetter: "Excited to join the Qveto engineering team.",
    });

    await ApplicationStageHistory.create({
      applicationId: app._id,
      changedBy: candUser._id,
      fromStage: null,
      toStage: "Applied",
      notes: "Application submitted",
    });
  }

  console.log("MongoDB seed completed successfully.");
  await mongoose.disconnect();
}

seedMongo().catch((err) => {
  console.error("MongoDB seed failed:", err);
  process.exitCode = 1;
});
