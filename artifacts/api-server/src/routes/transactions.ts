import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/user/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const txns = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.timestamp))
    .limit(50);

  res.json(txns.map(t => ({
    id: t.id,
    userId: t.userId,
    diamondsChange: t.diamondsChange,
    description: t.description,
    timestamp: t.timestamp.toISOString(),
  })));
});

export default router;
