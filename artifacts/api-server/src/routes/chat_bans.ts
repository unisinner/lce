import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { chatBansTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

// Get banned users for a channel
router.get("/:channelName", async (req, res) => {
  const bans = await db.select().from(chatBansTable)
    .where(eq(chatBansTable.channelName, req.params.channelName));
  res.json(bans);
});

// Ban a user from a channel
router.post("/", async (req, res) => {
  const { streamerId, bannedUserId, channelName } = req.body;
  if (!streamerId || !bannedUserId || !channelName) {
    res.status(400).json({ error: "streamerId, bannedUserId, channelName required" }); return;
  }
  const existing = await db.select().from(chatBansTable)
    .where(and(
      eq(chatBansTable.channelName, channelName),
      eq(chatBansTable.bannedUserId, Number(bannedUserId))
    )).limit(1);
  if (existing.length > 0) { res.json(existing[0]); return; }
  const [ban] = await db.insert(chatBansTable).values({
    streamerId: Number(streamerId), bannedUserId: Number(bannedUserId), channelName,
  }).returning();
  res.json(ban);
});

// Unban a user from a channel
router.delete("/:channelName/:bannedUserId", async (req, res) => {
  await db.delete(chatBansTable).where(and(
    eq(chatBansTable.channelName, req.params.channelName),
    eq(chatBansTable.bannedUserId, Number(req.params.bannedUserId))
  ));
  res.json({ success: true });
});

export default router;
