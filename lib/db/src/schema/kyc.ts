import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const kycTable = pgTable("kyc", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().default(1),
  status: text("status").notNull().default("pending"), // pending | submitted | verified | rejected
  firstName: text("first_name"),
  lastName: text("last_name"),
  dateOfBirth: text("date_of_birth"),
  documentType: text("document_type"),
  documentNumber: text("document_number"),
  country: text("country"),
  address: text("address"),
  rejectionReason: text("rejection_reason"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertKycSchema = createInsertSchema(kycTable).omit({ id: true });
export type InsertKyc = z.infer<typeof insertKycSchema>;
export type Kyc = typeof kycTable.$inferSelect;
