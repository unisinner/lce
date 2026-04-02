import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, leaderboardTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { z } from "zod";

const RegisterBody = z.object({
  username: z.string().min(3).max(20),
  password: z.string().min(6),
  email: z.string().email().optional().or(z.literal("")),
  dateOfBirth: z.string().optional(),
});

const LoginBody = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

function getAge(dob: string): number {
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return -1;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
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
    res.status(400).json({ error: "Invalid input: " + parsed.error.errors.map(e => e.message).join(", ") });
    return;
  }
  const { username, password, email, dateOfBirth } = parsed.data;

  // Age check
  if (dateOfBirth) {
    const age = getAge(dateOfBirth);
    if (age < 18) {
      res.status(400).json({ error: "You must be 18 or older to register." });
      return;
    }
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "Username already taken" });
    return;
  }

  const passwordHash = hashPassword(password);
  const [user] = await db.insert(usersTable).values({
    username,
    passwordHash,
    email: email || "",
    dateOfBirth: dateOfBirth || "",
    diamonds: 500,
    balance: 0,
    stripeAccountId: "",
  } as any).returning();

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
      role: (user as any).role || "user",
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
    res.status(401).json({ error: "Invalid username or password" });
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
      role: (user as any).role || "user",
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
    role: (user as any).role || "user",
    phone: (user as any).phone || "",
    email: user.email || "",
    avatarUrl: (user as any).avatarUrl || "",
    bio: (user as any).bio || "",
    monthlyDiamonds: (user as any).monthlyDiamonds || 0,
  });
});

export default router;
