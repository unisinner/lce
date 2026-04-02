import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, agenciesTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

const PACKAGES = [
  { id: 1, diamonds: 100,  price: 0.99,  bonus: 0 },
  { id: 2, diamonds: 500,  price: 4.99,  bonus: 0 },
  { id: 3, diamonds: 1000, price: 9.99,  bonus: 200 },
  { id: 4, diamonds: 2500, price: 24.99, bonus: 500 },
  { id: 5, diamonds: 5000, price: 49.99, bonus: 1000 },
  { id: 6, diamonds: 10000,price: 99.99, bonus: 2000 },
];

router.get("/packages", (_req, res) => {
  res.json(PACKAGES);
});

// Simulated purchase (in production, verify Stripe payment first)
router.post("/purchase", async (req, res) => {
  const { userId, packageId } = req.body;
  if (!userId || !packageId) { res.status(400).json({ error: "userId and packageId required" }); return; }

  const pkg = PACKAGES.find(p => p.id === Number(packageId));
  if (!pkg) { res.status(400).json({ error: "Invalid package" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const totalDiamonds = pkg.diamonds + pkg.bonus;
  const newDiamonds = user.diamonds + totalDiamonds;

  await db.update(usersTable).set({ diamonds: newDiamonds }).where(eq(usersTable.id, Number(userId)));

  await db.insert(transactionsTable).values({
    userId: Number(userId),
    diamondsChange: totalDiamonds,
    description: `Purchased ${pkg.diamonds} diamonds${pkg.bonus > 0 ? ` + ${pkg.bonus} bonus` : ''} for $${pkg.price}`,
  });

  // Update agency total if member of one
  if (user.agencyId) {
    await db.update(agenciesTable)
      .set({ totalDiamonds: sql`total_diamonds + ${totalDiamonds}` })
      .where(eq(agenciesTable.id, user.agencyId));
  }

  res.json({
    success: true,
    purchased: pkg.diamonds,
    bonus: pkg.bonus,
    total: totalDiamonds,
    newBalance: newDiamonds,
  });
});

export default router;
