import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { liveSessionsTable, usersTable, followsTable, notificationsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

// Get active live sessions with streamer info
router.get("/", async (_req, res) => {
  const sessions = await db.select({
    id: liveSessionsTable.id,
    streamerId: liveSessionsTable.streamerId,
    channelName: liveSessionsTable.channelName,
    title: liveSessionsTable.title,
    isLive: liveSessionsTable.isLive,
    viewerCount: liveSessionsTable.viewerCount,
    startedAt: liveSessionsTable.startedAt,
  }).from(liveSessionsTable)
    .where(eq(liveSessionsTable.isLive, true))
    .orderBy(desc(liveSessionsTable.viewerCount))
    .limit(50);

  const enriched = await Promise.all(sessions.map(async s => {
    const [user] = await db.select({
      username: usersTable.username,
      totalDiamondsEarned: usersTable.totalDiamondsEarned,
      avatarUrl: usersTable.avatarUrl,
      bio: usersTable.bio,
    }).from(usersTable).where(eq(usersTable.id, s.streamerId)).limit(1);

    const totalDiamonds = (user as any)?.totalDiamondsEarned || 0;
    const level = getLevel(totalDiamonds);

    return {
      ...s,
      username: user?.username || "Unknown",
      avatarUrl: (user as any)?.avatarUrl || "",
      level,
      levelLabel: level.label,
      levelColor: level.color,
    };
  }));

  res.json(enriched);
});

// Start a live session (or refresh existing)
router.post("/go-live", async (req, res) => {
  const { streamerId, channelName = "live_arena", title = "Live Stream" } = req.body;
  if (!streamerId) { res.status(400).json({ error: "streamerId required" }); return; }

  const [existing] = await db.select().from(liveSessionsTable)
    .where(eq(liveSessionsTable.streamerId, Number(streamerId))).limit(1);

  let session;
  if (existing) {
    const [updated] = await db.update(liveSessionsTable).set({
      isLive: true, channelName, title, startedAt: new Date(), viewerCount: 0,
    }).where(eq(liveSessionsTable.id, existing.id)).returning();
    session = updated;
  } else {
    const [created] = await db.insert(liveSessionsTable).values({
      streamerId: Number(streamerId), channelName, title, isLive: true, viewerCount: 0,
    } as any).returning();
    session = created;
  }

  // Notify all followers
  try {
    const [streamer] = await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, Number(streamerId))).limit(1);
    const followers = await db.select({ followerId: followsTable.followerId }).from(followsTable).where(eq(followsTable.followeeId, Number(streamerId)));
    if (streamer && followers.length) {
      await db.insert(notificationsTable).values(
        followers.map(f => ({
          userId: f.followerId,
          type: "live",
          title: `@${streamer.username} is LIVE! 🔴`,
          body: title || "Live Stream",
          link: "/live",
        }))
      );
    }
  } catch {}

  res.json(session);
});

// End a live session
router.post("/end-stream", async (req, res) => {
  const { streamerId } = req.body;
  if (!streamerId) { res.status(400).json({ error: "streamerId required" }); return; }
  await db.update(liveSessionsTable).set({ isLive: false })
    .where(eq(liveSessionsTable.streamerId, Number(streamerId)));
  res.json({ success: true });
});

// Update viewer count
router.post("/viewer-count", async (req, res) => {
  const { streamerId, count } = req.body;
  if (!streamerId || count === undefined) { res.status(400).json({ error: "streamerId and count required" }); return; }
  await db.update(liveSessionsTable).set({ viewerCount: Number(count) })
    .where(eq(liveSessionsTable.streamerId, Number(streamerId)));
  res.json({ success: true });
});

function getLevel(totalDiamonds: number) {
  if (totalDiamonds >= 5000000) return { label: "Legend", emoji: "🔮", color: "#bf5af2", min: 5000000 };
  if (totalDiamonds >= 1000000) return { label: "Crown", emoji: "👑", color: "#ffd700", min: 1000000 };
  if (totalDiamonds >= 500000) return { label: "Diamond", emoji: "💎", color: "#00d4ff", min: 500000 };
  if (totalDiamonds >= 100000) return { label: "Platinum", emoji: "⚡", color: "#bf5af2", min: 100000 };
  if (totalDiamonds >= 50000) return { label: "Gold", emoji: "⭐", color: "#ffd60a", min: 50000 };
  if (totalDiamonds >= 10000) return { label: "Silver", emoji: "🌙", color: "#e0e0e0", min: 10000 };
  return { label: "Bronze", emoji: "🔥", color: "#cd7f32", min: 0 };
}

export { getLevel };
export default router;
