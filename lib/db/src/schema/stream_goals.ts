import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const streamGoalsTable = pgTable("stream_goals", {
  id: serial("id").primaryKey(),
  streamerId: integer("streamer_id").notNull(),
  title: text("title").notNull(),
  targetDiamonds: integer("target_diamonds").notNull(),
  currentDiamonds: integer("current_diamonds").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  channelName: text("channel_name").notNull().default("live_arena"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type StreamGoal = typeof streamGoalsTable.$inferSelect;
