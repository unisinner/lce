import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { checkinsTable, usersTable, transactionsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

// Daily check-in rewards by streak
function getCheckinReward(streak: number): number {
  if (streak >= 30) return 500;
  if (streak >= 14) return 200;
  if (streak >= 7) return 100;
  if (streak >= 3) return 50;
  return 20;
}

router.post("/", async (req, res) => {
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const today = new Date().toISOString().split("T")[0];

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const lastCheckin = (user as any).lastCheckin || "";
  if (lastCheckin === today) {
    res.status(400).json({ error: "Already checked in today!", alreadyDone: true }); return;
  }

  // Check if yesterday's streak continues
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];
  const streak = lastCheckin === yesterdayStr ? ((user as any).currentStreak || 0) + 1 : 1;
  const reward = getCheckinReward(streak);

  await db.update(usersTable).set({
    diamonds: user.diamonds + reward,
    monthlyDiamonds: user.monthlyDiamonds + reward,
    totalDiamondsEarned: (user as any).totalDiamondsEarned + reward,
    lastCheckin: today,
    currentStreak: streak,
  } as any).where(eq(usersTable.id, Number(userId)));

  await db.insert(checkinsTable).values({
    userId: Number(userId),
    checkinDate: today,
    streak,
    diamondsEarned: reward,
  });

  await db.insert(transactionsTable).values({
    userId: Number(userId),
    diamondsChange: reward,
    description: `Daily check-in bonus! Streak: ${streak} day${streak !== 1 ? "s" : ""} 🔥`,
  } as any);

  res.json({ success: true, streak, reward, today });
});

router.get("/status/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const [user] = await db.select({
    lastCheckin: usersTable.lastCheckin,
    currentStreak: usersTable.currentStreak,
  } as any).from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  const today = new Date().toISOString().split("T")[0];
  const checkedInToday = (user as any)?.lastCheckin === today;
  const streak = (user as any)?.currentStreak || 0;
  const nextReward = getCheckinReward(checkedInToday ? streak : streak + 1);

  res.json({
    checkedInToday,
    streak,
    nextReward,
    milestones: [
      { days: 3, reward: 50 },
      { days: 7, reward: 100 },
      { days: 14, reward: 200 },
      { days: 30, reward: 500 },
    ],
  });
});

export default router;
