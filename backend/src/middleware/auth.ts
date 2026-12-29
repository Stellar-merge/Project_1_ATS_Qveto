import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { connectMongo } from "../config/db.js";
import { env } from "../config/env.js";
import { User, type IRole } from "../models/index.js";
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

async function resolveUserFromToken(token: string): Promise<AuthenticatedUser | null> {
  const decoded = verifyAuthToken(token);
  if (!mongoose.isValidObjectId(decoded.sub)) {
    return null;
  }

  await connectMongo();
  const userDoc = await User.findById(decoded.sub)
    .populate<{ roleId: IRole }>("roleId")
    .lean();

  if (!userDoc || userDoc.status !== "active" || !userDoc.roleId) {
    return null;
  }

  return {
    id: String(userDoc._id),
    email: userDoc.email,
    fullName: userDoc.name,
    role: userDoc.roleId.name,
    companyId: userDoc.companyId ? String(userDoc.companyId) : null,
  };
}

/**
 * Verifies the caller's JWT (from Authorization header or httpOnly cookie),
 * checks active status in MongoDB, and attaches `req.user`.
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
    const user = await resolveUserFromToken(token);
    if (!user) {
      res.status(401).json({ error: "Invalid or inactive session" });
      return;
    }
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
    const user = await resolveUserFromToken(token);
    if (user) {
      req.user = user;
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
