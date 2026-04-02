import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const chatBansTable = pgTable("chat_bans", {
  id: serial("id").primaryKey(),
  streamerId: integer("streamer_id").notNull(),
  bannedUserId: integer("banned_user_id").notNull(),
  channelName: text("channel_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type ChatBan = typeof chatBansTable.$inferSelect;
