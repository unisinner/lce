import { Router, type IRouter } from "express";
import Stripe from "stripe";
import { db } from "@workspace/db";
import { usersTable, transactionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { sendPayoutSms } from "../services/twilio";

const router: IRouter = Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-01-27.acacia",
});

const TIERS = [
  { name: "Platinum", minDiamonds: 50000, rate: 0.55, bonus: 0.20 },
  { name: "Gold",     minDiamonds: 20000, rate: 0.50, bonus: 0.10 },
  { name: "Silver",   minDiamonds: 5000,  rate: 0.45, bonus: 0.05 },
  { name: "Bronze",   minDiamonds: 0,     rate: 0.40, bonus: 0.00 },
];

router.post("/connect/create", async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  let accountId = user.stripeAccountId;

  if (!accountId) {
    const account = await stripe.accounts.create({
      type: "express",
      capabilities: { transfers: { requested: true } },
    });
    accountId = account.id;
    await db.update(usersTable).set({ stripeAccountId: accountId }).where(eq(usersTable.id, userId));
  }

  const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
  const baseUrl = domain ? `https://${domain}` : "http://localhost:3000";
  const accountLink = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${baseUrl}/wallet?stripe=refresh`,
    return_url: `${baseUrl}/wallet?stripe=success`,
    type: "account_onboarding",
  });

  res.json({ url: accountLink.url, accountId });
});

router.post("/payout", async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (!user.stripeAccountId) {
    res.status(400).json({ error: "No Stripe account connected. Please connect your account first." });
    return;
  }

  const tier = TIERS.find(t => user.diamonds >= t.minDiamonds) ?? TIERS[TIERS.length - 1];
  const cashAmountCents = Math.floor(user.diamonds * tier.rate);

  if (cashAmountCents < 100) {
    res.status(400).json({ error: "Minimum payout is 100 diamonds" });
    return;
  }

  const transfer = await stripe.transfers.create({
    amount: cashAmountCents,
    currency: "usd",
    destination: user.stripeAccountId,
    description: `LiveCashEmpire payout — ${user.username} (${tier.name} tier)`,
  });

  await db.update(usersTable).set({ diamonds: 0, balance: user.balance + cashAmountCents }).where(eq(usersTable.id, userId));
  await db.insert(transactionsTable).values({
    userId,
    diamondsChange: -user.diamonds,
    description: `Stripe payout: $${(cashAmountCents / 100).toFixed(2)} (${tier.name} tier)`,
  });

  if (user.phone) {
    sendPayoutSms(user.phone, user.username, (cashAmountCents / 100).toFixed(2), tier.name).catch(() => {});
  }

  res.json({
    success: true,
    transferId: transfer.id,
    amountCents: cashAmountCents,
    tier: tier.name,
  });
});

// Month-end payout: monthly_diamonds × 3 × $0.30
router.post("/monthly-payout", async (req, res) => {
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  if (!user.stripeAccountId) {
    res.status(400).json({ error: "No Stripe account connected. Please connect your account first." }); return;
  }

  const monthlyDiamonds = (user as any).monthlyDiamonds || 0;
  if (monthlyDiamonds === 0) {
    res.status(400).json({ error: "No monthly diamonds accumulated yet." }); return;
  }

  // Check month-end window (last 3 days of month)
  const now = new Date();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  const isMonthEnd = currentDay >= lastDayOfMonth - 2;

  if (!isMonthEnd) {
    const daysLeft = lastDayOfMonth - currentDay;
    res.status(400).json({ error: `Cashout is only available during the last 3 days of the month. ${daysLeft} day(s) remaining.` }); return;
  }

  // Check if already paid this month
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  if ((user as any).lastPayoutMonth === currentMonth) {
    res.status(400).json({ error: "You have already received your payout for this month." }); return;
  }

  // Formula: monthly_diamonds × 3 × $0.30 = cash in dollars
  const multiplied = monthlyDiamonds * 3;
  const cashAmountDollars = parseFloat((multiplied * 0.30).toFixed(2));
  const cashAmountCents = Math.round(cashAmountDollars * 100);

  if (cashAmountCents < 100) {
    res.status(400).json({ error: "Minimum payout is $1.00. Earn more diamonds this month." }); return;
  }

  const transfer = await stripe.transfers.create({
    amount: cashAmountCents,
    currency: "usd",
    destination: user.stripeAccountId,
    description: `LiveCashEmpire monthly payout — ${user.username} (${monthlyDiamonds.toLocaleString()} diamonds × 3 × $0.30)`,
  });

  await db.update(usersTable).set({
    monthlyDiamonds: 0,
    lastPayoutMonth: currentMonth,
    balance: user.balance + cashAmountCents,
  } as any).where(eq(usersTable.id, Number(userId)));

  await db.insert(transactionsTable).values({
    userId: Number(userId),
    diamondsChange: 0,
    description: `Month-end payout: ${monthlyDiamonds.toLocaleString()} × 3 × $0.30 = $${cashAmountDollars}`,
  });

  if (user.phone) {
    sendPayoutSms(user.phone, user.username, cashAmountDollars.toFixed(2), "Monthly").catch(() => {});
  }

  res.json({
    success: true,
    transferId: transfer.id,
    monthlyDiamonds,
    multiplied,
    cashAmount: cashAmountDollars.toFixed(2),
  });
});

export default router;
