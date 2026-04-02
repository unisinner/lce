import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const watchtimeTable = pgTable("watchtime", {
  id: serial("id").primaryKey(),
  viewerId: integer("viewer_id").notNull(),
  streamerId: integer("streamer_id").notNull(),
  channelName: text("channel_name").notNull().default("live_arena"),
  minutesWatched: integer("minutes_watched").notNull().default(0),
  diamondsEarned: integer("diamonds_earned").notNull().default(0),
  sessionDate: text("session_date").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Watchtime = typeof watchtimeTable.$inferSelect;
