import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().default(1),
  type: text("type").notNull(), // send | receive | exchange | crypto_buy | crypto_sell | card_payment | topup
  amount: numeric("amount", { precision: 20, scale: 8 }).notNull(),
  currency: text("currency").notNull(),
  status: text("status").notNull().default("completed"), // pending | completed | failed | cancelled
  description: text("description").notNull(),
  fromWalletId: integer("from_wallet_id"),
  toWalletId: integer("to_wallet_id"),
  recipientName: text("recipient_name"),
  recipientEmail: text("recipient_email"),
  fee: numeric("fee", { precision: 20, scale: 8 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true, createdAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactionsTable.$inferSelect;
