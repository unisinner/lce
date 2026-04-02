import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, leaderboardTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (_req, res) => {
  const entries = await db.select({
    userId: leaderboardTable.userId,
    score: leaderboardTable.score,
    username: usersTable.username,
    diamonds: usersTable.diamonds,
  })
    .from(leaderboardTable)
    .innerJoin(usersTable, eq(leaderboardTable.userId, usersTable.id))
    .orderBy(desc(leaderboardTable.score))
    .limit(50);

  const ranked = entries.map((e, i) => ({ rank: i + 1, ...e }));
  res.json(ranked);
});

router.get("/user/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);

  const allEntries = await db.select({ userId: leaderboardTable.userId, score: leaderboardTable.score })
    .from(leaderboardTable)
    .orderBy(desc(leaderboardTable.score));

  const idx = allEntries.findIndex(e => e.userId === userId);
  if (idx < 0) {
    res.json({ rank: allEntries.length + 1, score: 0, userId });
    return;
  }

  res.json({ rank: idx + 1, score: allEntries[idx].score, userId });
});

export default router;
