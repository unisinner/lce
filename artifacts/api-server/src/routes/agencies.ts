import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable, agenciesTable, agencyMembersTable, agencyBattlesTable,
  transactionsTable, contractsTable, agencyJoinRequestsTable
} from "@workspace/db/schema";
import { eq, sql, and } from "drizzle-orm";

const AGENCY_INCENTIVE_DIAMONDS = 100000;
const DIAMOND_RATE = 0.005;
const PLATFORM_FEE_PCT = 0.20;
const AGENCY_FEE_PCT = 0.10;
const NET_PCT = 1 - PLATFORM_FEE_PCT - AGENCY_FEE_PCT;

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
   Diamonds convert at $${DIAMOND_RATE.toFixed(3)} per diamond.

   Gross   = Monthly Diamonds × $${DIAMOND_RATE.toFixed(3)}
   Platform Fee (${(PLATFORM_FEE_PCT * 100).toFixed(0)}%): deducted from gross
   Agency Fee   (${(AGENCY_FEE_PCT * 100).toFixed(0)}%): deducted from gross
   Net Payout   = Gross × ${(NET_PCT * 100).toFixed(0)}%

   Example: 10,000 monthly diamonds
     Gross:        $50.00
     Platform fee: −$10.00
     Agency fee:   −$5.00
     Net payout:    $35.00

4. AGENCY MEMBERSHIP OBLIGATIONS
   - Stream actively at least once per week during the contract term
   - Represent ${agency.name} professionally during all live sessions
   - Adhere to all LiveCashEmpire Community Guidelines and Terms of Service
   - Promote the agency during live broadcasts when appropriate

5. CASHOUT ELIGIBILITY
   Minimum 5,000 monthly diamonds required to request a cashout.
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

  await db.update(agenciesTable).set({ status: "approved", approvedAt: new Date() }).where(eq(agenciesTable.id, id));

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

  const members = await db.select().from(agencyMembersTable).where(eq(agencyMembersTable.agencyId, id));
  const contractEnd = new Date(new Date().setFullYear(new Date().getFullYear() + 1));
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
  const { adminUserId } = req.body;
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, id)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  await db.update(agenciesTable).set({ status: "rejected" }).where(eq(agenciesTable.id, id));
  res.json({ success: true });
});

// Admin edit agency profile
router.post("/:id/admin-edit", async (req, res) => {
  const id = parseInt(req.params.id);
  const { adminUserId, name, description } = req.body;
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, Number(adminUserId))).limit(1);
  if (!admin || admin.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return; }

  await db.update(agenciesTable).set({
    ...(name ? { name } : {}),
    ...(description !== undefined ? { description } : {}),
  }).where(eq(agenciesTable.id, id));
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

// ── JOIN REQUEST FLOW ──────────────────────────────────────────────────────────

// Submit join request
router.post("/:id/join-request", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const { userId, message = "" } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  if (user.agencyId) { res.status(400).json({ error: "You are already in an agency" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }
  if (agency.status !== "approved") { res.status(400).json({ error: "This agency is pending approval" }); return; }

  // Check for duplicate pending request
  const existing = await db.select().from(agencyJoinRequestsTable)
    .where(and(
      eq(agencyJoinRequestsTable.agencyId, agencyId),
      eq(agencyJoinRequestsTable.userId, Number(userId)),
      eq(agencyJoinRequestsTable.status, "pending")
    )).limit(1);
  if (existing.length > 0) { res.status(400).json({ error: "You already have a pending join request for this agency" }); return; }

  const [request] = await db.insert(agencyJoinRequestsTable).values({
    agencyId,
    userId: Number(userId),
    message: message || "",
    status: "pending",
  }).returning();

  res.status(201).json({ success: true, request });
});

// Get pending join requests for an agency (owner only)
router.get("/:id/join-requests", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const { userId } = req.query;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const [requester] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!requester) { res.status(404).json({ error: "User not found" }); return; }
  if (agency.ownerId !== requester.id && requester.role !== "admin") {
    res.status(403).json({ error: "Only the agency owner can view join requests" }); return;
  }

  const requests = await db
    .select({
      id: agencyJoinRequestsTable.id,
      userId: agencyJoinRequestsTable.userId,
      message: agencyJoinRequestsTable.message,
      status: agencyJoinRequestsTable.status,
      createdAt: agencyJoinRequestsTable.createdAt,
      username: usersTable.username,
      diamonds: usersTable.diamonds,
    })
    .from(agencyJoinRequestsTable)
    .innerJoin(usersTable, eq(agencyJoinRequestsTable.userId, usersTable.id))
    .where(and(
      eq(agencyJoinRequestsTable.agencyId, agencyId),
      eq(agencyJoinRequestsTable.status, "pending")
    ));

  res.json(requests);
});

// Check user's own request status for an agency
router.get("/:id/my-request", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const { userId } = req.query;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [request] = await db.select().from(agencyJoinRequestsTable)
    .where(and(
      eq(agencyJoinRequestsTable.agencyId, agencyId),
      eq(agencyJoinRequestsTable.userId, Number(userId))
    ))
    .orderBy(sql`created_at desc`)
    .limit(1);

  res.json(request || null);
});

// Approve join request (owner only)
router.post("/:id/join-requests/:requestId/approve", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const requestId = parseInt(req.params.requestId);
  const { userId: ownerId } = req.body;
  if (!ownerId) { res.status(400).json({ error: "userId required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const [requester] = await db.select().from(usersTable).where(eq(usersTable.id, Number(ownerId))).limit(1);
  if (!requester || (agency.ownerId !== requester.id && requester.role !== "admin")) {
    res.status(403).json({ error: "Only the agency owner can approve requests" }); return;
  }

  const [joinReq] = await db.select().from(agencyJoinRequestsTable)
    .where(and(eq(agencyJoinRequestsTable.id, requestId), eq(agencyJoinRequestsTable.agencyId, agencyId)))
    .limit(1);
  if (!joinReq) { res.status(404).json({ error: "Request not found" }); return; }
  if (joinReq.status !== "pending") { res.status(400).json({ error: "Request is no longer pending" }); return; }

  const [applicant] = await db.select().from(usersTable).where(eq(usersTable.id, joinReq.userId)).limit(1);
  if (!applicant) { res.status(404).json({ error: "Applicant user not found" }); return; }
  if (applicant.agencyId) { res.status(400).json({ error: "User is already in an agency" }); return; }

  // Add to agency
  await db.insert(agencyMembersTable).values({ agencyId, userId: joinReq.userId });
  await db.update(usersTable).set({ agencyId }).where(eq(usersTable.id, joinReq.userId));
  await db.update(agenciesTable).set({
    memberCount: agency.memberCount + 1,
    totalDiamonds: agency.totalDiamonds + applicant.diamonds,
  }).where(eq(agenciesTable.id, agencyId));

  // Mark request approved
  await db.update(agencyJoinRequestsTable)
    .set({ status: "approved", updatedAt: new Date() })
    .where(eq(agencyJoinRequestsTable.id, requestId));

  // Decline all other pending requests from this user
  await db.update(agencyJoinRequestsTable)
    .set({ status: "denied", updatedAt: new Date() })
    .where(and(
      eq(agencyJoinRequestsTable.userId, joinReq.userId),
      eq(agencyJoinRequestsTable.status, "pending")
    ));

  // Auto-create membership contract
  const contractEnd = new Date(new Date().setFullYear(new Date().getFullYear() + 1));
  const terms = buildAgencyContractTerms(agency, applicant.username);
  await db.insert(contractsTable).values({
    userId: joinReq.userId,
    agencyId,
    contractType: "agency_membership",
    terms,
    endDate: contractEnd,
    signed: false,
  });

  res.json({ success: true, contractCreated: true });
});

// Deny join request (owner only)
router.post("/:id/join-requests/:requestId/deny", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const requestId = parseInt(req.params.requestId);
  const { userId: ownerId } = req.body;
  if (!ownerId) { res.status(400).json({ error: "userId required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const [requester] = await db.select().from(usersTable).where(eq(usersTable.id, Number(ownerId))).limit(1);
  if (!requester || (agency.ownerId !== requester.id && requester.role !== "admin")) {
    res.status(403).json({ error: "Only the agency owner can deny requests" }); return;
  }

  await db.update(agencyJoinRequestsTable)
    .set({ status: "denied", updatedAt: new Date() })
    .where(and(eq(agencyJoinRequestsTable.id, requestId), eq(agencyJoinRequestsTable.agencyId, agencyId)));

  res.json({ success: true });
});

// Kick member (owner or admin only)
router.post("/:id/kick/:memberId", async (req, res) => {
  const agencyId = parseInt(req.params.id);
  const memberId = parseInt(req.params.memberId);
  const { userId: requesterId } = req.body;
  if (!requesterId) { res.status(400).json({ error: "userId required" }); return; }

  const [agency] = await db.select().from(agenciesTable).where(eq(agenciesTable.id, agencyId)).limit(1);
  if (!agency) { res.status(404).json({ error: "Agency not found" }); return; }

  const [requester] = await db.select().from(usersTable).where(eq(usersTable.id, Number(requesterId))).limit(1);
  if (!requester || (agency.ownerId !== requester.id && requester.role !== "admin")) {
    res.status(403).json({ error: "Only the agency owner can kick members" }); return;
  }

  if (memberId === agency.ownerId) { res.status(400).json({ error: "Cannot kick the agency owner" }); return; }

  const [member] = await db.select().from(usersTable).where(eq(usersTable.id, memberId)).limit(1);
  if (!member || member.agencyId !== agencyId) { res.status(404).json({ error: "Member not found in this agency" }); return; }

  await db.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, memberId));
  await db.delete(agencyMembersTable).where(
    and(eq(agencyMembersTable.agencyId, agencyId), eq(agencyMembersTable.userId, memberId))
  );
  await db.update(agenciesTable).set({
    memberCount: Math.max(0, agency.memberCount - 1),
    totalDiamonds: Math.max(0, agency.totalDiamonds - (member.diamonds || 0)),
  }).where(eq(agenciesTable.id, agencyId));

  res.json({ success: true });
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
  await db.delete(agencyMembersTable).where(
    and(eq(agencyMembersTable.agencyId, agencyId), eq(agencyMembersTable.userId, Number(userId)))
  );
  await db.update(agenciesTable).set({
    memberCount: Math.max(0, agency.memberCount - 1),
    totalDiamonds: Math.max(0, agency.totalDiamonds - (user?.diamonds || 0)),
  }).where(eq(agenciesTable.id, agencyId));

  res.json({ success: true });
});

// ── BATTLES ────────────────────────────────────────────────────────────────────

router.get("/battles/all", async (_req, res) => {
  const battles = await db.select().from(agencyBattlesTable).orderBy(sql`created_at desc`).limit(20);
  res.json(battles);
});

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
