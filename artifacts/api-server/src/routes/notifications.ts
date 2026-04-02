import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db/schema";
import { eq, and, isNull, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

// Get notifications for a user
router.get("/:userId", async (req, res) => {
  const userId = Number(req.params.userId);
  const rows = await db.select().from(notificationsTable)
    .where(eq(notificationsTable.userId, userId))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(30);
  res.json(rows);
});

// Count unread
router.get("/unread/:userId", async (req, res) => {
  const userId = Number(req.params.userId);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` })
    .from(notificationsTable)
    .where(and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt))) as any;
  res.json({ unread: Number(count) });
});

// Mark one as read
router.patch("/read/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.update(notificationsTable).set({ readAt: new Date() }).where(eq(notificationsTable.id, id));
  res.json({ success: true });
});

// Mark all as read
router.patch("/read-all/:userId", async (req, res) => {
  const userId = Number(req.params.userId);
  await db.update(notificationsTable)
    .set({ readAt: new Date() })
    .where(and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt)));
  res.json({ success: true });
});

export default router;
