/**
 * Admin routes — platform management, user administration, and audit log viewer.
 * All routes require requireAuth + requireAdmin middleware (applied in routes/index.ts).
 */

import { Router } from "express";
import { db, usersTable, transactionsTable, walletsTable, virtualCardsTable, kycTable, auditLogsTable } from "@workspace/db";
import { eq, desc, sql, and, count, sum, gte } from "drizzle-orm";
import { hashPassword } from "../services/auth";
import { audit } from "../services/audit";

const router = Router();

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
router.get("/admin/stats", async (req, res) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      userCount,
      activeCardCount,
      txVolume30d,
      txCount30d,
      kycStats,
      recentAuditLogs,
    ] = await Promise.all([
      db.select({ count: count() }).from(usersTable),
      db.select({ count: count() }).from(virtualCardsTable).where(eq(virtualCardsTable.status, "active")),
      db.select({ total: sum(transactionsTable.amount) })
        .from(transactionsTable)
        .where(and(eq(transactionsTable.status, "completed"), gte(transactionsTable.createdAt, thirtyDaysAgo))),
      db.select({ count: count() })
        .from(transactionsTable)
        .where(gte(transactionsTable.createdAt, thirtyDaysAgo)),
      db.select({ status: kycTable.status, count: count() })
        .from(kycTable)
        .groupBy(kycTable.status),
      db.select().from(auditLogsTable)
        .where(eq(auditLogsTable.severity, "warn"))
        .orderBy(desc(auditLogsTable.createdAt))
        .limit(5),
    ]);

    await audit(req.userId, { action: "ADMIN_AUDIT_VIEWED", entity: "admin", req, metadata: { view: "stats" } });

    return res.json({
      totalUsers: userCount[0]?.count ?? 0,
      activeCards: activeCardCount[0]?.count ?? 0,
      transactionVolume30d: parseFloat(txVolume30d[0]?.total as string ?? "0"),
      transactionCount30d: txCount30d[0]?.count ?? 0,
      kycBreakdown: kycStats.reduce((acc, s) => {
        acc[s.status] = s.count;
        return acc;
      }, {} as Record<string, number>),
      recentSecurityEvents: recentAuditLogs.map(l => ({
        id: l.id,
        action: l.action,
        userId: l.userId,
        severity: l.severity,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /api/admin/users ──────────────────────────────────────────────────────
router.get("/admin/users", async (req, res) => {
  try {
    const users = await db.select({
      id: usersTable.id,
      email: usersTable.email,
      fullName: usersTable.fullName,
      role: usersTable.role,
      kycStatus: usersTable.kycStatus,
      strigaUserId: usersTable.strigaUserId,
      country: usersTable.country,
      createdAt: usersTable.createdAt,
    }).from(usersTable).orderBy(desc(usersTable.createdAt));

    await audit(req.userId, { action: "ADMIN_USER_VIEWED", entity: "admin", req, metadata: { view: "user_list" } });

    return res.json(users.map(u => ({
      ...u,
      isOnboarded: !!u.strigaUserId,
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /api/admin/users/:id ──────────────────────────────────────────────────
router.get("/admin/users/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [user] = await db.select({
      id: usersTable.id,
      email: usersTable.email,
      fullName: usersTable.fullName,
      role: usersTable.role,
      kycStatus: usersTable.kycStatus,
      strigaUserId: usersTable.strigaUserId,
      phone: usersTable.phone,
      country: usersTable.country,
      createdAt: usersTable.createdAt,
    }).from(usersTable).where(eq(usersTable.id, id));

    if (!user) return res.status(404).json({ error: "User not found" });

    const [wallets, cards, txStats] = await Promise.all([
      db.select({ count: count(), totalBalance: sum(walletsTable.balance) })
        .from(walletsTable).where(eq(walletsTable.userId, id)),
      db.select({ count: count() }).from(virtualCardsTable).where(eq(virtualCardsTable.userId, id)),
      db.select({ count: count(), totalVolume: sum(transactionsTable.amount) })
        .from(transactionsTable).where(eq(transactionsTable.userId, id)),
    ]);

    await audit(req.userId, { action: "ADMIN_USER_VIEWED", entity: "user", entityId: id, req });

    return res.json({
      ...user,
      isOnboarded: !!user.strigaUserId,
      stats: {
        walletCount: wallets[0]?.count ?? 0,
        totalBalance: parseFloat(wallets[0]?.totalBalance as string ?? "0"),
        cardCount: cards[0]?.count ?? 0,
        transactionCount: txStats[0]?.count ?? 0,
        transactionVolume: parseFloat(txStats[0]?.totalVolume as string ?? "0"),
      },
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── PATCH /api/admin/users/:id/role ──────────────────────────────────────────
router.patch("/admin/users/:id/role", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { role } = req.body;

    if (!["user", "admin"].includes(role)) {
      return res.status(400).json({ error: "role must be 'user' or 'admin'" });
    }
    if (id === req.userId) {
      return res.status(400).json({ error: "Cannot change your own role" });
    }

    const [updated] = await db.update(usersTable)
      .set({ role })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id, email: usersTable.email, role: usersTable.role });

    if (!updated) return res.status(404).json({ error: "User not found" });

    await audit(req.userId, {
      action: "ADMIN_ROLE_CHANGED",
      entity: "user",
      entityId: id,
      req,
      metadata: { newRole: role, targetEmail: updated.email },
    });

    return res.json(updated);
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /api/admin/users ─────────────────────────────────────────────────────
router.post("/admin/users", async (req, res) => {
  try {
    const { email, fullName, password, role = "user" } = req.body;
    if (!email || !fullName || !password) {
      return res.status(400).json({ error: "email, fullName, and password are required" });
    }
    const passwordHash = await hashPassword(password);
    const [user] = await db.insert(usersTable).values({
      email: email.toLowerCase(), fullName, passwordHash, role,
    }).returning();

    await audit(req.userId, {
      action: "REGISTER",
      entity: "user",
      entityId: user.id,
      req,
      metadata: { createdBy: "admin", email: user.email, role },
    });

    return res.status(201).json({ id: user.id, email: user.email, fullName: user.fullName, role: user.role });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /api/admin/audit-logs ─────────────────────────────────────────────────
router.get("/admin/audit-logs", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string ?? "50"), 200);
    const offset = parseInt(req.query.offset as string ?? "0");
    const severity = req.query.severity as string | undefined;

    const conditions = severity
      ? [eq(auditLogsTable.severity, severity)]
      : [];

    const [logs, totalResult] = await Promise.all([
      db.select().from(auditLogsTable)
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(auditLogsTable.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(auditLogsTable)
        .where(conditions.length ? and(...conditions) : undefined),
    ]);

    return res.json({
      total: totalResult[0]?.count ?? 0,
      limit,
      offset,
      logs: logs.map(l => ({
        id: l.id,
        userId: l.userId,
        action: l.action,
        entity: l.entity,
        entityId: l.entityId,
        metadata: l.metadata ? JSON.parse(l.metadata) : null,
        ipAddress: l.ipAddress,
        userAgent: l.userAgent,
        severity: l.severity,
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /api/admin/transactions ───────────────────────────────────────────────
router.get("/admin/transactions", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string ?? "100"), 500);
    const offset = parseInt(req.query.offset as string ?? "0");

    const txs = await db.select().from(transactionsTable)
      .orderBy(desc(transactionsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db.select({ count: count() }).from(transactionsTable);

    return res.json({
      total: totalResult?.count ?? 0,
      transactions: txs.map(t => ({
        id: t.id,
        userId: t.userId,
        type: t.type,
        amount: parseFloat(t.amount as string),
        currency: t.currency,
        status: t.status,
        description: t.description,
        fee: t.fee ? parseFloat(t.fee as string) : null,
        createdAt: t.createdAt,
      })),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
