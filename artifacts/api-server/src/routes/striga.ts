/**
 * /api/striga/* — Striga-backed routes for real onboarding, KYC, wallets, cards, and transfers.
 *
 * All endpoints require the local user (id=1) to have a strigaUserId linked.
 * Use POST /api/striga/onboard to create the Striga user first.
 */

import { Router } from "express";
import { db, usersTable, kycTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import striga, { StrigaError } from "../services/striga";

const router = Router();

// ─── Helper ───────────────────────────────────────────────────────────────────

async function getStrigaUserId(): Promise<string | null> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
  return user?.strigaUserId ?? null;
}

function handleStrigaError(err: unknown, res: Parameters<typeof router.get>[1] extends (req: unknown, res: infer R) => unknown ? R : never) {
  if (err instanceof StrigaError) {
    // Try to parse error JSON for a cleaner message
    let detail: unknown = err.body;
    try { detail = JSON.parse(err.body); } catch { /* keep raw */ }
    return res.status(err.status).json({ error: "Striga API error", detail, path: err.path });
  }
  console.error("[striga route error]", err);
  return res.status(500).json({ error: "Internal server error" });
}

// ─── Ping ─────────────────────────────────────────────────────────────────────

/**
 * GET /api/striga/config
 * Returns public Striga config for the frontend (UI secret for card PAN widget, app ID).
 * The UI secret is safe to expose to the browser — it's designed for client-side use.
 */
router.get("/striga/config", (_req, res) => {
  return res.json({
    uiSecret: process.env.STRIGA_UI_SECRET ?? "",
    appId: process.env.STRIGA_APP_ID ?? "",
  });
});

/** GET /api/striga/ping — verify Striga auth is working */
router.get("/striga/ping", async (_req, res) => {
  try {
    const result = await striga.ping();
    return res.json({ ok: true, result });
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

// ─── User Onboarding ──────────────────────────────────────────────────────────

/**
 * POST /api/striga/onboard
 * Creates a Striga user for the local user (id=1) and stores the strigaUserId.
 * Body: { firstName, lastName, email, mobile, dateOfBirth?, address?, nationality? }
 */
router.post("/striga/onboard", async (req, res) => {
  try {
    const [localUser] = await db.select().from(usersTable).where(eq(usersTable.id, 1));

    // If already onboarded, return existing
    if (localUser?.strigaUserId) {
      const strigaUser = await striga.getUser(localUser.strigaUserId);
      return res.json({ alreadyOnboarded: true, strigaUserId: localUser.strigaUserId, strigaUser });
    }

    const {
      firstName,
      lastName,
      email,
      mobile,
      dateOfBirth,
      address,
      nationality,
      placeOfBirth,
      occupation,
      sourceOfFunds,
    } = req.body;

    if (!firstName || !lastName || !email || !mobile) {
      return res.status(400).json({ error: "firstName, lastName, email, and mobile are required" });
    }

    const strigaUser = await striga.createUser({
      firstName,
      lastName,
      email,
      mobile,
      ...(dateOfBirth ? { dateOfBirth } : {}),
      ...(address ? { address } : {}),
      ...(nationality ? { nationality } : {}),
      ...(placeOfBirth ? { placeOfBirth } : {}),
      ...(occupation ? { occupation } : {}),
      ...(sourceOfFunds ? { sourceOfFunds } : {}),
    });

    // Store strigaUserId in local DB
    await db
      .update(usersTable)
      .set({ strigaUserId: strigaUser.userId })
      .where(eq(usersTable.id, 1));

    return res.status(201).json({ strigaUserId: strigaUser.userId, strigaUser });
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * GET /api/striga/me
 * Returns the Striga user profile for the current local user.
 */
router.get("/striga/me", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) {
      return res.status(404).json({ error: "User not onboarded to Striga yet. POST /api/striga/onboard first." });
    }
    const user = await striga.getUser(strigaUserId);
    return res.json(user);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/mobile/resend
 * Resend the mobile verification OTP.
 */
router.post("/striga/mobile/resend", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const result = await striga.resendMobileOtp(strigaUserId);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/mobile/verify
 * Verify the mobile OTP. Body: { verificationCode }
 */
router.post("/striga/mobile/verify", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const { verificationCode } = req.body;
    if (!verificationCode) return res.status(400).json({ error: "verificationCode is required" });
    const result = await striga.verifyMobile(strigaUserId, verificationCode);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

// ─── KYC ──────────────────────────────────────────────────────────────────────

/**
 * POST /api/striga/kyc/start
 * Initiates KYC — returns a verificationLink to the Striga KYC widget.
 */
router.post("/striga/kyc/start", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const result = await striga.startKyc(strigaUserId);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * GET /api/striga/kyc/status
 * Returns the real KYC status from Striga, also syncs it to the local DB.
 */
router.get("/striga/kyc/status", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });

    const kyc = await striga.getKycStatus(strigaUserId);

    // Sync to local DB
    const localStatus = mapStrigaKycStatus(kyc.status);
    const [existing] = await db.select().from(kycTable).where(eq(kycTable.userId, 1));
    if (existing) {
      await db.update(kycTable).set({ status: localStatus, updatedAt: new Date() }).where(eq(kycTable.userId, 1));
    } else {
      await db.insert(kycTable).values({ userId: 1, status: localStatus, updatedAt: new Date() });
    }
    await db.update(usersTable).set({ kycStatus: localStatus }).where(eq(usersTable.id, 1));

    return res.json({ strigaStatus: kyc.status, localStatus, details: kyc });
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

function mapStrigaKycStatus(strigaStatus: string): string {
  const map: Record<string, string> = {
    NOT_STARTED: "pending",
    INITIATED: "submitted",
    PENDING_REVIEW: "submitted",
    APPROVED: "verified",
    REJECTED: "rejected",
    SOFT_KYC_FAILED: "rejected",
  };
  return map[strigaStatus] ?? "pending";
}

// ─── Wallets ──────────────────────────────────────────────────────────────────

/**
 * GET /api/striga/wallets
 * Returns wallets directly from Striga.
 */
router.get("/striga/wallets", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const page = parseInt(String(req.query.page ?? "0"));
    const result = await striga.listWallets(strigaUserId, page);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/wallets
 * Create a new wallet in Striga. Body: { label? }
 */
router.post("/striga/wallets", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const wallet = await striga.createWallet(strigaUserId, req.body);
    return res.status(201).json(wallet);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * GET /api/striga/wallets/:walletId
 * Get a specific Striga wallet with accounts.
 */
router.get("/striga/wallets/:walletId", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const wallet = await striga.getWallet(strigaUserId, req.params.walletId);
    return res.json(wallet);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * GET /api/striga/accounts/:accountId
 * Get a specific Striga account (balance, deposit address, etc.)
 */
router.get("/striga/accounts/:accountId", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const account = await striga.getAccount(strigaUserId, req.params.accountId);
    return res.json(account);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * GET /api/striga/accounts/:accountId/deposit-address
 * Get blockchain deposit address for a crypto account.
 */
router.get("/striga/accounts/:accountId/deposit-address", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const addr = await striga.getDepositAddress(strigaUserId, req.params.accountId);
    return res.json(addr);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

// ─── Cards ────────────────────────────────────────────────────────────────────

/**
 * GET /api/striga/cards
 * List all cards from Striga.
 */
router.get("/striga/cards", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const page = parseInt(String(req.query.page ?? "0"));
    const result = await striga.listCards(strigaUserId, page);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/cards
 * Issue a new virtual or physical card. Body: { type: "VIRTUAL"|"PHYSICAL", cardDesignId? }
 */
router.post("/striga/cards", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const { type = "VIRTUAL", cardDesignId } = req.body;
    const card = await striga.createCard(strigaUserId, { type, cardDesignId });
    return res.status(201).json(card);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * GET /api/striga/cards/:cardId
 * Get card details from Striga.
 */
router.get("/striga/cards/:cardId", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const card = await striga.getCard(strigaUserId, req.params.cardId);
    return res.json(card);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/cards/:cardId/freeze
 * Freeze a card in Striga.
 */
router.post("/striga/cards/:cardId/freeze", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const card = await striga.freezeCard(strigaUserId, req.params.cardId);
    return res.json(card);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/cards/:cardId/unfreeze
 * Unfreeze a card in Striga.
 */
router.post("/striga/cards/:cardId/unfreeze", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const card = await striga.unfreezeCard(strigaUserId, req.params.cardId);
    return res.json(card);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

// ─── Transactions ─────────────────────────────────────────────────────────────

/**
 * GET /api/striga/accounts/:accountId/transactions
 * Get transaction history for a specific account.
 * Query: startDate?, endDate?, page?
 */
router.get("/striga/accounts/:accountId/transactions", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const { startDate, endDate, page } = req.query;
    const result = await striga.listTransactions(strigaUserId, req.params.accountId, {
      startDate: startDate ? parseInt(String(startDate)) : undefined,
      endDate: endDate ? parseInt(String(endDate)) : undefined,
      page: page ? parseInt(String(page)) : 0,
    });
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

// ─── Transfers ────────────────────────────────────────────────────────────────

/**
 * POST /api/striga/transfers/internal
 * Transfer between two Striga accounts.
 * Body: { sourceAccountId, destinationAccountId, amount }
 */
router.post("/striga/transfers/internal", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const { sourceAccountId, destinationAccountId, amount } = req.body;
    if (!sourceAccountId || !destinationAccountId || !amount) {
      return res.status(400).json({ error: "sourceAccountId, destinationAccountId, and amount are required" });
    }
    const result = await striga.initiateInternalTransfer({
      userId: strigaUserId,
      sourceAccountId,
      destinationAccountId,
      amount,
    });
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/accounts/:accountId/withdraw
 * Initiate a fiat withdrawal. Body: { amount, bankAccountId? }
 */
router.post("/striga/accounts/:accountId/withdraw", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const result = await striga.initiateWithdrawal(strigaUserId, req.params.accountId, req.body);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

/**
 * POST /api/striga/accounts/:accountId/withdraw/blockchain
 * Initiate a crypto withdrawal. Body: { amount, destination }
 */
router.post("/striga/accounts/:accountId/withdraw/blockchain", async (req, res) => {
  try {
    const strigaUserId = await getStrigaUserId();
    if (!strigaUserId) return res.status(404).json({ error: "Not onboarded yet" });
    const result = await striga.initiateBlockchainWithdrawal(strigaUserId, req.params.accountId, req.body);
    return res.json(result);
  } catch (err) {
    return handleStrigaError(err, res as never);
  }
});

export default router;
