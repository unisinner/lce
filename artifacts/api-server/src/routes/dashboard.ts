import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, leaderboardTable, transactionsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/summary/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const txns = await db.select().from(transactionsTable).where(eq(transactionsTable.userId, userId));
  const totalEarned = txns.filter(t => t.diamondsChange > 0).reduce((sum, t) => sum + t.diamondsChange, 0);
  const totalSpent = Math.abs(txns.filter(t => t.diamondsChange < 0).reduce((sum, t) => sum + t.diamondsChange, 0));
  const gamesPlayed = txns.length;

  let tier = "Bronze";
  if (user.diamonds > 50000) tier = "Platinum";
  else if (user.diamonds > 20000) tier = "Gold";
  else if (user.diamonds > 5000) tier = "Silver";

  const allUsers = await db.select({ userId: leaderboardTable.userId, score: leaderboardTable.score })
    .from(leaderboardTable).orderBy(desc(leaderboardTable.score));
  const rankIdx = allUsers.findIndex(e => e.userId === userId);
  const rank = rankIdx >= 0 ? rankIdx + 1 : allUsers.length + 1;

  res.json({
    totalDiamonds: user.diamonds,
    totalEarned,
    totalSpent,
    currentTier: tier,
    gamesPlayed,
    rank,
  });
});

export default router;
