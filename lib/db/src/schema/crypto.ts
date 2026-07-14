import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const cryptoHoldingsTable = pgTable("crypto_holdings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().default(1),
  symbol: text("symbol").notNull(),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 30, scale: 18 }).notNull(),
  avgBuyPrice: numeric("avg_buy_price", { precision: 20, scale: 8 }).notNull(),
  currentPrice: numeric("current_price", { precision: 20, scale: 8 }).notNull(),
  logoUrl: text("logo_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCryptoHoldingSchema = createInsertSchema(cryptoHoldingsTable).omit({ id: true, createdAt: true });
export type InsertCryptoHolding = z.infer<typeof insertCryptoHoldingSchema>;
export type CryptoHolding = typeof cryptoHoldingsTable.$inferSelect;
