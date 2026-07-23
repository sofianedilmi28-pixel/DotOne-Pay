import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  /** User who performed the action (null for anonymous) */
  userId: integer("user_id"),
  /** Short action code: LOGIN_SUCCESS, CARD_FROZEN, KYC_STARTED, etc. */
  action: text("action").notNull(),
  /** Entity type: user | wallet | card | kyc | transaction | admin */
  entity: text("entity").notNull().default("user"),
  /** ID of the affected entity, if applicable */
  entityId: text("entity_id"),
  /** Arbitrary JSON payload for context */
  metadata: text("metadata"),
  /** Originating IP address */
  ipAddress: text("ip_address"),
  /** User-Agent string */
  userAgent: text("user_agent"),
  /** Severity: info | warn | error */
  severity: text("severity").notNull().default("info"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type AuditLog = typeof auditLogsTable.$inferSelect;
