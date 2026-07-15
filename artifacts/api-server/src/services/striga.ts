/**
 * Striga API client with HMAC-SHA256 authentication.
 *
 * Signing algorithm (from Striga docs):
 *   key     = raw API_SECRET string
 *   message = hmac.update(timestamp_ms)
 *              .update(HTTP_METHOD)
 *              .update(path)            // path ONLY — no /api/v1 prefix
 *              .update(md5hex(JSON.stringify(body)))
 *   header  = `HMAC ${timestamp}:${hmac.digest('hex')}`
 */

import crypto from "crypto";

const API_KEY = process.env.STRIGA_API_KEY!;
const API_SECRET = process.env.STRIGA_API_SECRET!;
const APP_ID = process.env.STRIGA_APP_ID!;
const BASE_URL =
  process.env.STRIGA_BASE_URL ?? "https://www.sandbox.striga.com/api/v1";

if (!API_KEY || !API_SECRET || !APP_ID) {
  console.warn(
    "[striga] Missing STRIGA_API_KEY / STRIGA_API_SECRET / STRIGA_APP_ID env vars",
  );
}

// ─── Error ────────────────────────────────────────────────────────────────────

export class StrigaError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
    public readonly path: string,
  ) {
    super(`Striga ${status} on ${path}: ${body}`);
    this.name = "StrigaError";
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

function buildAuth(method: string, path: string, body: unknown): string {
  const timestamp = Date.now().toString();
  const hmac = crypto.createHmac("sha256", API_SECRET);

  hmac.update(timestamp);
  hmac.update(method.toUpperCase());
  hmac.update(path); // path only — NOT including /api/v1

  const contentHash = crypto.createHash("md5");
  contentHash.update(JSON.stringify(body ?? {}));
  hmac.update(contentHash.digest("hex"));

  return `HMAC ${timestamp}:${hmac.digest("hex")}`;
}

// ─── Core request ─────────────────────────────────────────────────────────────

async function request<T = unknown>(
  method: string,
  path: string, // e.g. "/user" or "/user/abc123"
  body?: unknown,
): Promise<T> {
  const authorization = buildAuth(method, path, body ?? {});
  const url = `${BASE_URL}${path}`;
  const hasBody = body !== undefined && ["POST", "PUT", "PATCH"].includes(method.toUpperCase());

  const res = await fetch(url, {
    method: method.toUpperCase(),
    headers: {
      "api-key": API_KEY,
      Authorization: authorization,
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
    },
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
  });

  const text = await res.text();

  if (!res.ok) {
    throw new StrigaError(res.status, text, path);
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface StrigaUser {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  dateOfBirth?: { year: number; month: number; day: number };
  address?: {
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    postalCode?: string;
    country?: string;
    state?: string;
  };
  KYC?: {
    status: string;
    rejectionReasons?: string[];
  };
  createdAt?: string;
}

export interface StrigaWallet {
  walletId: string;
  userId: string;
  label?: string;
  accounts: Record<string, StrigaAccount>;
  createdAt?: string;
}

export interface StrigaAccount {
  accountId: string;
  currency: string;
  ownerId: string;
  ownerType: string;
  createdAt: string;
  availableBalance: { amount: string; currency: string };
  linkedCardIds?: string[];
  linkedBankAccountIds?: string[];
  blockchainDepositAddress?: {
    address: string;
    currency: string;
    network: string;
  };
}

export interface StrigaCard {
  id: string;
  status: string;
  type: string;
  last4Digits?: string;
  expirationDate?: string;
  cardDesignId?: string;
  createdAt?: string;
}

export interface StrigaKyc {
  userId: string;
  status: string;
  rejectionReasons?: string[];
  details?: Record<string, unknown>;
}

export interface StrigaTransaction {
  id: string;
  txType: string;
  amount: string;
  currency: string;
  status: string;
  completedAt?: string;
  createdAt: string;
  description?: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
}

// ─── User endpoints ───────────────────────────────────────────────────────────

export const striga = {
  /** Create a new Striga user */
  async createUser(data: {
    firstName: string;
    lastName: string;
    email: string;
    mobile: string;
    dateOfBirth?: { year: number; month: number; day: number };
    address?: {
      addressLine1?: string;
      city?: string;
      postalCode?: string;
      country?: string;
      state?: string;
    };
    nationality?: string;
    placeOfBirth?: string;
    occupation?: string;
    sourceOfFunds?: string;
  }): Promise<StrigaUser> {
    return request<StrigaUser>("POST", "/user", data);
  },

  /** Get user by Striga userId */
  async getUser(userId: string): Promise<StrigaUser> {
    return request<StrigaUser>("GET", `/user/${userId}`);
  },

  /** Update user fields */
  async updateUser(
    userId: string,
    data: Partial<{
      firstName: string;
      lastName: string;
      dateOfBirth: { year: number; month: number; day: number };
      address: Record<string, string>;
      nationality: string;
      placeOfBirth: string;
      occupation: string;
      sourceOfFunds: string;
    }>,
  ): Promise<StrigaUser> {
    return request<StrigaUser>("PUT", `/user/${userId}`, data);
  },

  /** Resend mobile OTP for verification */
  async resendMobileOtp(userId: string): Promise<{ dispatchMethod: string; remainingAttempts: number }> {
    return request("POST", `/user/${userId}/mobile/verify/resend`, {});
  },

  /** Verify mobile OTP */
  async verifyMobile(userId: string, verificationCode: string): Promise<{ verified: boolean }> {
    return request("POST", `/user/${userId}/mobile/verify`, { verificationCode });
  },

  // ─── KYC ────────────────────────────────────────────────────────────────────

  /** Initiate KYC (returns a link to the KYC widget) */
  async startKyc(userId: string): Promise<{ userId: string; verificationLink: string; kycProvider: string }> {
    return request("POST", `/user/${userId}/kyc/start`, {});
  },

  /** Get KYC status */
  async getKycStatus(userId: string): Promise<StrigaKyc> {
    return request<StrigaKyc>("GET", `/user/${userId}/kyc`);
  },

  // ─── Wallets ─────────────────────────────────────────────────────────────────

  /** Get all wallets for a user */
  async listWallets(
    userId: string,
    page = 0,
  ): Promise<{ wallets: StrigaWallet[]; count: number; total: number; page: number }> {
    return request("GET", `/user/${userId}/wallets?page=${page}`);
  },

  /** Create a new wallet */
  async createWallet(userId: string, data?: { label?: string }): Promise<StrigaWallet> {
    return request("POST", `/user/${userId}/wallets`, data ?? {});
  },

  /** Get a specific wallet */
  async getWallet(userId: string, walletId: string): Promise<StrigaWallet> {
    return request<StrigaWallet>("GET", `/user/${userId}/wallets/${walletId}`);
  },

  /** Get a specific account within a wallet */
  async getAccount(userId: string, accountId: string): Promise<StrigaAccount> {
    return request<StrigaAccount>("GET", `/user/${userId}/accounts/${accountId}`);
  },

  // ─── Cards ───────────────────────────────────────────────────────────────────

  /** Create a new card (VIRTUAL or PHYSICAL) */
  async createCard(
    userId: string,
    data: {
      type: "VIRTUAL" | "PHYSICAL";
      cardDesignId?: string;
    },
  ): Promise<StrigaCard> {
    return request<StrigaCard>("POST", `/user/${userId}/cards`, data);
  },

  /** Get a specific card */
  async getCard(userId: string, cardId: string): Promise<StrigaCard> {
    return request<StrigaCard>("GET", `/user/${userId}/cards/${cardId}`);
  },

  /** List all cards for a user */
  async listCards(
    userId: string,
    page = 0,
  ): Promise<{ cards: StrigaCard[]; count: number; total: number; page: number }> {
    return request("GET", `/user/${userId}/cards?page=${page}`);
  },

  /** Freeze a card */
  async freezeCard(userId: string, cardId: string): Promise<StrigaCard> {
    return request<StrigaCard>("POST", `/user/${userId}/cards/${cardId}/freeze`, {});
  },

  /** Unfreeze a card */
  async unfreezeCard(userId: string, cardId: string): Promise<StrigaCard> {
    return request<StrigaCard>("POST", `/user/${userId}/cards/${cardId}/unfreeze`, {});
  },

  // ─── Transactions ────────────────────────────────────────────────────────────

  /** Get transaction history for an account */
  async listTransactions(
    userId: string,
    accountId: string,
    opts?: { startDate?: number; endDate?: number; page?: number },
  ): Promise<{ transactions: StrigaTransaction[]; count: number; total: number }> {
    const params = new URLSearchParams();
    if (opts?.startDate) params.set("startDate", String(opts.startDate));
    if (opts?.endDate) params.set("endDate", String(opts.endDate));
    if (opts?.page !== undefined) params.set("page", String(opts.page));
    const qs = params.toString();
    return request("GET", `/user/${userId}/accounts/${accountId}/transactions${qs ? `?${qs}` : ""}`);
  },

  // ─── Transfers & Payments ────────────────────────────────────────────────────

  /** Transfer between internal accounts */
  async initiateInternalTransfer(data: {
    userId: string;
    sourceAccountId: string;
    destinationAccountId: string;
    amount: string;
    keyPair?: { publicKey?: string };
  }): Promise<{ syncedOwnerId: string; completedAt: string; shortTransactionId: string; sourceAccountId: string; destinationAccountId: string; amount: { amount: string; currency: string } }> {
    return request("POST", `/user/${data.userId}/accounts/${data.sourceAccountId}/send`, {
      destinationAccountId: data.destinationAccountId,
      amount: data.amount,
    });
  },

  /** Initiate a fiat withdrawal */
  async initiateWithdrawal(
    userId: string,
    accountId: string,
    data: {
      amount: string;
      bankAccountId?: string;
    },
  ): Promise<unknown> {
    return request("POST", `/user/${userId}/accounts/${accountId}/withdrawal`, data);
  },

  // ─── Blockchain / Crypto ─────────────────────────────────────────────────────

  /** Get blockchain deposit address for an account */
  async getDepositAddress(userId: string, accountId: string): Promise<{ address: string; currency: string; network: string }> {
    return request("GET", `/user/${userId}/accounts/${accountId}/blockchain/deposit-address`);
  },

  /** Initiate a crypto withdrawal */
  async initiateBlockchainWithdrawal(
    userId: string,
    accountId: string,
    data: { amount: string; destination: string },
  ): Promise<unknown> {
    return request("POST", `/user/${userId}/accounts/${accountId}/blockchain/withdrawal`, data);
  },

  // ─── Ping ────────────────────────────────────────────────────────────────────

  /** Health check — returns { pong: true } on success */
  async ping(): Promise<unknown> {
    return request("POST", "/ping", {});
  },
};

export default striga;
