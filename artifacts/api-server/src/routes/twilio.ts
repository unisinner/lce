import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { sendVerificationCode, checkVerificationCode, sendSms } from "../services/twilio";

const router: IRouter = Router();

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

  await db.update(usersTable).set({ phone: cleaned }).where(eq(usersTable.id, Number(userId)));

  const result = await sendVerificationCode(cleaned);
  if (!result.success) {
    res.status(500).json({ error: result.error || "Failed to send verification code" });
    return;
  }

  res.json({ success: true, message: "Verification code sent via Twilio Verify." });
});

router.post("/verify-phone", async (req, res) => {
  const { userId, phone, code } = req.body;
  if (!userId || !code) {
    res.status(400).json({ error: "userId and code required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(userId))).limit(1);
  if (!user || !user.phone) {
    res.status(400).json({ error: "No phone number on file" });
    return;
  }

  const phoneToVerify = phone?.trim() || user.phone;
  const result = await checkVerificationCode(phoneToVerify, String(code));

  if (!result.valid) {
    res.status(400).json({ error: result.error || "Invalid or expired verification code" });
    return;
  }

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

  const sent = await sendSms(
    user.phone,
    `👋 LiveCashEmpire: SMS alerts are active for ${user.username}! You'll receive jackpot wins and payout confirmations here. 💎`
  );

  if (!sent) {
    res.status(500).json({ error: "Could not send SMS — check TWILIO_PHONE_NUMBER is configured" });
    return;
  }

  res.json({ success: true, message: `Test SMS sent to ${user.phone}` });
});

export default router;
