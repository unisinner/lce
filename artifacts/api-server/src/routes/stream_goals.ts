import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { streamGoalsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

// Get active goal for a streamer
router.get("/:streamerId", async (req, res) => {
  const streamerId = parseInt(req.params.streamerId);
  const [goal] = await db.select().from(streamGoalsTable)
    .where(and(eq(streamGoalsTable.streamerId, streamerId), eq(streamGoalsTable.isActive, true)))
    .limit(1);
  res.json(goal || null);
});

// Create/update stream goal
router.post("/", async (req, res) => {
  const { streamerId, title, targetDiamonds, channelName = "live_arena" } = req.body;
  if (!streamerId || !title || !targetDiamonds) {
    res.status(400).json({ error: "streamerId, title, targetDiamonds required" }); return;
  }

  // Deactivate existing active goal
  await db.update(streamGoalsTable).set({ isActive: false })
    .where(and(eq(streamGoalsTable.streamerId, Number(streamerId)), eq(streamGoalsTable.isActive, true)));

  const [goal] = await db.insert(streamGoalsTable).values({
    streamerId: Number(streamerId),
    title,
    targetDiamonds: Number(targetDiamonds),
    channelName,
    isActive: true,
    currentDiamonds: 0,
  }).returning();

  res.status(201).json(goal);
});

// Cancel active goal
router.delete("/:streamerId", async (req, res) => {
  const streamerId = parseInt(req.params.streamerId);
  await db.update(streamGoalsTable).set({ isActive: false })
    .where(and(eq(streamGoalsTable.streamerId, streamerId), eq(streamGoalsTable.isActive, true)));
  res.json({ success: true });
});

export default router;
