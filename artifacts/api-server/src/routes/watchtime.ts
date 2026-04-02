import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { watchtimeTable, usersTable, transactionsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

// Reward: 1 diamond per 5 minutes of watching, max 50 per day
const DIAMONDS_PER_5_MIN = 1;
const MAX_DAILY_REWARD = 50;

router.post("/ping", async (req, res) => {
  const { viewerId, streamerId, channelName = "live_arena" } = req.body;
  if (!viewerId || !streamerId) { res.status(400).json({ error: "viewerId and streamerId required" }); return; }
  if (Number(viewerId) === Number(streamerId)) { res.json({ rewarded: 0, message: "Cannot earn watchtime on own stream" }); return; }

  const today = new Date().toISOString().split("T")[0];

  const [existing] = await db.select().from(watchtimeTable)
    .where(and(eq(watchtimeTable.viewerId, Number(viewerId)), eq(watchtimeTable.sessionDate, today)))
    .limit(1);

  const minutesWatched = existing ? existing.minutesWatched + 5 : 5;
  const totalEarnedToday = existing ? existing.diamondsEarned : 0;
  const newReward = totalEarnedToday < MAX_DAILY_REWARD ? DIAMONDS_PER_5_MIN : 0;

  if (existing) {
    await db.update(watchtimeTable).set({
      minutesWatched,
      diamondsEarned: totalEarnedToday + newReward,
    }).where(eq(watchtimeTable.id, existing.id));
  } else {
    await db.insert(watchtimeTable).values({
      viewerId: Number(viewerId),
      streamerId: Number(streamerId),
      channelName,
      minutesWatched: 5,
      diamondsEarned: newReward,
      sessionDate: today,
    });
  }

  if (newReward > 0) {
    const [viewer] = await db.select().from(usersTable).where(eq(usersTable.id, Number(viewerId))).limit(1);
    if (viewer) {
      await db.update(usersTable).set({
        diamonds: viewer.diamonds + newReward,
        watchMinutes: (viewer as any).watchMinutes + 5,
      } as any).where(eq(usersTable.id, Number(viewerId)));
      await db.insert(transactionsTable).values({
        userId: Number(viewerId),
        diamondsChange: newReward,
        description: `Watch reward — ${minutesWatched} min of streaming 👁️`,
      } as any);
    }
  }

  res.json({ rewarded: newReward, totalToday: totalEarnedToday + newReward, minutesWatched });
});

router.get("/stats/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const [user] = await db.select({ watchMinutes: usersTable.watchMinutes } as any).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const today = new Date().toISOString().split("T")[0];
  const [todaySession] = await db.select().from(watchtimeTable)
    .where(and(eq(watchtimeTable.viewerId, userId), eq(watchtimeTable.sessionDate, today))).limit(1);

  res.json({
    totalMinutes: (user as any)?.watchMinutes || 0,
    todayMinutes: todaySession?.minutesWatched || 0,
    todayEarned: todaySession?.diamondsEarned || 0,
    dailyCap: MAX_DAILY_REWARD,
  });
});

export default router;
