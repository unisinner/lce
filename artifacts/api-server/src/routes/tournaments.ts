import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { agencyTournamentsTable, agenciesTable, usersTable, giftsSentTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// Get current month leaderboard
router.get("/leaderboard", async (_req, res) => {
  const month = currentMonth();
  let entries = await db.select().from(agencyTournamentsTable)
    .where(eq(agencyTournamentsTable.month, month))
    .orderBy(desc(agencyTournamentsTable.totalDiamonds));

  // If no entries yet, build them from agencies
  if (entries.length === 0) {
    const agencies = await db.select().from(agenciesTable).where(eq(agenciesTable.status, "approved"));
    if (agencies.length > 0) {
      const toInsert = agencies.map(a => ({
        agencyId: a.id,
        agencyName: a.name,
        month,
        totalDiamonds: 0,
        prize: 0,
      }));
      await db.insert(agencyTournamentsTable).values(toInsert).onConflictDoNothing();
      entries = await db.select().from(agencyTournamentsTable)
        .where(eq(agencyTournamentsTable.month, month))
        .orderBy(desc(agencyTournamentsTable.totalDiamonds));
    }
  }

  // Assign prizes
  const prizes = [50000, 25000, 10000, 5000, 2000];
  const ranked = entries.map((e, i) => ({
    ...e,
    rank: i + 1,
    prize: prizes[i] || 0,
  }));

  res.json({ month, entries: ranked });
});

// Add diamonds to agency tournament (called when member earns diamonds)
router.post("/contribute", async (req, res) => {
  const { agencyId, diamonds } = req.body;
  if (!agencyId || !diamonds) { res.status(400).json({ error: "agencyId and diamonds required" }); return; }

  const month = currentMonth();
  const [existing] = await db.select().from(agencyTournamentsTable)
    .where(eq(agencyTournamentsTable.agencyId, Number(agencyId))).limit(1);

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, Number(agencyId))).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  if (existing && existing.month === month) {
    await db.update(agencyTournamentsTable).set({
      totalDiamonds: existing.totalDiamonds + Number(diamonds),
      updatedAt: new Date(),
    }).where(eq(agencyTournamentsTable.id, existing.id));
  } else {
    await db.insert(agencyTournamentsTable).values({
      agencyId: Number(agencyId),
      agencyName: agency.name,
      month,
      totalDiamonds: Number(diamonds),
      prize: 0,
    });
  }

  res.json({ success: true });
});

// Get all-time winners
router.get("/history", async (_req, res) => {
  const history = await db.select().from(agencyTournamentsTable)
    .orderBy(desc(agencyTournamentsTable.month), desc(agencyTournamentsTable.totalDiamonds))
    .limit(50);
  res.json(history);
});

export default router;
