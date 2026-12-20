import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { JwtPayload } from "../types/auth.js";

const BCRYPT_ROUNDS = 12;

/** Hashes a plaintext password using bcrypt. */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

/** Verifies a plaintext password against a stored bcrypt hash. */
export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash.startsWith("$2")) {
    return false;
  }
  return bcrypt.compare(plainPassword, storedHash);
}

/** Signs a JWT access token for an authenticated user. */
export function signAuthToken(payload: JwtPayload): string {
  if (!env.jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
  }
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.jwtSecret, options);
}

/** Verifies a JWT access token and returns its decoded payload. */
export function verifyAuthToken(token: string): JwtPayload {
  if (!env.jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return jwt.verify(token, env.jwtSecret) as JwtPayload;
}
