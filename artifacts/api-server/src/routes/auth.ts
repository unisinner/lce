import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, leaderboardTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

function getAge(dob: string): number {
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return -1;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

function safeUser(user: any) {
  return {
    id: user.id,
    username: user.username,
    email: user.email || "",
    diamonds: user.diamonds,
    balance: user.balance,
    agencyId: user.agencyId ?? null,
    stripeAccountId: user.stripeAccountId,
    role: user.role || "user",
    emailVerified: user.emailVerified || false,
    dateOfBirth: user.dateOfBirth || "",
    phone: user.phone || "",
  };
}

const router: IRouter = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "lce_salt").digest("hex");
}

function generateToken(userId: number): string {
  return crypto.createHash("sha256").update(`${userId}-${Date.now()}-lce`).digest("hex");
}

router.post("/register", async (req, res) => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { username, password } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "Username already taken" });
    return;
  }

  const passwordHash = hashPassword(password);
  const [user] = await db.insert(usersTable).values({
    username,
    passwordHash,
    diamonds: 500,
    balance: 0,
    stripeAccountId: "",
  }).returning();

  await db.insert(leaderboardTable).values({ userId: user.id, score: 0 });

  const token = generateToken(user.id);
  res.status(201).json({
    user: {
      id: user.id,
      username: user.username,
      diamonds: user.diamonds,
      balance: user.balance,
      agencyId: user.agencyId ?? null,
      stripeAccountId: user.stripeAccountId,
    },
    token,
  });
});

router.post("/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { username, password } = parsed.data;
  const passwordHash = hashPassword(password);

  const [user] = await db.select().from(usersTable)
    .where(eq(usersTable.username, username)).limit(1);

  if (!user || user.passwordHash !== passwordHash) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = generateToken(user.id);
  res.json({
    user: {
      id: user.id,
      username: user.username,
      diamonds: user.diamonds,
      balance: user.balance,
      agencyId: user.agencyId ?? null,
      stripeAccountId: user.stripeAccountId,
    },
    token,
  });
});

router.post("/logout", (_req, res) => {
  res.json({ message: "Logged out successfully" });
});

router.get("/me", async (req, res) => {
  const userId = parseInt(req.headers["x-user-id"] as string || "0");
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  res.json({
    id: user.id,
    username: user.username,
    diamonds: user.diamonds,
    balance: user.balance,
    agencyId: user.agencyId ?? null,
    stripeAccountId: user.stripeAccountId,
  });
});

export default router;
