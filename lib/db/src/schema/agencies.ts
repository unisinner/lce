import { pgTable, serial, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";

export const agenciesTable = pgTable("agencies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  ownerId: integer("owner_id").notNull(),
  description: text("description").default(""),
  logoUrl: text("logo_url").default(""),
  totalDiamonds: integer("total_diamonds").notNull().default(0),
  memberCount: integer("member_count").notNull().default(1),
  status: text("status").notNull().default("pending"),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const agencyMembersTable = pgTable("agency_members", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  userId: integer("user_id").notNull(),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
});

export const agencyBattlesTable = pgTable("agency_battles", {
  id: serial("id").primaryKey(),
  challengerAgencyId: integer("challenger_agency_id").notNull(),
  challengedAgencyId: integer("challenged_agency_id").notNull(),
  challengerDiamonds: integer("challenger_diamonds").notNull().default(0),
  challengedDiamonds: integer("challenged_diamonds").notNull().default(0),
  prizeDiamonds: integer("prize_diamonds").notNull().default(0),
  status: text("status").notNull().default("active"),
  winnerAgencyId: integer("winner_agency_id"),
  endsAt: timestamp("ends_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const agencyJoinRequestsTable = pgTable("agency_join_requests", {
  id: serial("id").primaryKey(),
  agencyId: integer("agency_id").notNull(),
  userId: integer("user_id").notNull(),
  message: text("message").default(""),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Agency = typeof agenciesTable.$inferSelect;
export type AgencyMember = typeof agencyMembersTable.$inferSelect;
export type AgencyBattle = typeof agencyBattlesTable.$inferSelect;
export type AgencyJoinRequest = typeof agencyJoinRequestsTable.$inferSelect;
