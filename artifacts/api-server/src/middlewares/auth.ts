/**
 * Authentication & authorization middleware.
 *
 * requireAuth  — Validates JWT from cookie or Authorization header.
 *                Sets req.userId, req.userRole, req.userEmail.
 *                Returns 401 if token is missing or invalid.
 *
 * requireAdmin — Must be used after requireAuth.
 *                Returns 403 if role !== 'admin'.
 */

import type { Request, Response, NextFunction } from "express";
import { verifyToken, COOKIE_NAME } from "../services/auth";

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // 1. Try httpOnly cookie
  let token: string | undefined = req.cookies?.[COOKIE_NAME];

  // 2. Fallback: Bearer token in Authorization header (useful for tests/scripts)
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    res.status(401).json({ error: "Authentication required", code: "UNAUTHORIZED" });
    return;
  }

  try {
    const payload = verifyToken(token);
    req.userId = payload.userId;
    req.userRole = payload.role;
    req.userEmail = payload.email;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token", code: "TOKEN_INVALID" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.userRole !== "admin") {
    res.status(403).json({ error: "Admin access required", code: "FORBIDDEN" });
    return;
  }
  next();
}
