import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const agencyTournamentsTable = pgTable("agency_tournaments", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  agencyName: text("agency_name").notNull(),
  month: text("month").notNull(),
  totalDiamonds: integer("total_diamonds").notNull().default(0),
  rank: integer("rank"),
  prize: integer("prize").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type AgencyTournament = typeof agencyTournamentsTable.$inferSelect;
