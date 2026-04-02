import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const fanClubMembersTable = pgTable("fan_club_members", {
  id: serial("id").primaryKey(),
  fanId: integer("fan_id").notNull(),
  streamerId: integer("streamer_id").notNull(),
  tier: text("tier").notNull().default("bronze"),
  totalGifted: integer("total_gifted").notNull().default(0),
  monthlyGifted: integer("monthly_gifted").notNull().default(0),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type FanClubMember = typeof fanClubMembersTable.$inferSelect;
