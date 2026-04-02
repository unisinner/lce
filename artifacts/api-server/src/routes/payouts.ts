import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { payoutsTable, payoutLogsTable, usersTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import Stripe from "stripe";
import { sendPayoutSms } from "../services/twilio";

const router: IRouter = Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-01-27.acacia",
});

// Formula: monthly_diamonds × 3 × $0.30
function calcCash(monthlyDiamonds: number): string {
  return (monthlyDiamonds * 3 * 0.30).toFixed(2);
}

// User requests a payout (creates pending record)
router.post("/request", async (req, res) => {
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const monthlyDiamonds = (user as any).monthlyDiamonds || 0;
  if (monthlyDiamonds === 0) {
    res.status(400).json({ error: "No monthly diamonds accumulated yet." }); return;
  }

  // Check month-end window (last 3 days)
  const now = new Date();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const isMonthEnd = now.getDate() >= lastDayOfMonth - 2;
  if (!isMonthEnd) {
    const daysLeft = lastDayOfMonth - now.getDate();
    res.status(400).json({ error: `Payout requests open during the last 3 days of the month. ${daysLeft} day(s) remaining.` }); return;
  }

  // Check for an existing pending payout this month
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  if ((user as any).lastPayoutMonth === currentMonth) {
    res.status(400).json({ error: "You have already requested a payout for this month." }); return;
  }

  const cashAmount = calcCash(monthlyDiamonds);

  const [payout] = await db.insert(payoutsTable).values({
    userId: Number(userId),
    diamonds: monthlyDiamonds,
    cashAmount,
    status: "pending",
    note: `${monthlyDiamonds.toLocaleString()} diamonds × 3 × $0.30`,
  }).returning();

  // Log the request
  await db.insert(payoutLogsTable).values({
    userId: Number(userId),
    payoutId: payout.id,
    description: `Payout requested: ${monthlyDiamonds.toLocaleString()} monthly diamonds → $${cashAmount}`,
    amount: cashAmount,
  });

  res.status(201).json(payout);
});

// Get all payouts for a user
router.get("/user/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const payouts = await db.select().from(payoutsTable)
    .where(eq(payoutsTable.userId, userId))
    .orderBy(desc(payoutsTable.createdAt))
    .limit(20);
  res.json(payouts);
});

// Get payout logs for a user
router.get("/logs/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const logs = await db.select().from(payoutLogsTable)
    .where(eq(payoutLogsTable.userId, userId))
    .orderBy(desc(payoutLogsTable.createdAt))
    .limit(50);
  res.json(logs);
});

// Get ALL pending payouts (admin)
router.get("/pending", async (_req, res) => {
  const payouts = await db.select().from(payoutsTable)
    .where(eq(payoutsTable.status, "pending"))
    .orderBy(payoutsTable.createdAt);

  // Attach username to each payout
  const enriched = await Promise.all(payouts.map(async p => {
    const [user] = await db.select({ username: usersTable.username, stripeAccountId: usersTable.stripeAccountId, phone: usersTable.phone })
      .from(usersTable).where(eq(usersTable.id, p.userId)).limit(1);
    return { ...p, username: user?.username || "Unknown", hasStripe: !!user?.stripeAccountId };
  }));

  res.json(enriched);
});

// Get ALL approved payouts (admin)
router.get("/approved", async (_req, res) => {
  const payouts = await db.select().from(payoutsTable)
    .where(eq(payoutsTable.status, "approved"))
    .orderBy(payoutsTable.createdAt);
  const enriched = await Promise.all(payouts.map(async p => {
    const [user] = await db.select({ username: usersTable.username, stripeAccountId: usersTable.stripeAccountId, phone: usersTable.phone })
      .from(usersTable).where(eq(usersTable.id, p.userId)).limit(1);
    return { ...p, username: user?.username || "Unknown", hasStripe: !!user?.stripeAccountId };
  }));
  res.json(enriched);
});

// Admin: Deny a payout — refunds diamonds to creator
router.post("/:id/deny", async (req, res) => {
  const payoutId = parseInt(req.params.id);
  const { adminUserId, reason = "Denied by admin" } = req.body;

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }

  const [payout] = await db.select().from(payoutsTable).where(eq(payoutsTable.id, payoutId)).limit(1);
  if (!payout) { res.status(404).json({ error: "Payout not found" }); return; }
  if (payout.status !== "pending" && payout.status !== "approved") {
    res.status(400).json({ error: `Cannot deny a payout with status: ${payout.status}` }); return;
  }

  // Refund monthly diamonds back to creator
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, payout.userId)).limit(1);
  if (user) {
    await db.update(usersTable).set({
      monthlyDiamonds: (user.monthlyDiamonds || 0) + payout.diamonds,
    } as any).where(eq(usersTable.id, payout.userId));
  }

  await db.update(payoutsTable).set({ status: "denied", updatedAt: new Date() }).where(eq(payoutsTable.id, payoutId));

  await db.insert(payoutLogsTable).values({
    userId: payout.userId,
    payoutId,
    description: `Payout denied by admin — ${payout.diamonds.toLocaleString()} monthly diamonds refunded. Reason: ${reason}`,
    amount: payout.cashAmount,
  });

  res.json({ success: true, diamondsRefunded: payout.diamonds });
});

// Admin: Approve a payout
router.post("/:id/approve", async (req, res) => {
  const payoutId = parseInt(req.params.id);
  const { adminUserId } = req.body;

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }

  const [payout] = await db.select().from(payoutsTable).where(eq(payoutsTable.id, payoutId)).limit(1);
  if (!payout) { res.status(404).json({ error: "Payout not found" }); return; }
  if (payout.status !== "pending") { res.status(400).json({ error: `Payout is already ${payout.status}` }); return; }

  await db.update(payoutsTable).set({ status: "approved", updatedAt: new Date() }).where(eq(payoutsTable.id, payoutId));

  await db.insert(payoutLogsTable).values({
    userId: payout.userId,
    payoutId,
    description: `Payout approved by admin — $${payout.cashAmount} ready for transfer`,
    amount: payout.cashAmount,
  });

  res.json({ success: true });
});

// Admin: Mark payout as paid (triggers Stripe transfer)
router.post("/:id/pay", async (req, res) => {
  const payoutId = parseInt(req.params.id);
  const { adminUserId } = req.body;

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }

  const [payout] = await db.select().from(payoutsTable).where(eq(payoutsTable.id, payoutId)).limit(1);
  if (!payout) { res.status(404).json({ error: "Payout not found" }); return; }
  if (payout.status !== "approved") { res.status(400).json({ error: "Payout must be approved before payment" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, payout.userId)).limit(1);
  if (!user?.stripeAccountId) { res.status(400).json({ error: "User has no Stripe account connected" }); return; }

  const cashAmountCents = Math.round(parseFloat(String(payout.cashAmount)) * 100);
  if (cashAmountCents < 100) { res.status(400).json({ error: "Amount too small for transfer" }); return; }

  const transfer = await stripe.transfers.create({
    amount: cashAmountCents,
    currency: "usd",
    destination: user.stripeAccountId,
    description: `LiveCashEmpire payout #${payoutId} — ${user.username} (${payout.diamonds.toLocaleString()} diamonds × 3 × $0.30)`,
  });

  // Mark payout paid + reset user's monthly diamonds
  await db.update(payoutsTable).set({ status: "paid", updatedAt: new Date() }).where(eq(payoutsTable.id, payoutId));
  await db.update(usersTable).set({
    monthlyDiamonds: 0,
    lastPayoutMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`,
    balance: user.balance + cashAmountCents,
  } as any).where(eq(usersTable.id, payout.userId));

  await db.insert(payoutLogsTable).values({
    userId: payout.userId,
    payoutId,
    description: `Stripe transfer completed — $${payout.cashAmount} sent (Transfer ID: ${transfer.id})`,
    amount: payout.cashAmount,
  });

  if (user.phone) {
    sendPayoutSms(user.phone, user.username, String(payout.cashAmount), "Monthly").catch(() => {});
  }

  res.json({ success: true, transferId: transfer.id, amountPaid: payout.cashAmount });
});

export default router;
