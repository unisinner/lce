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

  const accountLink = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${process.env.REPLIT_DOMAINS?.split(",")[0] || "http://localhost"}/wallet`,
    return_url: `${process.env.REPLIT_DOMAINS?.split(",")[0] || "http://localhost"}/wallet`,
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

export default router;
