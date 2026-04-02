import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { CalculatePayoutBody } from "@workspace/api-zod";

const router: IRouter = Router();

const TIERS = [
  { name: "Platinum", minDiamonds: 50000, rate: 0.55, bonus: 0.20, description: "Top tier: 55% rate + 20% bonus diamonds" },
  { name: "Gold", minDiamonds: 20000, rate: 0.50, bonus: 0.10, description: "Gold tier: 50% rate + 10% bonus diamonds" },
  { name: "Silver", minDiamonds: 5000, rate: 0.45, bonus: 0.05, description: "Silver tier: 45% rate + 5% bonus diamonds" },
  { name: "Bronze", minDiamonds: 0, rate: 0.40, bonus: 0.00, description: "Starting tier: 40% rate" },
];

router.get("/tiers", (_req, res) => {
  res.json(TIERS);
});

router.post("/calculate", async (req, res) => {
  const parsed = CalculatePayoutBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const tier = TIERS.find(t => user.diamonds >= t.minDiamonds) ?? TIERS[TIERS.length - 1];
  const cashAmount = Math.floor(user.diamonds * tier.rate);
  const bonusDiamonds = Math.floor(user.diamonds * tier.bonus);

  res.json({
    tier: tier.name,
    rate: tier.rate,
    cashAmount,
    bonusDiamonds,
    diamonds: user.diamonds,
  });
});

export default router;
