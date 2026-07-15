import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, usersTable } from "@workspace/db";
import { eq, and, isNotNull } from "drizzle-orm";
import striga from "../services/striga";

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
    strigaWalletId: w.strigaWalletId ?? null,
    strigaAccountId: w.strigaAccountId ?? null,
    createdAt: w.createdAt,
  };
}

/** Sync Striga wallet accounts into the local DB. Gracefully skips on error. */
async function syncStrigaWallets(strigaUserId: string) {
  try {
    const result = await striga.listWallets(strigaUserId, 0);
    for (let wi = 0; wi < result.wallets.length; wi++) {
      const wallet = result.wallets[wi];
      const accounts = Object.values(wallet.accounts);
      for (let ai = 0; ai < accounts.length; ai++) {
        const account = accounts[ai];
        const balance = account.availableBalance?.amount ?? "0";
        const currency = account.currency;
        const [existing] = await db
          .select()
          .from(walletsTable)
          .where(eq(walletsTable.strigaAccountId, account.accountId));

        if (existing) {
          await db
            .update(walletsTable)
            .set({ balance, strigaWalletId: wallet.walletId })
            .where(eq(walletsTable.id, existing.id));
        } else {
          await db.insert(walletsTable).values({
            userId: 1,
            name: `${currency} Account`,
            currency,
            balance,
            isPrimary: wi === 0 && ai === 0,
            strigaWalletId: wallet.walletId,
            strigaAccountId: account.accountId,
          });
        }
      }
    }
  } catch (err) {
    console.error("[wallets] Striga sync failed, using cached DB data:", (err as Error).message);
  }
}

router.get("/wallets", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
    if (localUser?.strigaUserId) {
      await syncStrigaWallets(localUser.strigaUserId);
    }
    const wallets = await db
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.userId, 1))
      .orderBy(walletsTable.createdAt);
    return res.json(wallets.map(formatWallet));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/wallets", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
    const { name, currency, color, initialBalance } = req.body;

    // If onboarded, also create wallet in Striga
    let strigaWalletId: string | undefined;
    if (localUser?.strigaUserId) {
      try {
        const strigaWallet = await striga.createWallet(localUser.strigaUserId, { label: name });
        strigaWalletId = strigaWallet.walletId;
      } catch (e) {
        console.error("[wallets] Striga wallet creation failed:", (e as Error).message);
      }
    }

    const [wallet] = await db.insert(walletsTable).values({
      userId: 1,
      name,
      currency: (currency as string).toUpperCase(),
      balance: String(initialBalance ?? 0),
      isPrimary: false,
      color: color ?? null,
      strigaWalletId: strigaWalletId ?? null,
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
    // Sync from Striga on individual wallet fetch too
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
    if (localUser?.strigaUserId) {
      await syncStrigaWallets(localUser.strigaUserId);
    }
    const [wallet] = await db
      .select()
      .from(walletsTable)
      .where(and(eq(walletsTable.id, id), eq(walletsTable.userId, 1)));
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

    const [updated] = await db
      .update(walletsTable)
      .set(updates)
      .where(and(eq(walletsTable.id, id), eq(walletsTable.userId, 1)))
      .returning();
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
    await db
      .delete(walletsTable)
      .where(and(eq(walletsTable.id, id), eq(walletsTable.userId, 1)));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
