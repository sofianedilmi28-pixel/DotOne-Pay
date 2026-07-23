import { Router } from "express";
import { db } from "@workspace/db";
import { transactionsTable, walletsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { audit } from "../services/audit";

const router = Router();

const ICONS: Record<string, string> = {
  send: "ArrowUpRight",
  receive: "ArrowDownLeft",
  exchange: "ArrowLeftRight",
  crypto_buy: "TrendingUp",
  crypto_sell: "TrendingDown",
  card_payment: "CreditCard",
  topup: "Plus",
};

function formatTx(t: typeof transactionsTable.$inferSelect) {
  return {
    id: t.id,
    type: t.type,
    amount: parseFloat(t.amount as string),
    currency: t.currency,
    status: t.status,
    description: t.description,
    fromWalletId: t.fromWalletId,
    toWalletId: t.toWalletId,
    recipientName: t.recipientName,
    recipientEmail: t.recipientEmail,
    fee: t.fee ? parseFloat(t.fee as string) : null,
    createdAt: t.createdAt,
  };
}

router.get("/transactions", async (req, res) => {
  try {
    const { walletId, type, status, limit } = req.query;
    const conditions = [eq(transactionsTable.userId, req.userId)];
    if (walletId) conditions.push(eq(transactionsTable.fromWalletId, parseInt(walletId as string)));
    if (type) conditions.push(eq(transactionsTable.type, type as string));
    if (status) conditions.push(eq(transactionsTable.status, status as string));

    const txs = await db
      .select()
      .from(transactionsTable)
      .where(and(...conditions))
      .orderBy(desc(transactionsTable.createdAt))
      .limit(limit ? parseInt(limit as string) : 100);

    return res.json(txs.map(formatTx));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/transactions", async (req, res) => {
  try {
    const { type, amount, currency, description, fromWalletId, toWalletId, recipientName, recipientEmail } = req.body;

    if (!type || !amount || !currency || !description) {
      return res.status(400).json({ error: "type, amount, currency, and description are required" });
    }

    // Validate wallet ownership if provided
    if (fromWalletId) {
      const [wallet] = await db.select().from(walletsTable)
        .where(and(eq(walletsTable.id, fromWalletId), eq(walletsTable.userId, req.userId)));
      if (!wallet) return res.status(404).json({ error: "Source wallet not found" });

      const currentBalance = parseFloat(wallet.balance as string);
      if (currentBalance < parseFloat(amount)) {
        return res.status(422).json({ error: "Insufficient balance" });
      }

      await db.update(walletsTable)
        .set({ balance: sql`balance - ${amount}` })
        .where(eq(walletsTable.id, fromWalletId));
    }

    const fee = String(parseFloat(amount) * 0.005);
    const [tx] = await db.insert(transactionsTable).values({
      userId: req.userId,
      type,
      amount: String(amount),
      currency,
      status: "completed",
      description,
      fromWalletId: fromWalletId ?? null,
      toWalletId: toWalletId ?? null,
      recipientName: recipientName ?? null,
      recipientEmail: recipientEmail ?? null,
      fee,
    }).returning();

    if (type === "send" || type === "transfer") {
      await audit(req.userId, {
        action: "TRANSFER_INITIATED",
        entity: "transaction",
        entityId: tx.id,
        req,
        metadata: { amount, currency, recipientName, recipientEmail },
      });
    }

    return res.status(201).json(formatTx(tx));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/transactions/activity", async (req, res) => {
  try {
    const txs = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, req.userId))
      .orderBy(desc(transactionsTable.createdAt))
      .limit(20);

    return res.json(txs.map((t) => ({
      id: t.id,
      type: t.type,
      title: t.description,
      subtitle: t.recipientName ?? t.currency,
      amount: parseFloat(t.amount as string),
      currency: t.currency,
      status: t.status,
      icon: ICONS[t.type] ?? "Activity",
      createdAt: t.createdAt,
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/transactions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [tx] = await db.select().from(transactionsTable)
      .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, req.userId)));
    if (!tx) return res.status(404).json({ error: "Transaction not found" });
    return res.json(formatTx(tx));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
