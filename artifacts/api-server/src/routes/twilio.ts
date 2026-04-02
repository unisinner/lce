import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { sendSms } from "../services/twilio";

const router: IRouter = Router();

const otpStore = new Map<number, { code: string; expires: number }>();

router.post("/save-phone", async (req, res) => {
  const { userId, phone } = req.body;
  if (!userId || !phone) {
    res.status(400).json({ error: "userId and phone required" });
    return;
  }

  const cleaned = phone.trim();
  if (!cleaned.startsWith("+") || cleaned.length < 10) {
    res.status(400).json({ error: "Phone must be in E.164 format, e.g. +15551234567" });
    return;
  }

  await db.update(usersTable).set({ phone: cleaned }).where(eq(usersTable.id, userId));

  const code = String(Math.floor(100000 + Math.random() * 900000));
  otpStore.set(userId, { code, expires: Date.now() + 10 * 60 * 1000 });

  await sendSms(cleaned, `Your LiveCashEmpire verification code is: ${code}. It expires in 10 minutes.`);

  res.json({ success: true, message: "Verification code sent." });
});

router.post("/verify-phone", async (req, res) => {
  const { userId, code } = req.body;
  if (!userId || !code) {
    res.status(400).json({ error: "userId and code required" });
    return;
  }

  const entry = otpStore.get(Number(userId));
  if (!entry || Date.now() > entry.expires) {
    res.status(400).json({ error: "Code expired or not found. Request a new one." });
    return;
  }

  if (entry.code !== String(code)) {
    res.status(400).json({ error: "Invalid verification code." });
    return;
  }

  otpStore.delete(Number(userId));
  res.json({ success: true, message: "Phone verified successfully." });
});

router.post("/test-sms", async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user || !user.phone) {
    res.status(400).json({ error: "No phone number on file. Save your phone first." });
    return;
  }

  await sendSms(user.phone, `👋 LiveCashEmpire: SMS notifications are ON for ${user.username}! You'll receive jackpot and payout alerts here. 💎`);

  res.json({ success: true, message: "Test SMS sent to " + user.phone });
});

export default router;
