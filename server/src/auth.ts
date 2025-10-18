import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
const STAFF_EXTRA = (process.env.STAFF_EXTRA_DOMAINS ?? "demo.local")
  .split(",")
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

const isCitizenEmailOk = (email: string) => /@gmail\.com$/i.test(email);
const isStaffEmailOk = (email: string) =>
  /@([a-z0-9-]+\.)*bel\.tr$/i.test(email) ||
  STAFF_EXTRA.some((d) => email.toLowerCase().endsWith("@" + d));

// 8+ karakter, 1 büyük harf, 1 rakam, 1 sembol
const isPasswordStrong = (pwd: string) =>
  /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pwd);

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
export type JwtUser = { id: number; role: "citizen" | "staff" };
export function signToken(user: JwtUser) {
  return jwt.sign(user, JWT_SECRET, { expiresIn: "7d" });
}
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return res.status(401).json({ error: "missing token" });
  try {
    (req as any).user = jwt.verify(token, JWT_SECRET) as JwtUser;
    next();
  } catch {
    return res.status(401).json({ error: "invalid token" });
  }
}
export function requireStaff(req: Request, res: Response, next: NextFunction) {
  const u = (req as any).user as JwtUser | undefined;
  if (!u) return res.status(401).json({ error: "unauthenticated" });
  if (u.role !== "staff") return res.status(403).json({ error: "forbidden" });
  next();
}
