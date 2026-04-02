import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { followsTable, usersTable, notificationsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

// Follow a user
router.post("/", async (req, res) => {
  const { followerId, followeeId } = req.body;
  if (!followerId || !followeeId) { res.status(400).json({ error: "followerId and followeeId required" }); return; }
  if (Number(followerId) === Number(followeeId)) { res.status(400).json({ error: "Cannot follow yourself" }); return; }

  const existing = await db.select().from(followsTable)
    .where(and(eq(followsTable.followerId, Number(followerId)), eq(followsTable.followeeId, Number(followeeId)))).limit(1);
  if (existing.length) { res.status(400).json({ error: "Already following" }); return; }

  const [follow] = await db.insert(followsTable).values({
    followerId: Number(followerId),
    followeeId: Number(followeeId),
  }).returning();

  // Notify followee
  const [followerUser] = await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, Number(followerId))).limit(1);
  if (followerUser) {
    await db.insert(notificationsTable).values({
      userId: Number(followeeId),
      type: "follow",
      title: "New Follower!",
      body: `@${followerUser.username} started following you`,
      link: `/profile/${followerUser.username}`,
    } as any);
  }

  res.json(follow);
});

// Unfollow
router.delete("/:followeeId", async (req, res) => {
  const { followerId } = req.body;
  const followeeId = Number(req.params.followeeId);
  if (!followerId) { res.status(400).json({ error: "followerId required" }); return; }
  await db.delete(followsTable).where(
    and(eq(followsTable.followerId, Number(followerId)), eq(followsTable.followeeId, followeeId))
  );
  res.json({ success: true });
});

// Check if following
router.get("/check/:followerId/:followeeId", async (req, res) => {
  const { followerId, followeeId } = req.params;
  const rows = await db.select().from(followsTable)
    .where(and(eq(followsTable.followerId, Number(followerId)), eq(followsTable.followeeId, Number(followeeId)))).limit(1);
  res.json({ isFollowing: rows.length > 0 });
});

// Get followers of a user
router.get("/followers/:userId", async (req, res) => {
  const userId = Number(req.params.userId);
  const rows = await db.select({
    id: followsTable.id,
    followerId: followsTable.followerId,
    createdAt: followsTable.createdAt,
    username: usersTable.username,
    avatarUrl: usersTable.avatarUrl,
  }).from(followsTable)
    .innerJoin(usersTable, eq(usersTable.id, followsTable.followerId))
    .where(eq(followsTable.followeeId, userId));
  res.json(rows);
});

// Get who a user is following
router.get("/following/:userId", async (req, res) => {
  const userId = Number(req.params.userId);
  const rows = await db.select({
    id: followsTable.id,
    followeeId: followsTable.followeeId,
    createdAt: followsTable.createdAt,
    username: usersTable.username,
    avatarUrl: usersTable.avatarUrl,
  }).from(followsTable)
    .innerJoin(usersTable, eq(usersTable.id, followsTable.followeeId))
    .where(eq(followsTable.followerId, userId));
  res.json(rows);
});

export default router;
