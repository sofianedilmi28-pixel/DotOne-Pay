import { pgTable, serial, text, numeric, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const walletsTable = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().default(1),
  name: text("name").notNull(),
  currency: text("currency").notNull(),
  balance: numeric("balance", { precision: 20, scale: 8 }).notNull().default("0"),
  isPrimary: boolean("is_primary").notNull().default(false),
  color: text("color"),
  /** Striga walletId — the parent wallet containing this account */
  strigaWalletId: text("striga_wallet_id"),
  /** Striga accountId — the specific currency account within a wallet */
  strigaAccountId: text("striga_account_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWalletSchema = createInsertSchema(walletsTable).omit({ id: true, createdAt: true });
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Wallet = typeof walletsTable.$inferSelect;
