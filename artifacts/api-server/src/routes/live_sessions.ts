import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { liveSessionsTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

// Get all live sessions
router.get("/", async (_req, res) => {
  const sessions = await db.select().from(liveSessionsTable).orderBy(liveSessionsTable.startedAt);
  res.json(sessions);
});

// Start a live session
router.post("/start", async (req, res) => {
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const channelName = `live_${userId}`;

  await db.delete(liveSessionsTable).where(eq(liveSessionsTable.userId, Number(userId)));

  const [session] = await db.insert(liveSessionsTable).values({
    userId: Number(userId),
    username: user.username,
    channelName,
    viewerCount: 0,
    agencyId: user.agencyId ?? undefined,
  }).returning();

  res.json(session);
});

// End a live session
router.post("/end", async (req, res) => {
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }
  await db.delete(liveSessionsTable).where(eq(liveSessionsTable.userId, Number(userId)));
  res.json({ success: true });
});

// Update viewer count
router.patch("/viewers", async (req, res) => {
  const { userId, viewerCount } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }
  await db.update(liveSessionsTable).set({ viewerCount: Number(viewerCount) || 0 }).where(eq(liveSessionsTable.userId, Number(userId)));
  res.json({ success: true });
});

export default router;
