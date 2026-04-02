import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, agenciesTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

// Bigo-style diamond packages — larger packs = better value to drive big spends
// Platform profit: diamonds are worth ~$0.01 each when cashing out (100 💎 → ~$0.09 at 40% rate)
// but sell for much less per diamond at the $0.99 tier — healthy margin
const PACKAGES = [
  { id: 1, name: "Starter Pack",    diamonds: 100,    price: 0.99,  bonus: 0,     icon: "💎" },
  { id: 2, name: "Mini Fan Pack",   diamonds: 550,    price: 4.99,  bonus: 0,     icon: "💎" },
  { id: 3, name: "Supporter Pack",  diamonds: 1200,   price: 9.99,  bonus: 0,     icon: "💎" },
  { id: 4, name: "VIP Fan Pack",    diamonds: 3500,   price: 24.99, bonus: 0,     icon: "⚡" },
  { id: 5, name: "Big Gifter Pack", diamonds: 8000,   price: 49.99, bonus: 500,   icon: "⚡" },
  { id: 6, name: "Whale Pack",      diamonds: 17000,  price: 99.99, bonus: 2000,  icon: "👑" },
  { id: 7, name: "Boss Pack",       diamonds: 38000,  price: 199.99,bonus: 5000,  icon: "👑" },
  { id: 8, name: "Legend Pack",     diamonds: 100000, price: 499.99,bonus: 15000, icon: "🔮" },
];

router.get("/packages", (_req, res) => {
  res.json(PACKAGES);
});

// Purchase diamonds (simulated — Stripe payment verified separately)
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
    description: `Purchased ${pkg.name}: ${pkg.diamonds.toLocaleString()} diamonds${pkg.bonus > 0 ? ` + ${pkg.bonus.toLocaleString()} bonus` : ''} for $${pkg.price}`,
  });

  // Update agency total if member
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
    packageName: pkg.name,
  });
});

export default router;
