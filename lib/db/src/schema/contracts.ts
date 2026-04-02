import { pgTable, serial, integer, timestamp, boolean, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const contractsTable = pgTable("contracts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  agencyId: integer("agency_id"),
  contractType: text("contract_type").notNull().default("standard"),
  terms: text("terms").default(""),
  startDate: timestamp("start_date").notNull().defaultNow(),
  endDate: timestamp("end_date").notNull(),
  signed: boolean("signed").notNull().default(false),
});

export const insertContractSchema = createInsertSchema(contractsTable).omit({ id: true });
export type InsertContract = z.infer<typeof insertContractSchema>;
export type Contract = typeof contractsTable.$inferSelect;
