import type { NextFunction, Request, Response } from "express";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import type { AuthenticatedUser, UserRole } from "../types/auth.js";
import { verifyAuthToken } from "../utils/auth.js";

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies?.[env.cookieName];
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

/**
 * Verifies the caller's JWT (from Authorization header or httpOnly cookie),
 * checks active status in PostgreSQL, and attaches `req.user`.
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const decoded = verifyAuthToken(token);
    const result = await pool.query<{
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
       WHERE u.id = $1`,
      [decoded.sub]
    );

    const row = result.rows[0];
    if (!row || !row.is_active) {
      res.status(401).json({ error: "Invalid or inactive session" });
      return;
    }

    const user: AuthenticatedUser = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      companyId: row.company_id,
    };
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

/**
 * Optionally authenticates the caller if a valid token is present.
 * Leaves `req.user` undefined for unauthenticated or invalid-token requests.
 */
export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = verifyAuthToken(token);
    const result = await pool.query<{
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
       WHERE u.id = $1`,
      [decoded.sub]
    );

    const row = result.rows[0];
    if (row && row.is_active) {
      req.user = {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        companyId: row.company_id,
      };
    }
  } catch {
    // Public routes proceed unauthenticated when token is invalid/expired
  }
  next();
}

/**
 * Enforces server-side role-based access control on authenticated routes.
 */
export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: "Forbidden: insufficient role permissions",
      });
      return;
    }
    next();
  };
}
