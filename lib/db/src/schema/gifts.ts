import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const giftCatalogTable = pgTable("gift_catalog", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull(),
  price: integer("price").notNull(),
  creatorReceive: integer("creator_receive").notNull().default(0),
  animationType: text("animation_type").notNull().default("float"),
  color: text("color").notNull().default("#fff"),
});

export const giftsSentTable = pgTable("gifts_sent", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull(),
  senderUsername: text("sender_username").notNull(),
  streamerId: integer("streamer_id").notNull(),
  giftId: integer("gift_id").notNull(),
  giftName: text("gift_name").notNull(),
  giftEmoji: text("gift_emoji").notNull(),
  giftPrice: integer("gift_price").notNull(),
  quantity: integer("quantity").notNull().default(1),
  channelName: text("channel_name").notNull().default("live_arena"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type GiftCatalog = typeof giftCatalogTable.$inferSelect;
export type GiftSent = typeof giftsSentTable.$inferSelect;
