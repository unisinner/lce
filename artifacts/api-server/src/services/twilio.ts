import twilio from "twilio";

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

let client: twilio.Twilio | null = null;

function getClient(): twilio.Twilio | null {
  if (!accountSid || !authToken) {
    console.warn("[Twilio] Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN");
    return null;
  }
  if (!client) client = twilio(accountSid, authToken);
  return client;
}

export async function sendVerificationCode(phone: string): Promise<{ success: boolean; error?: string }> {
  const c = getClient();
  if (!c) return { success: false, error: "Twilio not configured" };
  if (!verifyServiceSid) return { success: false, error: "TWILIO_VERIFY_SERVICE_SID not set" };

  try {
    await c.verify.v2.services(verifyServiceSid).verifications.create({
      to: phone,
      channel: "sms",
    });
    return { success: true };
  } catch (err: any) {
    console.error("[Twilio Verify] Send failed:", err?.message);
    return { success: false, error: err?.message || "Failed to send code" };
  }
}

export async function checkVerificationCode(phone: string, code: string): Promise<{ valid: boolean; error?: string }> {
  const c = getClient();
  if (!c) return { valid: false, error: "Twilio not configured" };
  if (!verifyServiceSid) return { valid: false, error: "TWILIO_VERIFY_SERVICE_SID not set" };

  try {
    const check = await c.verify.v2.services(verifyServiceSid).verificationChecks.create({
      to: phone,
      code,
    });
    return { valid: check.status === "approved" };
  } catch (err: any) {
    console.error("[Twilio Verify] Check failed:", err?.message);
    return { valid: false, error: err?.message || "Invalid code" };
  }
}

export async function sendSms(to: string, body: string): Promise<boolean> {
  const c = getClient();
  if (!c || !fromNumber) {
    console.warn("[Twilio] SMS skipped — TWILIO_PHONE_NUMBER not configured");
    return false;
  }
  if (!to || !to.startsWith("+")) {
    console.warn("[Twilio] SMS skipped — invalid phone:", to);
    return false;
  }
  try {
    await c.messages.create({ from: fromNumber, to, body });
    console.info(`[Twilio] SMS sent to ${to}`);
    return true;
  } catch (err: any) {
    console.error("[Twilio] SMS failed:", err?.message);
    return false;
  }
}

export async function sendJackpotWinSms(phone: string, username: string, prize: number) {
  return sendSms(
    phone,
    `🎰 LiveCashEmpire: Congrats ${username}! You won the MEGA JACKPOT — ${prize.toLocaleString()} 💎 diamonds! Log in to cash out now.`
  );
}

export async function sendPayoutSms(phone: string, username: string, amountDollars: string, tier: string) {
  return sendSms(
    phone,
    `💸 LiveCashEmpire: Payout confirmed! ${username} (${tier} tier) — $${amountDollars} sent to your Stripe account. Keep grinding! 💎`
  );
}
