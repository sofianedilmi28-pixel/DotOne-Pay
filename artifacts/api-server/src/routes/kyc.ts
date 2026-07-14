import { Router } from "express";
import { db } from "@workspace/db";
import { kycTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/kyc/status", async (req, res) => {
  try {
    const [kyc] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));
    if (!kyc) {
      return res.json({ status: "pending", rejectionReason: null, updatedAt: new Date().toISOString() });
    }
    return res.json({ status: kyc.status, rejectionReason: kyc.rejectionReason, updatedAt: kyc.updatedAt });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/kyc/submit", async (req, res) => {
  try {
    const { firstName, lastName, dateOfBirth, documentType, documentNumber, country, address } = req.body;
    const [existing] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));

    let kyc: typeof kycTable.$inferSelect;
    if (existing) {
      const [updated] = await db.update(kycTable).set({ status: "submitted", firstName, lastName, dateOfBirth, documentType, documentNumber, country, address: address ?? null, rejectionReason: null, updatedAt: new Date() }).where(eq(kycTable.userId, 1)).returning();
      kyc = updated;
    } else {
      const [created] = await db.insert(kycTable).values({ userId: 1, status: "submitted", firstName, lastName, dateOfBirth, documentType, documentNumber, country, address: address ?? null, updatedAt: new Date() }).returning();
      kyc = created;
    }

    await db.update(usersTable).set({ kycStatus: "submitted" }).where(eq(usersTable.id, 1));
    return res.json({ status: kyc.status, rejectionReason: kyc.rejectionReason, updatedAt: kyc.updatedAt });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
