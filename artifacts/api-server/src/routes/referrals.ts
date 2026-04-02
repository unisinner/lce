import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { referralsTable, usersTable, transactionsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomBytes } from "crypto";

const router: IRouter = Router();

function generateCode(): string {
  return randomBytes(4).toString("hex").toUpperCase();
}

// Get or generate referral code for user
router.get("/code/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  let code = (user as any).referralCode;
  if (!code) {
    code = `${user.username.toUpperCase().slice(0, 4)}-${generateCode()}`;
    await db.update(usersTable).set({ referralCode: code } as any).where(eq(usersTable.id, userId));
  }

  const refs = await db.select().from(referralsTable).where(eq(referralsTable.referrerId, userId));
  res.json({
    code,
    referralCount: refs.length,
    totalCommission: refs.reduce((s, r) => s + r.commissionDiamonds, 0),
    referrals: refs,
  });
});

// Apply referral code (called on signup)
router.post("/apply", async (req, res) => {
  const { userId, code } = req.body;
  if (!userId || !code) { res.status(400).json({ error: "userId and code required" }); return; }

  const [newUser] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!newUser) { res.status(404).json({ error: "User not found" }); return; }
  if ((newUser as any).referredBy) { res.status(400).json({ error: "Already used a referral code" }); return; }

  // Find the referrer
  const allUsers = await db.select().from(usersTable);
  const referrer = allUsers.find(u => (u as any).referralCode === code.toUpperCase());
  if (!referrer) { res.status(404).json({ error: "Invalid referral code" }); return; }
  if (referrer.id === Number(userId)) { res.status(400).json({ error: "Cannot use your own code" }); return; }

  const commission = 50; // New user bonus and referrer commission
  const newUserBonus = 100;

  // Reward referrer
  await db.update(usersTable).set({
    diamonds: referrer.diamonds + commission,
    totalDiamondsEarned: (referrer as any).totalDiamondsEarned + commission,
  } as any).where(eq(usersTable.id, referrer.id));

  // Bonus for new user
  await db.update(usersTable).set({
    diamonds: newUser.diamonds + newUserBonus,
    referredBy: referrer.id,
  } as any).where(eq(usersTable.id, Number(userId)));

  // Record referral
  await db.insert(referralsTable).values({
    referrerId: referrer.id,
    referredUserId: Number(userId),
    commissionDiamonds: commission,
    status: "active",
  });

  // Transactions
  await db.insert(transactionsTable).values({
    userId: referrer.id,
    diamondsChange: commission,
    description: `Referral bonus — @${newUser.username} joined with your code 🎉`,
  } as any);
  await db.insert(transactionsTable).values({
    userId: Number(userId),
    diamondsChange: newUserBonus,
    description: `Welcome bonus — referred by @${referrer.username} 🎉`,
  } as any);

  res.json({ success: true, referrerUsername: referrer.username, newUserBonus, commission });
});

// Get referrals for a user
router.get("/list/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const refs = await db.select().from(referralsTable)
    .where(eq(referralsTable.referrerId, userId))
    .orderBy(desc(referralsTable.createdAt));

  const enriched = await Promise.all(refs.map(async r => {
    const [u] = await db.select({ username: usersTable.username }).from(usersTable)
      .where(eq(usersTable.id, r.referredUserId)).limit(1);
    return { ...r, referredUsername: u?.username || "Unknown" };
  }));

  res.json(enriched);
});

export default router;
