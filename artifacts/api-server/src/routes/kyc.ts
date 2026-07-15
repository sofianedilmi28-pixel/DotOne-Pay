import { Router } from "express";
import { db } from "@workspace/db";
import { kycTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import striga from "../services/striga";

const router = Router();

function mapStrigaKycStatus(strigaStatus: string): string {
  const map: Record<string, string> = {
    NOT_STARTED: "pending",
    INITIATED: "submitted",
    PENDING_REVIEW: "submitted",
    APPROVED: "verified",
    REJECTED: "rejected",
    SOFT_KYC_FAILED: "rejected",
  };
  return map[strigaStatus?.toUpperCase()] ?? "pending";
}

/** GET /api/kyc/status — returns KYC status from Striga (if onboarded) or local DB */
router.get("/kyc/status", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));

    if (localUser?.strigaUserId) {
      try {
        const kyc = await striga.getKycStatus(localUser.strigaUserId);
        const localStatus = mapStrigaKycStatus(kyc.status);

        // Sync status to local DB
        const [existing] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));
        const rejectionReason = Array.isArray(kyc.rejectionReasons) && kyc.rejectionReasons.length > 0
          ? kyc.rejectionReasons.join(", ")
          : null;

        if (existing) {
          await db.update(kycTable)
            .set({ status: localStatus, rejectionReason, updatedAt: new Date() })
            .where(eq(kycTable.userId, 1));
        } else {
          await db.insert(kycTable).values({ userId: 1, status: localStatus, rejectionReason, updatedAt: new Date() });
        }
        await db.update(usersTable).set({ kycStatus: localStatus }).where(eq(usersTable.id, 1));

        return res.json({
          status: localStatus,
          strigaStatus: kyc.status,
          rejectionReason,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.error("[kyc] Striga KYC status fetch failed:", (err as Error).message);
        // Fall through to local DB
      }
    }

    // Fall back to local DB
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

/**
 * POST /api/kyc/submit
 * If user is onboarded to Striga → starts KYC and returns a verificationLink.
 * Otherwise → stores submitted KYC data locally (legacy fallback).
 */
router.post("/kyc/submit", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));

    if (localUser?.strigaUserId) {
      try {
        const result = await striga.startKyc(localUser.strigaUserId);

        // Mark locally as initiated
        const [existing] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));
        if (existing) {
          await db.update(kycTable)
            .set({ status: "submitted", updatedAt: new Date() })
            .where(eq(kycTable.userId, 1));
        } else {
          await db.insert(kycTable).values({ userId: 1, status: "submitted", updatedAt: new Date() });
        }
        await db.update(usersTable).set({ kycStatus: "submitted" }).where(eq(usersTable.id, 1));

        return res.json({
          status: "submitted",
          verificationLink: result.verificationLink,
          kycProvider: result.kycProvider,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.error("[kyc] Striga startKyc failed:", (err as Error).message);
        return res.status(502).json({
          error: "Could not start KYC with Striga",
          detail: (err as Error).message,
        });
      }
    }

    // Legacy local flow (no Striga user yet)
    const { firstName, lastName, dateOfBirth, documentType, documentNumber, country, address } = req.body;
    const [existing] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));

    let kyc: typeof kycTable.$inferSelect;
    if (existing) {
      const [updated] = await db.update(kycTable)
        .set({ status: "submitted", firstName, lastName, dateOfBirth, documentType, documentNumber, country, address: address ?? null, rejectionReason: null, updatedAt: new Date() })
        .where(eq(kycTable.userId, 1))
        .returning();
      kyc = updated;
    } else {
      const [created] = await db.insert(kycTable)
        .values({ userId: 1, status: "submitted", firstName, lastName, dateOfBirth, documentType, documentNumber, country, address: address ?? null, updatedAt: new Date() })
        .returning();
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
