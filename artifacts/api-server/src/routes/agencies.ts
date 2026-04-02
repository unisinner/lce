import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, agenciesTable, agencyMembersTable, agencyBattlesTable, transactionsTable, contractsTable } from "@workspace/db/schema";
import { eq, sql, and, or } from "drizzle-orm";

const AGENCY_INCENTIVE_DIAMONDS = 100000;

function buildAgencyContractTerms(agency: { name: string }, username: string): string {
  const now = new Date();
  const contractEnd = new Date(new Date(now).setFullYear(now.getFullYear() + 1));
  const startStr = now.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const endStr = contractEnd.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  return `LIVECASHEMPIRE AGENCY MEMBERSHIP AGREEMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Agency:          ${agency.name}
Member:          ${username}
Effective Date:  ${startStr}
Expiration Date: ${endStr}
Contract Term:   1 (One) Year

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TERMS & CONDITIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. CONTRACT DURATION
   This agreement is valid for one (1) full year from the effective date above.
   Upon expiration, this contract may be renewed by mutual agreement.

2. DIAMOND ACCUMULATION
   All diamonds earned through live streaming, games, and platform activities
   during your membership period accumulate toward your monthly balance.
   Your monthly balance resets after each month-end payout cycle.

3. MONTHLY PAYOUT SCHEDULE
   Payouts are processed at the end of each calendar month (final 3 days).
   Your accumulated monthly diamonds are multiplied by 3, then converted at
   $0.30 per diamond.

   Formula: (Monthly Diamonds × 3) × $0.30 = Cash Payout

   Example: 1,000 monthly diamonds → 3,000 × $0.30 = $900.00 payout

4. AGENCY MEMBERSHIP OBLIGATIONS
   - Stream actively at least once per week during the contract term
   - Represent ${agency.name} professionally during all live sessions
   - Adhere to all LiveCashEmpire Community Guidelines and Terms of Service
   - Promote the agency during live broadcasts when appropriate

5. CASHOUT ELIGIBILITY
   Cashouts may only be requested during the final 3 days of each calendar
   month. Monthly diamonds do NOT roll over — all accumulated monthly diamonds
   are cleared after each payout cycle.

6. AGENCY REVENUE SHARE
   A portion of diamonds earned during agency-affiliated streams contributes
   to the agency's total diamond pool, boosting the agency's leaderboard rank.

7. AGENCY OWNER INCENTIVE
   Upon admin approval of ${agency.name}, the agency owner receives a one-time
   incentive of 100,000 diamonds to fund agency operations and growth.

8. TERMINATION
   Either party may terminate this agreement with 7 days written notice.
   Upon termination, any remaining monthly diamonds for that cycle are forfeited.
   The agency owner may not transfer ownership without platform admin approval.

9. GOVERNING LAW
   This agreement is governed by the Terms of Service of LiveCashEmpire.
   All disputes shall be resolved through the platform's dispute resolution process.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
By joining ${agency.name} on LiveCashEmpire, the member agrees to all terms
and conditions listed in this one-year contract.
Contract valid: ${startStr} through ${endStr}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`;
}

const router: IRouter = Router();

function getAge(dob: string): number {
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

// List approved agencies (public)
router.get("/", async (_req, res) => {
  const agencies = await db.select().from(agenciesTable)
    .where(eq(agenciesTable.status, "approved"))
    .orderBy(sql`total_diamonds desc`).limit(50);
  res.json(agencies);
});

// List pending agencies (admin only)
router.get("/pending", async (_req, res) => {
  const agencies = await db.select().from(agenciesTable)
    .where(eq(agenciesTable.status, "pending"))
    .orderBy(sql`created_at asc`);
  res.json(agencies);
});

// Admin approve agency — awards 100k diamonds to owner + creates contracts for all members
router.post("/:id/approve", async (req, res) => {
  const id = parseInt(req.params.id);
  const { adminUserId } = req.body;

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") {
    res.status(403).json({ error: "Admin access required" }); return;
  }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, id)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }
  if (agency.status === "approved") { res.status(400).json({ error: "Agency is already approved" }); return; }

  // Approve agency
  await db.update(agenciesTable).set({ status: "approved", approvedAt: new Date() }).where(eq(agenciesTable.id, id));

  // Award 100,000 diamond incentive to owner
  const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, agency.ownerId)).limit(1);
  if (owner) {
    await db.update(usersTable).set({
      diamonds: owner.diamonds + AGENCY_INCENTIVE_DIAMONDS,
      monthlyDiamonds: owner.monthlyDiamonds + AGENCY_INCENTIVE_DIAMONDS,
    }).where(eq(usersTable.id, agency.ownerId));
    await db.insert(transactionsTable).values({
      userId: agency.ownerId,
      diamondsChange: AGENCY_INCENTIVE_DIAMONDS,
      description: `🎉 Agency approval incentive: ${agency.name} — ${AGENCY_INCENTIVE_DIAMONDS.toLocaleString()} diamonds awarded!`,
    });
  }

  // Auto-create contracts for all agency members
  const members = await db.select().from(agencyMembersTable).where(eq(agencyMembersTable.agencyId, id));
  const contractEnd = new Date(new Date().setFullYear(new Date().getFullYear() + 1)); // one year from approval
  for (const member of members) {
    const [memberUser] = await db.select().from(usersTable).where(eq(usersTable.id, member.userId)).limit(1);
    if (!memberUser) continue;
    const terms = buildAgencyContractTerms(agency, memberUser.username);
    await db.insert(contractsTable).values({
      userId: member.userId,
      agencyId: id,
      contractType: "agency_membership",
      terms,
      endDate: contractEnd,
      signed: false,
    });
  }

  res.json({ success: true, incentiveDiamonds: AGENCY_INCENTIVE_DIAMONDS, contractsCreated: members.length });
});

// Admin reject agency
router.post("/:id/reject", async (req, res) => {
  const id = parseInt(req.params.id);
  const { adminUserId, reason } = req.body;
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, id)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  await db.update(agenciesTable).set({ status: "rejected" }).where(eq(agenciesTable.id, id));
  res.json({ success: true });
});

// Get single agency with owner info + members
router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, id)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const members = await db
    .select({ id: usersTable.id, username: usersTable.username, diamonds: usersTable.diamonds })
    .from(agencyMembersTable)
    .innerJoin(usersTable, eq(agencyMembersTable.userId, usersTable.id))
    .where(eq(agencyMembersTable.agencyId, id));

  const [owner] = await db.select({ username: usersTable.username }).from(usersTable).where(eq(usersTable.id, agency.ownerId)).limit(1);

  res.json({ ...agency, ownerUsername: owner?.username, members });
});

// Create agency (requires 21+, 1000 diamonds)
router.post("/", async (req, res) => {
  const { userId, name, description } = req.body;
  if (!userId || !name) { res.status(400).json({ error: "userId and name required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  if (user.agencyId) { res.status(400).json({ error: "You are already in an agency" }); return; }

  if (user.dateOfBirth) {
    const age = getAge(user.dateOfBirth);
    if (age < 21) { res.status(400).json({ error: "Agency owners must be 21 or older" }); return; }
  }

  if (user.diamonds < 1000) {
    res.status(400).json({ error: "You need at least 1,000 diamonds to create an agency" }); return;
  }

  const existing = await db.select().from(agenciesTable).where(eq(agenciesTable.name, name)).limit(1);
  if (existing.length > 0) { res.status(400).json({ error: "Agency name already taken" }); return; }

  const [agency] = await db.insert(agenciesTable).values({
    name, ownerId: Number(userId), description: description || "", totalDiamonds: 1000, memberCount: 1,
  }).returning();

  await db.update(usersTable).set({
    diamonds: user.diamonds - 1000,
    agencyId: agency.id,
    role: "agency_owner",
  }).where(eq(usersTable.id, Number(userId)));

  await db.insert(agencyMembersTable).values({ agencyId: agency.id, userId: Number(userId) });
  await db.insert(transactionsTable).values({ userId: Number(userId), diamondsChange: -1000, description: `Created agency: ${name}` });

  res.status(201).json(agency);
});

// Join agency (auto-creates contract if agency is approved)
router.post("/:id/join", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  if (user.agencyId) { res.status(400).json({ error: "Already in an agency" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }
  if (agency.status !== "approved") { res.status(400).json({ error: "This agency is pending approval and not yet open for members" }); return; }

  await db.insert(agencyMembersTable).values({ agencyId, userId: Number(userId) });
  await db.update(usersTable).set({ agencyId }).where(eq(usersTable.id, Number(userId)));
  await db.update(agenciesTable).set({
    memberCount: agency.memberCount + 1,
    totalDiamonds: agency.totalDiamonds + user.diamonds,
  }).where(eq(agenciesTable.id, agencyId));

  // Auto-create agency contract for new member — 1 year term
  const contractEnd = new Date(new Date().setFullYear(new Date().getFullYear() + 1));
  const terms = buildAgencyContractTerms(agency, user.username);
  await db.insert(contractsTable).values({
    userId: Number(userId),
    agencyId,
    contractType: "agency_membership",
    terms,
    endDate: contractEnd,
    signed: false,
  });

  res.json({ success: true, contractCreated: true });
});

// Leave agency
router.post("/:id/leave", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const { userId } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }
  if (agency.ownerId === Number(userId)) { res.status(400).json({ error: "Owner cannot leave — transfer ownership first" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  await db.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, Number(userId)));
  await db.update(agenciesTable).set({
    memberCount: Math.max(0, agency.memberCount - 1),
    totalDiamonds: Math.max(0, agency.totalDiamonds - (user?.diamonds || 0)),
  }).where(eq(agenciesTable.id, agencyId));

  res.json({ success: true });
});

// List battles
router.get("/battles/all", async (_req, res) => {
  const battles = await db.select().from(agencyBattlesTable).orderBy(sql`created_at desc`).limit(20);
  res.json(battles);
});

// Create battle
router.post("/battles", async (req, res) => {
  const { userId, challengedAgencyId, prizeDiamonds, durationMinutes } = req.body;
  if (!userId || !challengedAgencyId || !prizeDiamonds) {
    res.status(400).json({ error: "userId, challengedAgencyId, and prizeDiamonds required" }); return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user?.agencyId) { res.status(400).json({ error: "You must be in an agency to start a battle" }); return; }
  if (user.agencyId === Number(challengedAgencyId)) { res.status(400).json({ error: "Cannot battle your own agency" }); return; }

  const endsAt = new Date(Date.now() + (durationMinutes || 30) * 60 * 1000);

  const [battle] = await db.insert(agencyBattlesTable).values({
    challengerAgencyId: user.agencyId,
    challengedAgencyId: Number(challengedAgencyId),
    prizeDiamonds: Number(prizeDiamonds),
    status: "active",
    endsAt,
  }).returning();

  res.status(201).json(battle);
});

// Contribute to battle
router.post("/battles/:battleId/contribute", async (req, res) => {
  const battleId = parseInt(req.params.battleId);
  const { userId, agencyId, diamonds } = req.body;
  if (!userId || !agencyId || !diamonds) { res.status(400).json({ error: "userId, agencyId, diamonds required" }); return; }

  const [battle] = await db.select().from(agencyBattlesTable).where(eq(agencyBattlesTable.id, battleId)).limit(1);
  if (!battle) { res.status(404).json({ error: "Battle not found" }); return; }
  if (battle.status !== "active") { res.status(400).json({ error: "Battle is not active" }); return; }
  if (new Date() > new Date(battle.endsAt)) { res.status(400).json({ error: "Battle has ended" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user || user.diamonds < Number(diamonds)) { res.status(400).json({ error: "Not enough diamonds" }); return; }

  await db.update(usersTable).set({ diamonds: user.diamonds - Number(diamonds) }).where(eq(usersTable.id, Number(userId)));
  await db.insert(transactionsTable).values({ userId: Number(userId), diamondsChange: -Number(diamonds), description: `Agency battle contribution (battle #${battleId})` });

  if (Number(agencyId) === battle.challengerAgencyId) {
    await db.update(agencyBattlesTable).set({ challengerDiamonds: battle.challengerDiamonds + Number(diamonds) }).where(eq(agencyBattlesTable.id, battleId));
  } else {
    await db.update(agencyBattlesTable).set({ challengedDiamonds: battle.challengedDiamonds + Number(diamonds) }).where(eq(agencyBattlesTable.id, battleId));
  }

  res.json({ success: true });
});

// Finalize battle (call when timer expires)
router.post("/battles/:battleId/finalize", async (req, res) => {
  const battleId = parseInt(req.params.battleId);
  const [battle] = await db.select().from(agencyBattlesTable).where(eq(agencyBattlesTable.id, battleId)).limit(1);
  if (!battle || battle.status !== "active") { res.status(400).json({ error: "Battle not available to finalize" }); return; }

  const winnerId = battle.challengerDiamonds >= battle.challengedDiamonds
    ? battle.challengerAgencyId
    : battle.challengedAgencyId;

  await db.update(agencyBattlesTable).set({ status: "completed", winnerAgencyId: winnerId }).where(eq(agencyBattlesTable.id, battleId));
  await db.update(agenciesTable).set({ totalDiamonds: sql`total_diamonds + ${battle.prizeDiamonds}` }).where(eq(agenciesTable.id, winnerId));

  res.json({ success: true, winnerAgencyId: winnerId });
});

export default router;
