import { pgTable, serial, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";

export const liveSessionsTable = pgTable("live_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  username: text("username").notNull(),
  channelName: text("channel_name").notNull().unique(),
  viewerCount: integer("viewer_count").notNull().default(0),
  agencyId: integer("agency_id"),
  agencyName: text("agency_name"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
});

export type LiveSession = typeof liveSessionsTable.$inferSelect;
