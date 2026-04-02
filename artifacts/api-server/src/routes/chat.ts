import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { chatMessagesTable, chatBansTable } from "@workspace/db/schema";
import { eq, desc, notInArray } from "drizzle-orm";

const router: IRouter = Router();

router.get("/:channelName", async (req, res) => {
  const { channelName } = req.params;

  // Get banned user IDs for this channel
  const bans = await db.select({ bannedUserId: chatBansTable.bannedUserId })
    .from(chatBansTable).where(eq(chatBansTable.channelName, channelName));
  const bannedIds = bans.map(b => b.bannedUserId);

  let query = db.select().from(chatMessagesTable)
    .where(eq(chatMessagesTable.channelName, channelName))
    .orderBy(desc(chatMessagesTable.createdAt))
    .limit(60);

  const messages = bannedIds.length > 0
    ? await db.select().from(chatMessagesTable)
        .where(eq(chatMessagesTable.channelName, channelName))
        .orderBy(desc(chatMessagesTable.createdAt))
        .limit(60)
    : await query;

  res.json(messages.reverse().filter(m => !bannedIds.includes(m.userId)));
});

router.post("/", async (req, res) => {
  const { channelName, userId, username, message } = req.body;

  if (!channelName || !userId || !username || !message?.trim()) {
    res.status(400).json({ error: "channelName, userId, username, and message are required" });
    return;
  }

  if (message.trim().length > 200) {
    res.status(400).json({ error: "Message too long (max 200 chars)" });
    return;
  }

  // Check if user is banned from this channel
  const [ban] = await db.select().from(chatBansTable)
    .where(eq(chatBansTable.channelName, channelName))
    .limit(1);
  const bans = await db.select({ bannedUserId: chatBansTable.bannedUserId })
    .from(chatBansTable).where(eq(chatBansTable.channelName, channelName));
  if (bans.some(b => b.bannedUserId === Number(userId))) {
    res.status(403).json({ error: "You are banned from this chat" });
    return;
  }

  const [inserted] = await db
    .insert(chatMessagesTable)
    .values({ channelName, userId: Number(userId), username, message: message.trim() })
    .returning();

  res.json(inserted);
});

export default router;
