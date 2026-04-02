import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { giftCatalogTable, giftsSentTable, usersTable, streamGoalsTable, fanClubMembersTable, transactionsTable } from "@workspace/db/schema";
import { eq, desc, and } from "drizzle-orm";

const router: IRouter = Router();

// Seed default gift catalog if empty
async function seedGifts() {
  const existing = await db.select().from(giftCatalogTable).limit(1);
  if (existing.length > 0) return;
  await db.insert(giftCatalogTable).values([
    { name: "Rose", emoji: "🌹", price: 1, animationType: "float", color: "#ff6b6b" },
    { name: "Kiss", emoji: "💋", price: 5, animationType: "float", color: "#ff4d8d" },
    { name: "Heart", emoji: "❤️‍🔥", price: 10, animationType: "pulse", color: "#ff2d55" },
    { name: "Star", emoji: "⭐", price: 25, animationType: "spin", color: "#ffd60a" },
    { name: "Diamond", emoji: "💎", price: 50, animationType: "spin", color: "#00d4ff" },
    { name: "Crown", emoji: "👑", price: 100, animationType: "bounce", color: "#ffd700" },
    { name: "Fireworks", emoji: "🎆", price: 200, animationType: "explode", color: "#bf5af2" },
    { name: "Sports Car", emoji: "🏎️", price: 500, animationType: "zoom", color: "#ff3b30" },
    { name: "Yacht", emoji: "🛥️", price: 1000, animationType: "zoom", color: "#007aff" },
    { name: "Private Jet", emoji: "✈️", price: 5000, animationType: "zoom", color: "#30d158" },
  ]);
}
seedGifts().catch(() => {});

// Get gift catalog
router.get("/catalog", async (_req, res) => {
  const gifts = await db.select().from(giftCatalogTable).orderBy(giftCatalogTable.price);
  res.json(gifts);
});

// Send a gift during a stream
router.post("/send", async (req, res) => {
  const { senderId, streamerId, giftId, quantity = 1, channelName = "live_arena" } = req.body;
  if (!senderId || !streamerId || !giftId) {
    res.status(400).json({ error: "senderId, streamerId, giftId required" }); return;
  }

  const [gift] = await db.select().from(giftCatalogTable).where(eq(giftCatalogTable.id, Number(giftId))).limit(1);
  if (!gift) { res.status(404).json({ error: "Gift not found" }); return; }

  const totalCost = gift.price * Number(quantity);

  const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, Number(senderId))).limit(1);
  if (!sender) { res.status(404).json({ error: "Sender not found" }); return; }
  if (sender.diamonds < totalCost) {
    res.status(400).json({ error: `Not enough diamonds. Need ${totalCost}, have ${sender.diamonds}.` }); return;
  }

  const [streamer] = await db.select().from(usersTable).where(eq(usersTable.id, Number(streamerId))).limit(1);
  if (!streamer) { res.status(404).json({ error: "Streamer not found" }); return; }

  // Deduct from sender
  await db.update(usersTable).set({
    diamonds: sender.diamonds - totalCost,
  }).where(eq(usersTable.id, Number(senderId)));

  // Credit streamer
  await db.update(usersTable).set({
    diamonds: streamer.diamonds + totalCost,
    monthlyDiamonds: streamer.monthlyDiamonds + totalCost,
    totalDiamondsEarned: (streamer.totalDiamondsEarned || 0) + totalCost,
  } as any).where(eq(usersTable.id, Number(streamerId)));

  // Record the gift
  const [sent] = await db.insert(giftsSentTable).values({
    senderId: Number(senderId),
    senderUsername: sender.username,
    streamerId: Number(streamerId),
    giftId: gift.id,
    giftName: gift.name,
    giftEmoji: gift.emoji,
    giftPrice: gift.price,
    quantity: Number(quantity),
    channelName,
  }).returning();

  // Record transaction for sender
  await db.insert(transactionsTable).values({
    userId: Number(senderId),
    diamondsChange: -totalCost,
    description: `Sent ${quantity}x ${gift.emoji} ${gift.name} to @${streamer.username}`,
  } as any);

  // Record transaction for streamer
  await db.insert(transactionsTable).values({
    userId: Number(streamerId),
    diamondsChange: totalCost,
    description: `Received ${quantity}x ${gift.emoji} ${gift.name} from @${sender.username}`,
  } as any);

  // Update stream goal if active
  const [goal] = await db.select().from(streamGoalsTable)
    .where(and(eq(streamGoalsTable.streamerId, Number(streamerId)), eq(streamGoalsTable.isActive, true)))
    .limit(1);
  if (goal) {
    const newAmount = Math.min(goal.currentDiamonds + totalCost, goal.targetDiamonds);
    const isComplete = newAmount >= goal.targetDiamonds;
    await db.update(streamGoalsTable).set({
      currentDiamonds: newAmount,
      ...(isComplete ? { isActive: false, completedAt: new Date() } : {}),
    }).where(eq(streamGoalsTable.id, goal.id));
  }

  // Update fan club tier
  const tierThresholds = [
    { tier: "gold", min: 10000 },
    { tier: "silver", min: 1000 },
    { tier: "bronze", min: 0 },
  ];
  const [existingFan] = await db.select().from(fanClubMembersTable)
    .where(and(eq(fanClubMembersTable.fanId, Number(senderId)), eq(fanClubMembersTable.streamerId, Number(streamerId))))
    .limit(1);
  if (existingFan) {
    const newTotal = existingFan.totalGifted + totalCost;
    const newTier = tierThresholds.find(t => newTotal >= t.min)?.tier || "bronze";
    await db.update(fanClubMembersTable).set({
      totalGifted: newTotal,
      monthlyGifted: existingFan.monthlyGifted + totalCost,
      tier: newTier,
      updatedAt: new Date(),
    }).where(eq(fanClubMembersTable.id, existingFan.id));
  } else {
    await db.insert(fanClubMembersTable).values({
      fanId: Number(senderId),
      streamerId: Number(streamerId),
      totalGifted: totalCost,
      monthlyGifted: totalCost,
      tier: "bronze",
    });
  }

  res.status(201).json({ ...sent, totalCost });
});

// Get recent gifts for a stream (for animation polling)
router.get("/stream/:channelName", async (req, res) => {
  const { channelName } = req.params;
  const since = req.query.since ? Number(req.query.since) : Date.now() - 10000;
  const gifts = await db.select().from(giftsSentTable)
    .where(eq(giftsSentTable.channelName, channelName))
    .orderBy(desc(giftsSentTable.createdAt))
    .limit(20);
  const filtered = gifts.filter(g => new Date(g.createdAt).getTime() > since);
  res.json(filtered);
});

// Get gift history for a streamer
router.get("/history/:streamerId", async (req, res) => {
  const streamerId = parseInt(req.params.streamerId);
  const gifts = await db.select().from(giftsSentTable)
    .where(eq(giftsSentTable.streamerId, streamerId))
    .orderBy(desc(giftsSentTable.createdAt))
    .limit(50);
  res.json(gifts);
});

export default router;
