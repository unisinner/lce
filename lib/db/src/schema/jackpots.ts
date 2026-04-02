import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const jackpotsTable = pgTable("jackpots", {
  id: serial("id").primaryKey(),
  entryDiamonds: integer("entry_diamonds").notNull().default(50),
  totalPool: integer("total_pool").notNull().default(0),
  entrantCount: integer("entrant_count").notNull().default(0),
  winnerId: integer("winner_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const jackpotEntriesTable = pgTable("jackpot_entries", {
  id: serial("id").primaryKey(),
  jackpotId: integer("jackpot_id").notNull(),
  userId: integer("user_id").notNull(),
});

export const insertJackpotSchema = createInsertSchema(jackpotsTable).omit({ id: true, createdAt: true });
export type InsertJackpot = z.infer<typeof insertJackpotSchema>;
export type Jackpot = typeof jackpotsTable.$inferSelect;
