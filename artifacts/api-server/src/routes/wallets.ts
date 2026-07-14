import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

const EXCHANGE_RATES: Record<string, number> = {
  USD: 1, EUR: 0.9187, GBP: 0.7891, JPY: 149.52, CAD: 1.3621,
  AUD: 1.5243, CHF: 0.8823, CNY: 7.2415, NGN: 1580.5,
  AED: 3.6725, SGD: 1.3412, INR: 83.12,
};

function formatWallet(w: typeof walletsTable.$inferSelect) {
  return {
    id: w.id,
    name: w.name,
    currency: w.currency,
    balance: parseFloat(w.balance as string),
    isPrimary: w.isPrimary,
    color: w.color,
    createdAt: w.createdAt,
  };
}

router.get("/wallets", async (req, res) => {
  try {
    const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, 1)).orderBy(walletsTable.createdAt);
    return res.json(wallets.map(formatWallet));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/wallets", async (req, res) => {
  try {
    const { name, currency, color, initialBalance } = req.body;
    const [wallet] = await db.insert(walletsTable).values({
      userId: 1,
      name,
      currency: (currency as string).toUpperCase(),
      balance: String(initialBalance ?? 0),
      isPrimary: false,
      color: color ?? null,
    }).returning();
    return res.status(201).json(formatWallet(wallet));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/wallets/exchange-rates", async (_req, res) => {
  const rates: Record<string, number> = {};
  for (const [code, base] of Object.entries(EXCHANGE_RATES)) {
    const jitter = 1 + (Math.random() - 0.5) * 0.002;
    rates[code] = parseFloat((base * jitter).toFixed(6));
  }
  return res.json({ base: "USD", rates, updatedAt: new Date().toISOString() });
});

router.get("/wallets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [wallet] = await db.select().from(walletsTable).where(and(eq(walletsTable.id, id), eq(walletsTable.userId, 1)));
    if (!wallet) return res.status(404).json({ error: "Wallet not found" });
    return res.json(formatWallet(wallet));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/wallets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, isPrimary, color } = req.body;
    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (isPrimary !== undefined) updates.isPrimary = isPrimary;
    if (color !== undefined) updates.color = color;

    const [updated] = await db.update(walletsTable).set(updates).where(and(eq(walletsTable.id, id), eq(walletsTable.userId, 1))).returning();
    if (!updated) return res.status(404).json({ error: "Wallet not found" });
    return res.json(formatWallet(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/wallets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(walletsTable).where(and(eq(walletsTable.id, id), eq(walletsTable.userId, 1)));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
