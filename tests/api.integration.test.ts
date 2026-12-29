import assert from "node:assert/strict";
import fs from "node:fs";
import type { Server } from "node:http";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { app } from "../backend/src/app.js";
import { connectMongo } from "../backend/src/config/db.js";
import { ensureBootstrapData } from "../backend/src/db/bootstrap.js";
import {
  Application,
  ApplicationStageHistory,
  CandidateProfile,
  Company,
  Job,
  ResumeMetadata,
  Role,
  User,
} from "../backend/src/models/index.js";
import { hashPassword } from "../backend/src/utils/auth.js";

let server: Server;
let baseUrl = "";

const runTag = Date.now();
const candidateEmail = `test.cand.${runTag}@ats-qveto.invalid`;
const otherCandidateEmail = `test.cand2.${runTag}@ats-qveto.invalid`;
const hrEmail = `test.hr.${runTag}@ats-qveto.invalid`;
const adminEmail = `test.admin.${runTag}@ats-qveto.invalid`;
const testPassword = "TestPassword!2026";

let candidateToken = "";
let otherCandidateToken = "";
let hrToken = "";
let adminToken = "";
let createdJobId = "";
let createdResumeId = "";
let createdApplicationId = "";

const createdUserIds: string[] = [];

before(async () => {
  await connectMongo();
  await ensureBootstrapData();

  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
      }
      resolve();
    });
  });

  const pwHash = await hashPassword(testPassword);
  const company = await Company.findOne({ slug: "qveto-systems" }).lean();
  const [hrRole, adminRole] = await Promise.all([
    Role.findOne({ name: "HR" }).lean(),
    Role.findOne({ name: "ADMIN" }).lean(),
  ]);

  const hrUser = await User.create({
    name: "Test HR",
    email: hrEmail,
    passwordHash: pwHash,
    roleId: hrRole!._id,
    companyId: company!._id,
    status: "active",
  });
  createdUserIds.push(String(hrUser._id));

  const adminUser = await User.create({
    name: "Test Admin",
    email: adminEmail,
    passwordHash: pwHash,
    roleId: adminRole!._id,
    companyId: company!._id,
    status: "active",
  });
  createdUserIds.push(String(adminUser._id));
});

after(async () => {
  try {
    if (createdResumeId) {
      const rm = await ResumeMetadata.findById(createdResumeId).lean();
      if (rm?.fileUrl) {
        const filePath = path.resolve(
          process.cwd(),
          "../uploads",
          path.basename(rm.fileUrl)
        );
        if (fs.existsSync(filePath)) {
          await fs.promises.unlink(filePath);
        }
      }
      await ResumeMetadata.deleteOne({ _id: createdResumeId });
    }
    if (createdApplicationId) {
      await ApplicationStageHistory.deleteMany({
        applicationId: createdApplicationId,
      });
      await Application.deleteOne({ _id: createdApplicationId });
    }
    if (createdJobId) {
      await Job.deleteOne({ _id: createdJobId });
    }
    if (createdUserIds.length > 0) {
      await CandidateProfile.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.connection.close(true);
  }
});

describe("ATS Qveto — Live MongoDB API & RBAC Integration", () => {
  it("GET /api/health reports connected MongoDB", async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.database, "connected");
  });

  it("registers candidates, prevents duplicates, and logs in all 3 roles", async () => {
    const reg1 = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test Candidate One",
        email: candidateEmail,
        password: testPassword,
      }),
    });
    assert.equal(reg1.status, 201);
    const reg1Body = await reg1.json();
    candidateToken = reg1Body.token;
    createdUserIds.push(reg1Body.user.id);
    assert.equal(reg1Body.user.role, "CANDIDATE");

    const dupReg = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Duplicate Candidate",
        email: candidateEmail,
        password: testPassword,
      }),
    });
    assert.equal(dupReg.status, 409);

    const reg2 = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test Candidate Two",
        email: otherCandidateEmail,
        password: testPassword,
      }),
    });
    assert.equal(reg2.status, 201);
    const reg2Body = await reg2.json();
    otherCandidateToken = reg2Body.token;
    createdUserIds.push(reg2Body.user.id);

    const hrLogin = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: hrEmail, password: testPassword }),
    });
    assert.equal(hrLogin.status, 200);
    hrToken = (await hrLogin.json()).token;

    const adminLogin = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: adminEmail, password: testPassword }),
    });
    assert.equal(adminLogin.status, 200);
    adminToken = (await adminLogin.json()).token;
  });

  it("enforces server-side RBAC on /api/auth/me and /api/auth/rbac-check/admin", async () => {
    const unauth = await fetch(`${baseUrl}/auth/me`);
    assert.equal(unauth.status, 401);

    const candAdminCheck = await fetch(`${baseUrl}/auth/rbac-check/admin`, {
      headers: { Authorization: `Bearer ${candidateToken}` },
    });
    assert.equal(candAdminCheck.status, 403);

    const hrAdminCheck = await fetch(`${baseUrl}/auth/rbac-check/admin`, {
      headers: { Authorization: `Bearer ${hrToken}` },
    });
    assert.equal(hrAdminCheck.status, 403);

    const adminCheck = await fetch(`${baseUrl}/auth/rbac-check/admin`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminCheck.status, 200);
  });

  it("manages jobs lifecycle (HR creates/publishes; Candidate denied mutation)", async () => {
    const candCreate = await fetch(`${baseUrl}/jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${candidateToken}`,
      },
      body: JSON.stringify({
        title: "Unauthorized Job",
        description: "This should be rejected by server-side RBAC.",
      }),
    });
    assert.equal(candCreate.status, 403);

    const hrCreate = await fetch(`${baseUrl}/jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${hrToken}`,
      },
      body: JSON.stringify({
        title: `Integration Test Engineer ${runTag}`,
        department: "Engineering",
        location: "Remote",
        employmentType: "FULL_TIME",
        status: "draft",
        salaryMin: 90000,
        salaryMax: 120000,
        description:
          "Build and verify TypeScript, MongoDB, and Node.js services with automated tests.",
        requirements: ["TypeScript", "MongoDB", "Node.js"],
      }),
    });
    assert.equal(hrCreate.status, 201);
    createdJobId = (await hrCreate.json()).job.id;

    const publicDraftGet = await fetch(`${baseUrl}/jobs/${createdJobId}`);
    assert.equal(publicDraftGet.status, 404);

    const publishRes = await fetch(`${baseUrl}/jobs/${createdJobId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${hrToken}`,
      },
      body: JSON.stringify({ status: "published" }),
    });
    assert.equal(publishRes.status, 200);

    const publicPublishedGet = await fetch(`${baseUrl}/jobs/${createdJobId}`);
    assert.equal(publicPublishedGet.status, 200);
  });

  it("updates candidate profile, uploads private resume, and enforces download RBAC", async () => {
    const putProfile = await fetch(`${baseUrl}/candidate/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${candidateToken}`,
      },
      body: JSON.stringify({
        headline: "Full-Stack TypeScript Engineer",
        location: "Remote",
        yearsExperience: 4,
        skills: ["TypeScript", "MongoDB", "Next.js"],
        portfolioUrl: "https://example.invalid/portfolio",
        summary: "Building reliable web applications.",
      }),
    });
    assert.equal(putProfile.status, 200);

    const badForm = new FormData();
    badForm.append(
      "file",
      new Blob(["MZ"], { type: "application/octet-stream" }),
      "malware.exe"
    );
    const badUpload = await fetch(`${baseUrl}/resumes/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${candidateToken}` },
      body: badForm,
    });
    assert.equal(badUpload.status, 400);

    const goodForm = new FormData();
    goodForm.append(
      "file",
      new Blob(
        [
          "Experience\nBuilt TypeScript and MongoDB APIs improving latency by 40%.\nEducation\nB.S. Computer Science\nSkills\nTypeScript, Node.js",
        ],
        { type: "text/plain" }
      ),
      "test-resume.txt"
    );
    goodForm.append("jobId", createdJobId);

    const goodUpload = await fetch(`${baseUrl}/resumes/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${candidateToken}` },
      body: goodForm,
    });
    assert.equal(goodUpload.status, 201);
    const uploadBody = await goodUpload.json();
    createdResumeId = uploadBody.resume.id;
    assert.ok(uploadBody.analysis.overallScore > 0);

    const ownerDl = await fetch(
      `${baseUrl}/resumes/${createdResumeId}/download`,
      { headers: { Authorization: `Bearer ${candidateToken}` } }
    );
    assert.equal(ownerDl.status, 200);

    const otherDl = await fetch(
      `${baseUrl}/resumes/${createdResumeId}/download`,
      { headers: { Authorization: `Bearer ${otherCandidateToken}` } }
    );
    assert.equal(otherDl.status, 403);
  });

  it("submits application, blocks duplicates, and enforces HR pipeline transitions + audit trail", async () => {
    const applyRes = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${candidateToken}`,
      },
      body: JSON.stringify({
        jobId: createdJobId,
        resumeId: createdResumeId,
        coverNote: "Excited to join the engineering team.",
      }),
    });
    assert.equal(applyRes.status, 201);
    const applyBody = await applyRes.json();
    createdApplicationId = applyBody.application.id;
    assert.equal(applyBody.application.stage, "Applied");
    assert.equal(applyBody.application.stageHistory.length, 1);

    const dupApply = await fetch(`${baseUrl}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${candidateToken}`,
      },
      body: JSON.stringify({ jobId: createdJobId, resumeId: createdResumeId }),
    });
    assert.equal(dupApply.status, 409);

    const candHr = await fetch(`${baseUrl}/hr/applications`, {
      headers: { Authorization: `Bearer ${candidateToken}` },
    });
    assert.equal(candHr.status, 403);

    const badTransition = await fetch(
      `${baseUrl}/hr/applications/${createdApplicationId}/stage`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${hrToken}`,
        },
        body: JSON.stringify({ stage: "Offered" }),
      }
    );
    assert.equal(badTransition.status, 400);

    const goodTransition = await fetch(
      `${baseUrl}/hr/applications/${createdApplicationId}/stage`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${hrToken}`,
        },
        body: JSON.stringify({
          stage: "Screening",
          notes: "Strong TypeScript & MongoDB match.",
        }),
      }
    );
    assert.equal(goodTransition.status, 200);
    const transitionBody = await goodTransition.json();
    assert.equal(transitionBody.application.stage, "Screening");
    assert.equal(transitionBody.application.stageHistory.length, 2);
    assert.equal(
      transitionBody.application.stageHistory[1].fromStage,
      "Applied"
    );
    assert.equal(
      transitionBody.application.stageHistory[1].toStage,
      "Screening"
    );
  });
});
