import { Router } from "express";
import { db } from "@workspace/db";
import { virtualCardsTable, paymentsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

function randomLast4() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function formatCard(c: typeof virtualCardsTable.$inferSelect) {
  return {
    id: c.id,
    label: c.label,
    last4: c.last4,
    network: c.network,
    status: c.status,
    color: c.color,
    walletId: c.walletId,
    spendLimitMonthly: c.spendLimitMonthly ? parseFloat(c.spendLimitMonthly as string) : null,
    spentThisMonth: parseFloat(c.spentThisMonth as string),
    expiryMonth: c.expiryMonth,
    expiryYear: c.expiryYear,
    createdAt: c.createdAt,
  };
}

router.get("/cards", async (req, res) => {
  try {
    const cards = await db.select().from(virtualCardsTable).where(eq(virtualCardsTable.userId, 1)).orderBy(desc(virtualCardsTable.createdAt));
    return res.json(cards.map(formatCard));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/cards", async (req, res) => {
  try {
    const { label, network, walletId, spendLimitMonthly, color } = req.body;
    const now = new Date();
    const [card] = await db.insert(virtualCardsTable).values({
      userId: 1,
      label,
      last4: randomLast4(),
      network,
      status: "active",
      color: color ?? null,
      walletId: walletId ?? null,
      spendLimitMonthly: spendLimitMonthly ? String(spendLimitMonthly) : null,
      spentThisMonth: "0",
      expiryMonth: now.getMonth() + 1,
      expiryYear: now.getFullYear() + 3,
    }).returning();
    return res.status(201).json(formatCard(card));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/cards/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [card] = await db.select().from(virtualCardsTable).where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)));
    if (!card) return res.status(404).json({ error: "Card not found" });
    return res.json(formatCard(card));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/cards/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { label, status, spendLimitMonthly, color, walletId } = req.body;
    const updates: Record<string, unknown> = {};
    if (label !== undefined) updates.label = label;
    if (status !== undefined) updates.status = status;
    if (spendLimitMonthly !== undefined) updates.spendLimitMonthly = spendLimitMonthly !== null ? String(spendLimitMonthly) : null;
    if (color !== undefined) updates.color = color;
    if (walletId !== undefined) updates.walletId = walletId;

    const [updated] = await db.update(virtualCardsTable).set(updates).where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1))).returning();
    if (!updated) return res.status(404).json({ error: "Card not found" });
    return res.json(formatCard(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/cards/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.update(virtualCardsTable).set({ status: "cancelled" }).where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/payments", async (req, res) => {
  try {
    const { cardId } = req.query;
    const payments = cardId
      ? await db.select().from(paymentsTable).where(eq(paymentsTable.cardId, parseInt(cardId as string))).orderBy(desc(paymentsTable.createdAt))
      : await db.select().from(paymentsTable).orderBy(desc(paymentsTable.createdAt));

    return res.json(payments.map((p) => ({
      id: p.id,
      amount: parseFloat(p.amount as string),
      currency: p.currency,
      merchant: p.merchant,
      merchantCategory: p.merchantCategory,
      status: p.status,
      cardId: p.cardId,
      createdAt: p.createdAt,
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/payments/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [payment] = await db.select().from(paymentsTable).where(eq(paymentsTable.id, id));
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    return res.json({
      id: payment.id,
      amount: parseFloat(payment.amount as string),
      currency: payment.currency,
      merchant: payment.merchant,
      merchantCategory: payment.merchantCategory,
      status: payment.status,
      cardId: payment.cardId,
      createdAt: payment.createdAt,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
