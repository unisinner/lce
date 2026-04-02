import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const followsTable = pgTable("follows", {
  id: serial("id").primaryKey(),
  followerId: integer("follower_id").notNull(),
  followeeId: integer("followee_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Follow = typeof followsTable.$inferSelect;
