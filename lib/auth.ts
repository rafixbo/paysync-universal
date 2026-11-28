// Auth: scrypt password hashing (node:crypto) + JWT in an httpOnly cookie.
// JWT_SECRET comes from env; dev fallback warns in console and must never
// be used in production. No secrets are committed anywhere.

import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { loadDb, type User } from "./store";

const COOKIE = "paysync_session";

export function jwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (!s) {
    console.warn("[paysync] WARNING: JWT_SECRET is not set — using an insecure dev fallback. Set JWT_SECRET in production.");
    return "dev-only-insecure-secret-change-me-in-production";
  }
  return s;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [, salt, hash] = stored.split(":");
    const calc = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(calc, "hex"));
  } catch { return false; }
}

export function generateApiKey(): { key: string; prefix: string } {
  const key = `psk_live_${crypto.randomBytes(32).toString("hex")}`;
  return { key, prefix: key.slice(0, 12) };
}

export function signSession(user: User): string {
  return jwt.sign({ sub: user.id, email: user.email, isAdmin: user.isAdmin }, jwtSecret(), { expiresIn: "7d" });
}
export function setSessionCookie(token: string) {
  cookies().set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}
export function clearSessionCookie() {
  cookies().set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function currentUser(): Promise<User | null> {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, jwtSecret()) as { sub: string };
    const db = await loadDb();
    const u = db.users.find((x) => x.id === payload.sub);
    return u && !u.isDisabled ? u : null;
  } catch { return null; }
}

export function requireAdmin(u: User | null): u is User {
  return !!u && u.isAdmin;
}
