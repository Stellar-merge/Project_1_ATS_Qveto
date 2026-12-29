import crypto from "node:crypto";
import { Router, type Response } from "express";
import { z } from "zod";
import { connectMongo } from "../config/db.js";
import { env } from "../config/env.js";
import { ensureBootstrapData } from "../db/bootstrap.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  CandidateProfile,
  Company,
  Role,
  User,
  type IRole,
} from "../models/index.js";
import type { AuthenticatedUser, UserRole } from "../types/auth.js";
import { hashPassword, signAuthToken, verifyPassword } from "../utils/auth.js";

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(160),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

const supabaseExchangeSchema = z.object({
  accessToken: z.string().trim().min(1, "Supabase accessToken is required"),
  role: z.enum(["CANDIDATE", "HR"]).default("CANDIDATE"),
});

function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production",
    maxAge: 24 * 60 * 60 * 1000,
    path: "/",
  });
}

/**
 * POST /api/auth/register
 * Public registration creates a CANDIDATE user and CandidateProfile in MongoDB.
 */
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid registration input",
    });
    return;
  }

  const { fullName, email, password } = parsed.data;

  try {
    await ensureBootstrapData();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const candidateRole = await Role.findOne({ name: "CANDIDATE" }).lean();
    if (!candidateRole) {
      res.status(500).json({ error: "CANDIDATE role is not configured" });
      return;
    }

    const passwordHash = await hashPassword(password);
    const createdUser = await User.create({
      name: fullName,
      email,
      passwordHash,
      roleId: candidateRole._id,
      companyId: null,
      status: "active",
    });

    await CandidateProfile.create({ userId: createdUser._id });

    const user: AuthenticatedUser = {
      id: String(createdUser._id),
      email: createdUser.email,
      fullName: createdUser.name,
      role: "CANDIDATE",
      companyId: null,
    };

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookie(res, token);
    res.status(201).json({ user, token });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Failed to register account" });
  }
});

/**
 * POST /api/auth/login
 */
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid login credentials",
    });
    return;
  }

  const { email, password } = parsed.data;

  try {
    await connectMongo();
    const userDoc = await User.findOne({ email })
      .select("+passwordHash")
      .populate<{ roleId: IRole }>("roleId")
      .lean();

    if (!userDoc) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    if (userDoc.status !== "active") {
      res.status(403).json({ error: "Account is deactivated" });
      return;
    }

    const valid = await verifyPassword(password, userDoc.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const roleName = userDoc.roleId?.name ?? "CANDIDATE";
    const user: AuthenticatedUser = {
      id: String(userDoc._id),
      email: userDoc.email,
      fullName: userDoc.name,
      role: roleName,
      companyId: userDoc.companyId ? String(userDoc.companyId) : null,
    };

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookie(res, token);
    res.json({ user, token });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to log in" });
  }
});

/**
 * POST /api/auth/supabase-exchange
 * Verifies a Supabase Google OAuth token, provisions/updates the MongoDB user
 * with the selected role (CANDIDATE or HR), and issues an ats_token cookie + JWT.
 */
router.post("/supabase-exchange", async (req, res) => {
  const parsed = supabaseExchangeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid OAuth exchange payload",
    });
    return;
  }

  const { accessToken, role: requestedRole } = parsed.data;

  if (!env.supabaseUrl || !env.supabasePublishableKey) {
    res.status(500).json({
      error: "Supabase URL and publishable key are not configured on the backend",
    });
    return;
  }

  try {
    const supaRes = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: env.supabasePublishableKey,
      },
    });

    if (!supaRes.ok) {
      res.status(401).json({ error: "Invalid or expired Supabase session" });
      return;
    }

    const supaUser = (await supaRes.json()) as {
      email?: string;
      user_metadata?: { full_name?: string; name?: string };
    };

    const email = supaUser.email?.trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: "Google account did not return an email address" });
      return;
    }

    const rawName =
      supaUser.user_metadata?.full_name ??
      supaUser.user_metadata?.name ??
      email.split("@")[0];
    const fullName = rawName.trim().slice(0, 160) || "ATS User";

    await ensureBootstrapData();

    const targetRole = await Role.findOne({ name: requestedRole }).lean();
    if (!targetRole) {
      res.status(500).json({ error: `${requestedRole} role is not configured` });
      return;
    }

    let defaultCompanyId = null;
    if (requestedRole === "HR") {
      const comp = await Company.findOne({ status: "active" }).sort({ createdAt: 1 }).lean();
      defaultCompanyId = comp?._id ?? null;
    }

    const existing = await User.findOne({ email })
      .populate<{ roleId: IRole }>("roleId");

    let user: AuthenticatedUser;

    if (existing) {
      if (existing.status !== "active") {
        res.status(403).json({ error: "Account is deactivated" });
        return;
      }

      const currentRole = existing.roleId?.name ?? "CANDIDATE";
      const effectiveRole: UserRole =
        currentRole === "ADMIN" ? "ADMIN" : requestedRole;
      const effectiveCompanyId =
        effectiveRole === "HR"
          ? existing.companyId ?? defaultCompanyId
          : existing.companyId ?? null;

      if (currentRole !== "ADMIN" && currentRole !== requestedRole) {
        existing.set("roleId", targetRole._id);
        existing.companyId = effectiveCompanyId;
        await existing.save();

        if (requestedRole === "CANDIDATE") {
          await CandidateProfile.updateOne(
            { userId: existing._id },
            { $setOnInsert: { userId: existing._id } },
            { upsert: true }
          );
        }
      }

      user = {
        id: String(existing._id),
        email: existing.email,
        fullName: existing.name,
        role: effectiveRole,
        companyId: effectiveCompanyId ? String(effectiveCompanyId) : null,
      };
    } else {
      const randomSecret = crypto.randomBytes(32).toString("hex");
      const passwordHash = await hashPassword(randomSecret);

      const created = await User.create({
        name: fullName,
        email,
        passwordHash,
        roleId: targetRole._id,
        companyId: defaultCompanyId,
        status: "active",
      });

      if (requestedRole === "CANDIDATE") {
        await CandidateProfile.create({ userId: created._id });
      }

      user = {
        id: String(created._id),
        email: created.email,
        fullName: created.name,
        role: requestedRole,
        companyId: created.companyId ? String(created.companyId) : null,
      };
    }

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookie(res, token);
    res.json({ user, token });
  } catch (err) {
    console.error("Supabase exchange error:", err);
    res.status(500).json({ error: "Failed to complete Google sign-in" });
  }
});

/**
 * POST /api/auth/logout
 */
router.post("/logout", (_req, res) => {
  res.clearCookie(env.cookieName, { path: "/" });
  res.json({ message: "Logged out successfully" });
});

/**
 * GET /api/auth/me
 */
router.get("/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

/**
 * GET /api/auth/rbac-check/admin
 */
router.get("/rbac-check/admin", authenticate, requireRole(["ADMIN"]), (req, res) => {
  res.json({ ok: true, role: req.user?.role });
});

export default router;
