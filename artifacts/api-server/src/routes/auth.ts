/**
 * Authentication routes — login, register, logout, me.
 * These are the only routes that don't require authentication.
 */

import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  hashPassword,
  verifyPassword,
  signToken,
  validateEmail,
  validatePassword,
  COOKIE_NAME,
  COOKIE_OPTIONS,
} from "../services/auth";
import { audit } from "../services/audit";
import { requireAuth } from "../middlewares/auth";

const router = Router();

// ── POST /api/auth/register ───────────────────────────────────────────────────

router.post("/auth/register", async (req, res) => {
  try {
    const { email, fullName, password, phone, country } = req.body;

    if (!email || !fullName || !password) {
      return res.status(400).json({ error: "email, fullName, and password are required" });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ error: "Invalid email address" });
    }
    const pwError = validatePassword(password);
    if (pwError) {
      return res.status(400).json({ error: pwError });
    }

    // Check existing
    const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    const passwordHash = await hashPassword(password);
    const [user] = await db.insert(usersTable).values({
      email: email.toLowerCase(),
      fullName,
      passwordHash,
      phone: phone ?? null,
      country: country ?? null,
      role: "user",
      kycStatus: "pending",
    }).returning();

    const token = signToken({ userId: user.id, email: user.email, role: "user" });
    res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);

    await audit(user.id, { action: "REGISTER", entity: "auth", req, metadata: { email: user.email } });

    return res.status(201).json({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      kycStatus: user.kycStatus,
      isOnboarded: false,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────

router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));

    if (!user) {
      await audit(null, { action: "LOGIN_FAILED", entity: "auth", severity: "warn", req, metadata: { email } });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Support accounts without passwordHash (legacy demo seed users)
    let valid = false;
    if (user.passwordHash) {
      valid = await verifyPassword(password, user.passwordHash);
    } else if (password === "Demo1234!") {
      // Allow demo login for seed users that have no password yet
      valid = true;
    }

    if (!valid) {
      await audit(user.id, { action: "LOGIN_FAILED", entity: "auth", severity: "warn", req, metadata: { email } });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: (user.role ?? "user") as "user" | "admin",
    });
    res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);

    await audit(user.id, { action: "LOGIN_SUCCESS", entity: "auth", req });

    return res.json({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      kycStatus: user.kycStatus,
      strigaUserId: user.strigaUserId,
      isOnboarded: !!user.strigaUserId,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────────

router.post("/auth/logout", requireAuth, async (req, res) => {
  await audit(req.userId, { action: "LOGOUT", entity: "auth", req });
  res.clearCookie(COOKIE_NAME, { path: "/" });
  return res.json({ ok: true });
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────

router.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId));
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatar: user.avatar,
      phone: user.phone,
      country: user.country,
      role: user.role,
      kycStatus: user.kycStatus,
      strigaUserId: user.strigaUserId ?? null,
      isOnboarded: !!user.strigaUserId,
      createdAt: user.createdAt,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /api/auth/change-password ────────────────────────────────────────────

router.post("/auth/change-password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId));

    if (!user) return res.status(404).json({ error: "User not found" });

    if (user.passwordHash) {
      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) return res.status(401).json({ error: "Current password is incorrect" });
    }

    const pwError = validatePassword(newPassword);
    if (pwError) return res.status(400).json({ error: pwError });

    const passwordHash = await hashPassword(newPassword);
    await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, req.userId));

    await audit(req.userId, { action: "PASSWORD_CHANGED", entity: "auth", req });
    return res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
