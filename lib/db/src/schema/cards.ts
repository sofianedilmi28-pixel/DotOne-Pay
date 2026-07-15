import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const virtualCardsTable = pgTable("virtual_cards", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().default(1),
  label: text("label").notNull(),
  last4: text("last4").notNull(),
  network: text("network").notNull(), // visa | mastercard
  status: text("status").notNull().default("active"), // active | frozen | cancelled
  color: text("color"),
  walletId: integer("wallet_id"),
  spendLimitMonthly: numeric("spend_limit_monthly", { precision: 20, scale: 2 }),
  spentThisMonth: numeric("spent_this_month", { precision: 20, scale: 2 }).notNull().default("0"),
  expiryMonth: integer("expiry_month").notNull(),
  expiryYear: integer("expiry_year").notNull(),
  /** Striga cardId — populated when the card is issued through Striga */
  strigaCardId: text("striga_card_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const paymentsTable = pgTable("payments", {
  id: serial("id").primaryKey(),
  cardId: integer("card_id").notNull(),
  amount: numeric("amount", { precision: 20, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  merchant: text("merchant").notNull(),
  merchantCategory: text("merchant_category"),
  status: text("status").notNull().default("approved"), // approved | declined | pending | refunded
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertVirtualCardSchema = createInsertSchema(virtualCardsTable).omit({ id: true, createdAt: true });
export const insertPaymentSchema = createInsertSchema(paymentsTable).omit({ id: true, createdAt: true });
export type InsertVirtualCard = z.infer<typeof insertVirtualCardSchema>;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type VirtualCard = typeof virtualCardsTable.$inferSelect;
export type Payment = typeof paymentsTable.$inferSelect;
