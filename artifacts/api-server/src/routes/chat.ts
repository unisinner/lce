import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { chatMessagesTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/:channelName", async (req, res) => {
  const { channelName } = req.params;
  const messages = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.channelName, channelName))
    .orderBy(desc(chatMessagesTable.createdAt))
    .limit(60);

  res.json(messages.reverse());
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

  const [inserted] = await db
    .insert(chatMessagesTable)
    .values({ channelName, userId: Number(userId), username, message: message.trim() })
    .returning();

  res.json(inserted);
});

export default router;
