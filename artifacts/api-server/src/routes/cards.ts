import { Router } from "express";
import { db } from "@workspace/db";
import { virtualCardsTable, paymentsTable, usersTable, kycTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import striga, { StrigaError } from "../services/striga";

const router = Router();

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
    strigaCardId: c.strigaCardId ?? null,
    createdAt: c.createdAt,
  };
}

function mapStrigaCardStatus(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: "active",
    FROZEN: "frozen",
    BLOCKED: "cancelled",
    CANCELLED: "cancelled",
    INACTIVE: "active",
    CREATED: "active",
  };
  return map[status?.toUpperCase()] ?? "active";
}

/** Sync Striga cards into the local DB. Gracefully skips on error. */
async function syncStrigaCards(strigaUserId: string) {
  try {
    const result = await striga.listCards(strigaUserId, 0);
    const now = new Date();
    for (const card of result.cards) {
      const [existing] = await db
        .select()
        .from(virtualCardsTable)
        .where(eq(virtualCardsTable.strigaCardId, card.id));

      const status = mapStrigaCardStatus(card.status);

      // Parse expiry: MM/YY format from Striga
      let expiryMonth = now.getMonth() + 1;
      let expiryYear = now.getFullYear() + 3;
      if (card.expirationDate) {
        const [mm, yy] = card.expirationDate.split("/");
        expiryMonth = parseInt(mm) || expiryMonth;
        expiryYear = yy ? parseInt(`20${yy}`) : expiryYear;
      }

      const last4 = card.last4Digits ?? "****";
      // Striga cards are Visa by default (Hosted Cards program)
      const network = "visa";

      if (existing) {
        await db
          .update(virtualCardsTable)
          .set({ status, last4, expiryMonth, expiryYear })
          .where(eq(virtualCardsTable.id, existing.id));
      } else {
        await db.insert(virtualCardsTable).values({
          userId: 1,
          label: `Striga ${card.type ?? "Virtual"} Card`,
          last4,
          network,
          status,
          strigaCardId: card.id,
          expiryMonth,
          expiryYear,
          spentThisMonth: "0",
        });
      }
    }
  } catch (err) {
    console.error("[cards] Striga sync failed, using cached DB data:", (err as Error).message);
  }
}

router.get("/cards", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
    if (localUser?.strigaUserId) {
      await syncStrigaCards(localUser.strigaUserId);
    }
    const cards = await db
      .select()
      .from(virtualCardsTable)
      .where(eq(virtualCardsTable.userId, 1))
      .orderBy(desc(virtualCardsTable.createdAt));
    return res.json(cards.map(formatCard));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/cards", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
    const { label, network, walletId, spendLimitMonthly, color } = req.body;
    const now = new Date();

    let strigaCardId: string | undefined;
    let last4 = String(Math.floor(1000 + Math.random() * 9000));
    let expiryMonth = now.getMonth() + 1;
    let expiryYear = now.getFullYear() + 3;

    // If KYC-verified, issue via Striga
    if (localUser?.strigaUserId) {
      const [kyc] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));
      if (kyc?.status === "verified") {
        try {
          const strigaCard = await striga.createCard(localUser.strigaUserId, { type: "VIRTUAL" });
          strigaCardId = strigaCard.id;
          last4 = strigaCard.last4Digits ?? last4;
          if (strigaCard.expirationDate) {
            const [mm, yy] = strigaCard.expirationDate.split("/");
            expiryMonth = parseInt(mm) || expiryMonth;
            expiryYear = yy ? parseInt(`20${yy}`) : expiryYear;
          }
        } catch (e) {
          console.error("[cards] Striga card creation failed:", (e as Error).message);
        }
      }
    }

    const [card] = await db.insert(virtualCardsTable).values({
      userId: 1,
      label,
      last4,
      network: network ?? "visa",
      status: "active",
      color: color ?? null,
      walletId: walletId ?? null,
      spendLimitMonthly: spendLimitMonthly ? String(spendLimitMonthly) : null,
      spentThisMonth: "0",
      expiryMonth,
      expiryYear,
      strigaCardId: strigaCardId ?? null,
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
    const [card] = await db
      .select()
      .from(virtualCardsTable)
      .where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)));
    if (!card) return res.status(404).json({ error: "Card not found" });

    // Refresh from Striga if linked
    if (card.strigaCardId) {
      const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
      if (localUser?.strigaUserId) {
        try {
          const strigaCard = await striga.getCard(localUser.strigaUserId, card.strigaCardId);
          const status = mapStrigaCardStatus(strigaCard.status);
          await db
            .update(virtualCardsTable)
            .set({ status })
            .where(eq(virtualCardsTable.id, id));
          card.status = status;
        } catch { /* keep cached */ }
      }
    }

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

    const [card] = await db
      .select()
      .from(virtualCardsTable)
      .where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)));
    if (!card) return res.status(404).json({ error: "Card not found" });

    // Propagate freeze/unfreeze to Striga
    if (status !== undefined && card.strigaCardId) {
      const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
      if (localUser?.strigaUserId) {
        try {
          if (status === "frozen") {
            await striga.freezeCard(localUser.strigaUserId, card.strigaCardId);
          } else if (status === "active") {
            await striga.unfreezeCard(localUser.strigaUserId, card.strigaCardId);
          }
        } catch (e) {
          console.error("[cards] Striga freeze/unfreeze failed:", (e as Error).message);
        }
      }
    }

    const updates: Record<string, unknown> = {};
    if (label !== undefined) updates.label = label;
    if (status !== undefined) updates.status = status;
    if (spendLimitMonthly !== undefined) updates.spendLimitMonthly = spendLimitMonthly !== null ? String(spendLimitMonthly) : null;
    if (color !== undefined) updates.color = color;
    if (walletId !== undefined) updates.walletId = walletId;

    const [updated] = await db
      .update(virtualCardsTable)
      .set(updates)
      .where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)))
      .returning();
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
    const [card] = await db
      .select()
      .from(virtualCardsTable)
      .where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)));

    // Cancel in Striga if linked
    if (card?.strigaCardId) {
      const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
      if (localUser?.strigaUserId) {
        try {
          await striga.freezeCard(localUser.strigaUserId, card.strigaCardId);
        } catch { /* best-effort */ }
      }
    }

    await db
      .update(virtualCardsTable)
      .set({ status: "cancelled" })
      .where(and(eq(virtualCardsTable.id, id), eq(virtualCardsTable.userId, 1)));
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
      ? await db.select().from(paymentsTable).where(eq(paymentsTable.cardId, parseInt(String(cardId)))).orderBy(desc(paymentsTable.createdAt))
      : await db.select().from(paymentsTable).orderBy(desc(paymentsTable.createdAt));
    return res.json(payments.map(p => ({
      id: p.id,
      cardId: p.cardId,
      amount: parseFloat(p.amount as string),
      currency: p.currency,
      merchant: p.merchant,
      merchantCategory: p.merchantCategory,
      status: p.status,
      createdAt: p.createdAt,
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
