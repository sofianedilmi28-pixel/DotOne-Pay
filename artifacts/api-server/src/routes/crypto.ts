import { Router } from "express";
import { db } from "@workspace/db";
import { cryptoHoldingsTable, transactionsTable, walletsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

const MARKET_DATA: Record<string, { name: string; price: number; change24h: number; marketCap: number; volume: number; logo: string }> = {
  BTC: { name: "Bitcoin",  price: 67420.5,  change24h:  2.34, marketCap: 1324000000000, volume: 28400000000, logo: "https://cryptologos.cc/logos/bitcoin-btc-logo.svg" },
  ETH: { name: "Ethereum", price:  3521.8,  change24h: -0.87, marketCap:  423000000000, volume: 14200000000, logo: "https://cryptologos.cc/logos/ethereum-eth-logo.svg" },
  USDT:{ name: "Tether",   price:     1.0,  change24h:  0.01, marketCap:  112000000000, volume: 48000000000, logo: "https://cryptologos.cc/logos/tether-usdt-logo.svg" },
  SOL: { name: "Solana",   price:   178.32, change24h:  4.12, marketCap:   81000000000, volume:  3200000000, logo: "https://cryptologos.cc/logos/solana-sol-logo.svg" },
  BNB: { name: "BNB",      price:   412.67, change24h:  1.05, marketCap:   61000000000, volume:  1800000000, logo: "https://cryptologos.cc/logos/bnb-bnb-logo.svg" },
  XRP: { name: "XRP",      price:   0.5832, change24h: -2.15, marketCap:   32000000000, volume:  1400000000, logo: "https://cryptologos.cc/logos/xrp-xrp-logo.svg" },
  ADA: { name: "Cardano",  price:   0.4521, change24h:  0.78, marketCap:   16000000000, volume:   510000000, logo: "https://cryptologos.cc/logos/cardano-ada-logo.svg" },
  DOGE:{ name: "Dogecoin", price:   0.1234, change24h: -1.43, marketCap:   17800000000, volume:   890000000, logo: "https://cryptologos.cc/logos/dogecoin-doge-logo.svg" },
};

function formatHolding(h: typeof cryptoHoldingsTable.$inferSelect) {
  const market = MARKET_DATA[h.symbol];
  const currentPrice = market ? market.price : parseFloat(h.currentPrice as string);
  const amount = parseFloat(h.amount as string);
  const change24h = market ? market.change24h : 0;
  return {
    id: h.id,
    symbol: h.symbol,
    name: h.name,
    amount,
    avgBuyPrice: parseFloat(h.avgBuyPrice as string),
    currentPrice,
    valueUsd: parseFloat((amount * currentPrice).toFixed(2)),
    change24h,
    logoUrl: market?.logo ?? h.logoUrl,
    createdAt: h.createdAt,
  };
}

router.get("/crypto/holdings", async (req, res) => {
  try {
    const holdings = await db.select().from(cryptoHoldingsTable).where(eq(cryptoHoldingsTable.userId, 1));
    return res.json(holdings.map(formatHolding));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/crypto/holdings", async (req, res) => {
  try {
    const { symbol, amountUsd, fromWalletId } = req.body;
    const market = MARKET_DATA[(symbol as string).toUpperCase()];
    if (!market) return res.status(400).json({ error: "Unsupported cryptocurrency" });

    const cryptoAmount = (amountUsd as number) / market.price;
    const sym = (symbol as string).toUpperCase();

    const [existing] = await db.select().from(cryptoHoldingsTable).where(and(eq(cryptoHoldingsTable.userId, 1), eq(cryptoHoldingsTable.symbol, sym)));

    let holding: typeof cryptoHoldingsTable.$inferSelect;
    if (existing) {
      const prevAmount = parseFloat(existing.amount as string);
      const prevAvg = parseFloat(existing.avgBuyPrice as string);
      const newAmount = prevAmount + cryptoAmount;
      const newAvg = (prevAmount * prevAvg + (amountUsd as number)) / newAmount;
      const [updated] = await db.update(cryptoHoldingsTable).set({ amount: String(newAmount), avgBuyPrice: String(newAvg), currentPrice: String(market.price) }).where(eq(cryptoHoldingsTable.id, existing.id)).returning();
      holding = updated;
    } else {
      const [created] = await db.insert(cryptoHoldingsTable).values({ userId: 1, symbol: sym, name: market.name, amount: String(cryptoAmount), avgBuyPrice: String(market.price), currentPrice: String(market.price), logoUrl: market.logo }).returning();
      holding = created;
    }

    if (fromWalletId) {
      await db.update(walletsTable).set({ balance: sql`balance - ${amountUsd}` }).where(eq(walletsTable.id, fromWalletId as number));
    }

    await db.insert(transactionsTable).values({ userId: 1, type: "crypto_buy", amount: String(amountUsd), currency: "USD", status: "completed", description: `Bought ${cryptoAmount.toFixed(6)} ${sym}`, fromWalletId: fromWalletId ?? null });

    return res.status(201).json(formatHolding(holding));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/crypto/market", async (_req, res) => {
  const items = Object.entries(MARKET_DATA).map(([symbol, data]) => ({
    symbol,
    name: data.name,
    currentPrice: data.price * (1 + (Math.random() - 0.5) * 0.002),
    change24h: data.change24h + (Math.random() - 0.5) * 0.1,
    marketCapUsd: data.marketCap,
    volume24hUsd: data.volume,
    logoUrl: data.logo,
  }));
  return res.json(items);
});

router.get("/crypto/holdings/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [holding] = await db.select().from(cryptoHoldingsTable).where(and(eq(cryptoHoldingsTable.id, id), eq(cryptoHoldingsTable.userId, 1)));
    if (!holding) return res.status(404).json({ error: "Holding not found" });
    return res.json(formatHolding(holding));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/crypto/holdings/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [holding] = await db.select().from(cryptoHoldingsTable).where(and(eq(cryptoHoldingsTable.id, id), eq(cryptoHoldingsTable.userId, 1)));
    if (!holding) return res.status(404).json({ error: "Holding not found" });

    const market = MARKET_DATA[holding.symbol];
    const saleValueUsd = parseFloat(holding.amount as string) * (market?.price ?? parseFloat(holding.currentPrice as string));

    await db.delete(cryptoHoldingsTable).where(eq(cryptoHoldingsTable.id, id));
    await db.insert(transactionsTable).values({ userId: 1, type: "crypto_sell", amount: String(saleValueUsd.toFixed(2)), currency: "USD", status: "completed", description: `Sold ${holding.amount} ${holding.symbol}` });

    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
