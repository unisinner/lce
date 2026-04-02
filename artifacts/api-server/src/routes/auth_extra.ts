import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq, or } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "lce_salt").digest("hex");
}

function genResetToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

// Forgot password — generate reset token, send via SMS if phone on file
router.post("/forgot-password", async (req, res) => {
  const { username } = req.body;
  if (!username) { res.status(400).json({ error: "Username required" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (!user) {
    // Don't reveal whether user exists — just return a generic message
    res.json({ success: true, message: "If that username exists, a reset code has been generated." });
    return;
  }

  const token = genResetToken();
  const expiry = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

  await db.update(usersTable)
    .set({ resetToken: token, resetTokenExpiry: expiry } as any)
    .where(eq(usersTable.id, user.id));

  // Send SMS if phone on file
  let smsSent = false;
  if ((user as any).phone) {
    try {
      const twilio = (await import("twilio")).default;
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      const resetUrl = `${process.env.FRONTEND_URL || ""}/reset-password?token=${token}`;
      await client.messages.create({
        body: `LiveCashEmpire password reset:\n${resetUrl}\nExpires in 1 hour.`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: (user as any).phone,
      });
      smsSent = true;
    } catch {}
  }

  res.json({
    success: true,
    token: smsSent ? undefined : token, // show token in response if no SMS
    smsSent,
    message: smsSent
      ? "Reset link sent via SMS."
      : "Reset token generated. Use it at /reset-password.",
  });
});

// Validate reset token
router.get("/reset-token/:token", async (req, res) => {
  const { token } = req.params;
  const [user] = await db.select().from(usersTable)
    .where(eq(usersTable.resetToken as any, token)).limit(1);
  if (!user || !(user as any).resetToken || (user as any).resetToken !== token) {
    res.status(400).json({ error: "Invalid or expired token" }); return;
  }
  const expiry = new Date((user as any).resetTokenExpiry || 0);
  if (expiry < new Date()) {
    res.status(400).json({ error: "Token expired" }); return;
  }
  res.json({ valid: true, username: user.username });
});

// Reset password with token
router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password || password.length < 6) {
    res.status(400).json({ error: "Token and password (min 6 chars) required" }); return;
  }

  const [user] = await db.select().from(usersTable)
    .where(eq(usersTable.resetToken as any, token)).limit(1);
  if (!user || (user as any).resetToken !== token) {
    res.status(400).json({ error: "Invalid token" }); return;
  }
  const expiry = new Date((user as any).resetTokenExpiry || 0);
  if (expiry < new Date()) {
    res.status(400).json({ error: "Token expired" }); return;
  }

  await db.update(usersTable)
    .set({ passwordHash: hashPassword(password), resetToken: "", resetTokenExpiry: "" } as any)
    .where(eq(usersTable.id, user.id));

  res.json({ success: true });
});

// Change password (authenticated)
router.post("/change-password", async (req, res) => {
  const userId = parseInt(req.headers["x-user-id"] as string || "0");
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: "Current password and new password (min 6 chars) required" }); return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.passwordHash !== hashPassword(currentPassword)) {
    res.status(401).json({ error: "Current password is incorrect" }); return;
  }

  await db.update(usersTable).set({ passwordHash: hashPassword(newPassword) }).where(eq(usersTable.id, userId));
  res.json({ success: true });
});

// Update account settings (email, phone, bio)
router.patch("/settings/:userId", async (req, res) => {
  const userId = parseInt(req.params.userId);
  const { email, phone, bio } = req.body;
  const updates: any = {};
  if (email !== undefined) updates.email = email;
  if (phone !== undefined) updates.phone = phone;
  if (bio !== undefined) updates.bio = bio;
  await db.update(usersTable).set(updates).where(eq(usersTable.id, userId));
  res.json({ success: true });
});

export default router;
