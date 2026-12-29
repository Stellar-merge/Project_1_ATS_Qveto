import { connectMongo } from "../config/db.js";
import { Company, Role } from "../models/index.js";

let bootstrapPromise: Promise<void> | null = null;

/**
 * Ensures the core roles (ADMIN, HR, CANDIDATE) and default company
 * exist in MongoDB so OAuth & registration work out-of-the-box on empty DBs.
 */
export async function ensureBootstrapData(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  return bootstrapPromise;
}

async function runBootstrap(): Promise<void> {
  await connectMongo();

  const roles: Array<{
    name: "ADMIN" | "HR" | "CANDIDATE";
    description: string;
  }> = [
    {
      name: "ADMIN",
      description: "System administrator with full oversight",
    },
    {
      name: "HR",
      description: "Recruiter / HR staff managing jobs, pipeline, interviews, and offers",
    },
    {
      name: "CANDIDATE",
      description: "Applicant managing profile, resumes, applications, and offers",
    },
  ];

  for (const r of roles) {
    await Role.updateOne(
      { name: r.name },
      { $setOnInsert: { name: r.name, description: r.description, status: "active" } },
      { upsert: true }
    );
  }

  await Company.updateOne(
    { slug: "qveto-systems" },
    {
      $setOnInsert: {
        name: "Qveto Systems Inc.",
        slug: "qveto-systems",
        email: "hr@qveto-systems.example.invalid",
        industry: "Enterprise SaaS",
        location: "Remote",
        status: "active",
      },
    },
    { upsert: true }
  );
}
