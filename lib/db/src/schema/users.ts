import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  diamonds: integer("diamonds").notNull().default(500),
  balance: integer("balance").notNull().default(0),
  agencyId: integer("agency_id"),
  stripeAccountId: text("stripe_account_id").notNull().default(""),
  phone: text("phone").default(""),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
