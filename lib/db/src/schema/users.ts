import { pgTable, serial, text, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").default("").notNull(),
  passwordHash: text("password_hash").notNull(),
  dateOfBirth: text("date_of_birth").default(""),
  emailVerified: boolean("email_verified").default(false).notNull(),
  role: text("role").default("user").notNull(),
  diamonds: integer("diamonds").notNull().default(500),
  balance: integer("balance").notNull().default(0),
  agencyId: integer("agency_id"),
  stripeAccountId: text("stripe_account_id").notNull().default(""),
  phone: text("phone").default(""),
  monthlyDiamonds: integer("monthly_diamonds").notNull().default(0),
  lastPayoutMonth: text("last_payout_month").default(""),
  totalDiamondsEarned: integer("total_diamonds_earned").notNull().default(0),
  referralCode: text("referral_code").default(""),
  referredBy: integer("referred_by"),
  lastCheckin: text("last_checkin").default(""),
  currentStreak: integer("current_streak").notNull().default(0),
  watchMinutes: integer("watch_minutes").notNull().default(0),
  bio: text("bio").default(""),
  avatarUrl: text("avatar_url").default(""),
  resetToken: text("reset_token").default(""),
  resetTokenExpiry: text("reset_token_expiry").default(""),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
