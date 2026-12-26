import crypto from "node:crypto";
import { Router, type Response } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import { authenticate, requireRole } from "../middleware/auth.js";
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
 * Public registration creates a CANDIDATE user and empty candidate_profiles record.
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
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query("SELECT id FROM users WHERE email = $1", [
      email,
    ]);
    if (existing.rows.length > 0) {
      await client.query("ROLLBACK");
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const roleResult = await client.query<{ id: string }>(
      "SELECT id FROM roles WHERE name = 'CANDIDATE' LIMIT 1"
    );
    const candidateRoleId = roleResult.rows[0]?.id;
    if (!candidateRoleId) {
      await client.query("ROLLBACK");
      res.status(500).json({ error: "CANDIDATE role is not configured in database" });
      return;
    }

    const passwordHash = await hashPassword(password);
    const userInsert = await client.query<{
      id: string;
      email: string;
      full_name: string;
      company_id: string | null;
    }>(
      `INSERT INTO users (role_id, email, password_hash, full_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name, company_id`,
      [candidateRoleId, email, passwordHash, fullName]
    );

    const created = userInsert.rows[0];
    await client.query(
      "INSERT INTO candidate_profiles (user_id) VALUES ($1)",
      [created.id]
    );

    await client.query("COMMIT");

    const user: AuthenticatedUser = {
      id: created.id,
      email: created.email,
      fullName: created.full_name,
      role: "CANDIDATE",
      companyId: created.company_id,
    };

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookie(res, token);

    res.status(201).json({ user, token });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Register error:", err);
    res.status(500).json({ error: "Failed to register account" });
  } finally {
    client.release();
  }
});

/**
 * POST /api/auth/login
 * Authenticates an existing user and issues an httpOnly cookie + JWT token.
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
    const result = await pool.query<{
      id: string;
      email: string;
      full_name: string;
      password_hash: string;
      role: UserRole;
      company_id: string | null;
      is_active: boolean;
    }>(
      `SELECT u.id, u.email, u.full_name, u.password_hash, r.name AS role, u.company_id, u.is_active
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = $1`,
      [email]
    );

    const row = result.rows[0];
    if (!row) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    if (!row.is_active) {
      res.status(403).json({ error: "Account is deactivated" });
      return;
    }

    const valid = await verifyPassword(password, row.password_hash);
    if (!valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const user: AuthenticatedUser = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      companyId: row.company_id,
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
 * Verifies a Supabase OAuth access token, provisions/looks up the local PostgreSQL
 * user (defaulting new OAuth users to CANDIDATE), and issues an ats_token cookie + JWT.
 */
router.post("/supabase-exchange", async (req, res) => {
  const accessToken =
    typeof req.body?.accessToken === "string" ? req.body.accessToken.trim() : "";

  if (!accessToken) {
    res.status(400).json({ error: "Supabase accessToken is required" });
    return;
  }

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
      user_metadata?: {
        full_name?: string;
        name?: string;
      };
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
    const fullName = rawName.trim().slice(0, 160) || "Candidate User";

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const existingRes = await client.query<{
        id: string;
        email: string;
        full_name: string;
        role: UserRole;
        company_id: string | null;
        is_active: boolean;
      }>(
        `SELECT u.id, u.email, u.full_name, r.name AS role, u.company_id, u.is_active
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.email = $1`,
        [email]
      );

      let user: AuthenticatedUser;
      const existing = existingRes.rows[0];

      if (existing) {
        if (!existing.is_active) {
          await client.query("ROLLBACK");
          res.status(403).json({ error: "Account is deactivated" });
          return;
        }
        user = {
          id: existing.id,
          email: existing.email,
          fullName: existing.full_name,
          role: existing.role,
          companyId: existing.company_id,
        };
      } else {
        const roleRes = await client.query<{ id: string }>(
          "SELECT id FROM roles WHERE name = 'CANDIDATE' LIMIT 1"
        );
        const candidateRoleId = roleRes.rows[0]?.id;
        if (!candidateRoleId) {
          await client.query("ROLLBACK");
          res.status(500).json({ error: "CANDIDATE role is not configured" });
          return;
        }

        const randomSecret = crypto.randomBytes(32).toString("hex");
        const passwordHash = await hashPassword(randomSecret);
        const inserted = await client.query<{
          id: string;
          email: string;
          full_name: string;
          company_id: string | null;
        }>(
          `INSERT INTO users (role_id, email, password_hash, full_name)
           VALUES ($1, $2, $3, $4)
           RETURNING id, email, full_name, company_id`,
          [candidateRoleId, email, passwordHash, fullName]
        );

        const created = inserted.rows[0];
        await client.query(
          "INSERT INTO candidate_profiles (user_id) VALUES ($1)",
          [created.id]
        );

        user = {
          id: created.id,
          email: created.email,
          fullName: created.full_name,
          role: "CANDIDATE",
          companyId: created.company_id,
        };
      }

      await client.query("COMMIT");

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });
      setAuthCookie(res, token);
      res.json({ user, token });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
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
 * Lightweight verification endpoint confirming server-side RBAC enforcement.
 */
router.get("/rbac-check/admin", authenticate, requireRole(["ADMIN"]), (req, res) => {
  res.json({ ok: true, role: req.user?.role });
});

export default router;
