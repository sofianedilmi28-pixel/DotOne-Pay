import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  avatar: text("avatar"),
  phone: text("phone"),
  country: text("country"),
  kycStatus: text("kyc_status").notNull().default("pending"),
  /** Striga userId — populated once the user has been onboarded to Striga */
  strigaUserId: text("striga_user_id"),
  /** Bcrypt-hashed password */
  passwordHash: text("password_hash"),
  /** Role: 'user' | 'admin' */
  role: text("role").notNull().default("user"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
