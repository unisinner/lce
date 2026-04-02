import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { contractsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { SignContractBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/sign", async (req, res) => {
  const parsed = SignContractBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId } = parsed.data;

  const existing = await db.select().from(contractsTable).where(eq(contractsTable.userId, userId)).limit(1);
  if (existing.length > 0) {
    const c = existing[0];
    res.json({
      id: c.id,
      userId: c.userId,
      startDate: c.startDate.toISOString(),
      endDate: c.endDate.toISOString(),
      signed: c.signed,
    });
    return;
  }

  const startDate = new Date();
  const endDate = new Date();
  endDate.setFullYear(endDate.getFullYear() + 1);

  const [contract] = await db.insert(contractsTable).values({
    userId,
    startDate,
    endDate,
    signed: true,
  }).returning();

  res.status(201).json({
    id: contract.id,
    userId: contract.userId,
    startDate: contract.startDate.toISOString(),
    endDate: contract.endDate.toISOString(),
    signed: contract.signed,
  });
});

router.get("/user/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const [contract] = await db.select().from(contractsTable).where(eq(contractsTable.userId, userId)).limit(1);
  if (!contract) {
    res.status(404).json({ error: "No active contract" });
    return;
  }
  res.json({
    id: contract.id,
    userId: contract.userId,
    startDate: contract.startDate.toISOString(),
    endDate: contract.endDate.toISOString(),
    signed: contract.signed,
  });
});

export default router;
