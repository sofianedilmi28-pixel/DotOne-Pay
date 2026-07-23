/**
 * Audit logging service — records all security-relevant events to the audit_logs table.
 */

import { db, auditLogsTable } from "@workspace/db";
import type { Request } from "express";

export type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "REGISTER"
  | "PASSWORD_CHANGED"
  | "KYC_STARTED"
  | "KYC_STATUS_CHANGED"
  | "WALLET_CREATED"
  | "WALLET_DELETED"
  | "CARD_CREATED"
  | "CARD_FROZEN"
  | "CARD_UNFROZEN"
  | "CARD_CANCELLED"
  | "STRIGA_ONBOARDED"
  | "MOBILE_VERIFIED"
  | "TRANSFER_INITIATED"
  | "WITHDRAWAL_INITIATED"
  | "ADMIN_USER_VIEWED"
  | "ADMIN_ROLE_CHANGED"
  | "ADMIN_AUDIT_VIEWED";

export type AuditEntity =
  | "user"
  | "wallet"
  | "card"
  | "kyc"
  | "transaction"
  | "admin"
  | "auth";

export type AuditSeverity = "info" | "warn" | "error";

interface AuditOptions {
  action: AuditAction;
  entity?: AuditEntity;
  entityId?: string | number;
  metadata?: Record<string, unknown>;
  severity?: AuditSeverity;
  req?: Request;
}

export async function audit(
  userId: number | null,
  opts: AuditOptions,
): Promise<void> {
  try {
    await db.insert(auditLogsTable).values({
      userId: userId ?? null,
      action: opts.action,
      entity: opts.entity ?? "user",
      entityId: opts.entityId != null ? String(opts.entityId) : null,
      metadata: opts.metadata ? JSON.stringify(opts.metadata) : null,
      ipAddress: opts.req?.ip ?? opts.req?.socket?.remoteAddress ?? null,
      userAgent: opts.req ? (opts.req.headers["user-agent"] ?? null) : null,
      severity: opts.severity ?? "info",
    });
  } catch (err) {
    // Never let audit failures break application flow
    console.error("[audit] Failed to write audit log:", err);
  }
}
