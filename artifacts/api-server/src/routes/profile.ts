import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, agenciesTable, giftsSentTable, fanClubMembersTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

function getLevel(totalDiamonds: number) {
  if (totalDiamonds >= 5000000) return { label: "Legend", emoji: "🔮", color: "#bf5af2" };
  if (totalDiamonds >= 1000000) return { label: "Crown", emoji: "👑", color: "#ffd700" };
  if (totalDiamonds >= 500000) return { label: "Diamond", emoji: "💎", color: "#00d4ff" };
  if (totalDiamonds >= 100000) return { label: "Platinum", emoji: "⚡", color: "#bf5af2" };
  if (totalDiamonds >= 50000) return { label: "Gold", emoji: "⭐", color: "#ffd60a" };
  if (totalDiamonds >= 10000) return { label: "Silver", emoji: "🌙", color: "#e0e0e0" };
  return { label: "Bronze", emoji: "🔥", color: "#cd7f32" };
}

function nextLevelThreshold(totalDiamonds: number): number {
  const thresholds = [10000, 50000, 100000, 500000, 1000000, 5000000];
  return thresholds.find(t => t > totalDiamonds) || thresholds[thresholds.length - 1];
}

// Get profile by username
router.get("/:username", async (req, res) => {
  const { username } = req.params;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const totalEarned = (user as any).totalDiamondsEarned || 0;
  const level = getLevel(totalEarned);
  const next = nextLevelThreshold(totalEarned);

  let agency = null;
  if (user.agencyId) {
    const [ag] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, user.agencyId)).limit(1);
    if (ag) agency = { id: ag.id, name: ag.name, logoUrl: (ag as any).logoUrl };
  }

  const recentGifts = await db.select().from(giftsSentTable)
    .where(eq(giftsSentTable.streamerId, user.id))
    .orderBy(desc(giftsSentTable.createdAt))
    .limit(10);

  const topFans = await db.select().from(fanClubMembersTable)
    .where(eq(fanClubMembersTable.streamerId, user.id))
    .orderBy(desc(fanClubMembersTable.totalGifted))
    .limit(5);

  const enrichedFans = await Promise.all(topFans.map(async f => {
    const [fanUser] = await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, f.fanId)).limit(1);
    return { ...f, fanUsername: fanUser?.username || "Unknown" };
  }));

  res.json({
    id: user.id,
    username: user.username,
    bio: (user as any).bio || "",
    avatarUrl: (user as any).avatarUrl || "",
    diamonds: user.diamonds,
    totalDiamondsEarned: totalEarned,
    level,
    levelProgress: next > 0 ? Math.min(100, Math.round((totalEarned / next) * 100)) : 100,
    nextLevelThreshold: next,
    currentStreak: (user as any).currentStreak || 0,
    role: user.role,
    agency,
    recentGifts,
    topFans: enrichedFans,
    joinedAt: user.id,
  });
});

// Update profile bio
router.patch("/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const { bio, avatarUrl } = req.body;
  await db.update(usersTable).set({ bio, avatarUrl } as any).where(eq(usersTable.id, userId));
  res.json({ success: true });
});

// Upload avatar (base64)
router.patch("/:userId/avatar", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const { avatarUrl } = req.body;
  if (!avatarUrl) { res.status(400).json({ error: "avatarUrl required" }); return; }
  await db.update(usersTable).set({ avatarUrl } as any).where(eq(usersTable.id, userId));
  res.json({ success: true });
});

export default router;
