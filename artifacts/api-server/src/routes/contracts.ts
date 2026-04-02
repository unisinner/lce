import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { contractsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { SignContractBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/sign", async (req, res) => {
  const parsed = SignContractBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId } = parsed.data;

  const existing = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.userId, userId), eq(contractsTable.contractType, "standard")))
    .limit(1);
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
  const contracts = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.userId, userId), eq(contractsTable.contractType, "standard")))
    .limit(1);
  const contract = contracts[0];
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

// Get all agency contracts for a user
router.get("/agency/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const contracts = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.userId, userId), eq(contractsTable.contractType, "agency_membership")));
  res.json(contracts.map(c => ({
    id: c.id,
    agencyId: c.agencyId,
    contractType: c.contractType,
    terms: c.terms || "",
    startDate: c.startDate.toISOString(),
    endDate: c.endDate.toISOString(),
    signed: c.signed,
  })));
});

// Sign a specific contract by ID (for agency contracts)
router.post("/:id/sign", async (req, res) => {
  const contractId = parseInt(req.params.id);
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [contract] = await db.select().from(contractsTable).where(eq(contractsTable.id, contractId)).limit(1);
  if (!contract) { res.status(404).json({ error: "Contract not found" }); return; }
  if (contract.userId !== Number(userId)) { res.status(403).json({ error: "Unauthorized" }); return; }
  if (contract.signed) { res.json({ success: true, already: true }); return; }

  await db.update(contractsTable).set({ signed: true }).where(eq(contractsTable.id, contractId));
  res.json({ success: true });
});

export default router;
