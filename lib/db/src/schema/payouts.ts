import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";

export const payoutsTable = pgTable("payouts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  diamonds: integer("diamonds").notNull().default(0),
  cashAmount: numeric("cash_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("pending"), // pending | approved | paid
  note: text("note").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const payoutLogsTable = pgTable("payout_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  payoutId: integer("payout_id"),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Payout = typeof payoutsTable.$inferSelect;
export type PayoutLog = typeof payoutLogsTable.$inferSelect;
