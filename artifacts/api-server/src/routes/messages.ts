import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { directMessagesTable, usersTable } from "@workspace/db/schema";
import { eq, or, and, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

// Send a DM
router.post("/send", async (req, res) => {
  const { senderId, receiverId, message } = req.body;
  if (!senderId || !receiverId || !message?.trim()) { res.status(400).json({ error: "senderId, receiverId, message required" }); return; }
  const [msg] = await db.insert(directMessagesTable).values({
    senderId: Number(senderId),
    receiverId: Number(receiverId),
    message: message.trim(),
  }).returning();
  res.json(msg);
});

// Get conversation between two users
router.get("/conversation/:userA/:userB", async (req, res) => {
  const userA = Number(req.params.userA);
  const userB = Number(req.params.userB);
  const msgs = await db.select({
    id: directMessagesTable.id,
    senderId: directMessagesTable.senderId,
    receiverId: directMessagesTable.receiverId,
    message: directMessagesTable.message,
    readAt: directMessagesTable.readAt,
    createdAt: directMessagesTable.createdAt,
    senderUsername: usersTable.username,
    senderAvatar: usersTable.avatarUrl,
  }).from(directMessagesTable)
    .innerJoin(usersTable, eq(usersTable.id, directMessagesTable.senderId))
    .where(or(
      and(eq(directMessagesTable.senderId, userA), eq(directMessagesTable.receiverId, userB)),
      and(eq(directMessagesTable.senderId, userB), eq(directMessagesTable.receiverId, userA))
    ))
    .orderBy(directMessagesTable.createdAt)
    .limit(100);

  // Mark received messages as read
  await db.update(directMessagesTable)
    .set({ readAt: new Date() })
    .where(and(eq(directMessagesTable.senderId, userB), eq(directMessagesTable.receiverId, userA), sql`read_at IS NULL`));

  res.json(msgs);
});

// Get all conversations for a user (inbox)
router.get("/conversations/:userId", async (req, res) => {
  const userId = Number(req.params.userId);

  // Get distinct partners
  const sent = await db.select({
    partnerId: directMessagesTable.receiverId,
    lastMessage: directMessagesTable.message,
    createdAt: directMessagesTable.createdAt,
  }).from(directMessagesTable)
    .where(eq(directMessagesTable.senderId, userId))
    .orderBy(desc(directMessagesTable.createdAt));

  const received = await db.select({
    partnerId: directMessagesTable.senderId,
    lastMessage: directMessagesTable.message,
    createdAt: directMessagesTable.createdAt,
  }).from(directMessagesTable)
    .where(eq(directMessagesTable.receiverId, userId))
    .orderBy(desc(directMessagesTable.createdAt));

  // Merge, deduplicate by partnerId, keep most recent
  const map = new Map<number, { partnerId: number; lastMessage: string; createdAt: Date }>();
  [...sent, ...received].forEach(r => {
    const existing = map.get(r.partnerId);
    if (!existing || new Date(r.createdAt) > new Date(existing.createdAt)) {
      map.set(r.partnerId, r as any);
    }
  });

  // Enrich with user info + unread count
  const conversations = await Promise.all(Array.from(map.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(async conv => {
    const [user] = await db.select({ username: usersTable.username, avatarUrl: usersTable.avatarUrl })
      .from(usersTable).where(eq(usersTable.id, conv.partnerId)).limit(1);

    const [{ count }] = await db.select({ count: sql<number>`count(*)` })
      .from(directMessagesTable)
      .where(and(
        eq(directMessagesTable.senderId, conv.partnerId),
        eq(directMessagesTable.receiverId, userId),
        sql`read_at IS NULL`
      )) as any;

    return {
      partnerId: conv.partnerId,
      username: user?.username || "Unknown",
      avatarUrl: user?.avatarUrl || "",
      lastMessage: conv.lastMessage,
      createdAt: conv.createdAt,
      unread: Number(count),
    };
  }));

  res.json(conversations);
});

// Count total unread for a user
router.get("/unread/:userId", async (req, res) => {
  const userId = Number(req.params.userId);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` })
    .from(directMessagesTable)
    .where(and(eq(directMessagesTable.receiverId, userId), sql`read_at IS NULL`)) as any;
  res.json({ unread: Number(count) });
});

export default router;
