import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, cryptoHoldingsTable, virtualCardsTable, transactionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

const EXCHANGE_TO_USD: Record<string, number> = {
  USD: 1, EUR: 1.089, GBP: 1.267, JPY: 0.0067, CAD: 0.734, AUD: 0.656,
  CHF: 1.133, CNY: 0.138, NGN: 0.00063, AED: 0.272, SGD: 0.746, INR: 0.012,
};

const CRYPTO_PRICES: Record<string, number> = {
  BTC: 67420.5, ETH: 3521.8, USDT: 1.0, SOL: 178.32,
  BNB: 412.67, XRP: 0.5832, ADA: 0.4521, DOGE: 0.1234,
};

const CRYPTO_CHANGES: Record<string, number> = {
  BTC: 2.34, ETH: -0.87, USDT: 0.01, SOL: 4.12,
  BNB: 1.05, XRP: -2.15, ADA: 0.78, DOGE: -1.43,
};

router.get("/dashboard/summary", async (req, res) => {
  try {
    const uid = req.userId;
    const [wallets, holdings, cards, recentTxs, allTxs] = await Promise.all([
      db.select().from(walletsTable).where(eq(walletsTable.userId, uid)),
      db.select().from(cryptoHoldingsTable).where(eq(cryptoHoldingsTable.userId, uid)),
      db.select().from(virtualCardsTable).where(eq(virtualCardsTable.userId, uid)),
      db.select().from(transactionsTable).where(eq(transactionsTable.userId, uid)).orderBy(desc(transactionsTable.createdAt)).limit(5),
      db.select().from(transactionsTable).where(eq(transactionsTable.userId, uid)),
    ]);

    const totalBalanceUsd = wallets.reduce((sum, w) => {
      return sum + parseFloat(w.balance as string) * (EXCHANGE_TO_USD[w.currency] ?? 1);
    }, 0);

    const totalCryptoValueUsd = holdings.reduce((sum, h) => {
      return sum + parseFloat(h.amount as string) * (CRYPTO_PRICES[h.symbol] ?? parseFloat(h.currentPrice as string));
    }, 0);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const totalSpentThisMonth = allTxs
      .filter((t) => t.type === "card_payment" && new Date(t.createdAt) >= startOfMonth)
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);

    const activeCards = cards.filter((c) => c.status === "active").length;

    let cryptoPortfolioChange24h = 0;
    if (totalCryptoValueUsd > 0) {
      cryptoPortfolioChange24h = holdings.reduce((sum, h) => {
        const price = CRYPTO_PRICES[h.symbol] ?? parseFloat(h.currentPrice as string);
        const value = parseFloat(h.amount as string) * price;
        const weight = value / totalCryptoValueUsd;
        return sum + (CRYPTO_CHANGES[h.symbol] ?? 0) * weight;
      }, 0);
    }

    return res.json({
      totalBalanceUsd: parseFloat(totalBalanceUsd.toFixed(2)),
      totalCryptoValueUsd: parseFloat(totalCryptoValueUsd.toFixed(2)),
      totalSpentThisMonth: parseFloat(totalSpentThisMonth.toFixed(2)),
      activeCards,
      walletCount: wallets.length,
      cryptoPortfolioChange24h: parseFloat(cryptoPortfolioChange24h.toFixed(2)),
      recentTransactions: recentTxs.map((t) => ({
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
      })),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
