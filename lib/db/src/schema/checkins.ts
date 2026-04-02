import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const checkinsTable = pgTable("checkins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  checkinDate: text("checkin_date").notNull(),
  streak: integer("streak").notNull().default(1),
  diamondsEarned: integer("diamonds_earned").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Checkin = typeof checkinsTable.$inferSelect;
