import twilio from "twilio";

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

let client: twilio.Twilio | null = null;

function getClient() {
  if (!accountSid || !authToken) return null;
  if (!client) client = twilio(accountSid, authToken);
  return client;
}

export async function sendSms(to: string, body: string): Promise<boolean> {
  const c = getClient();
  if (!c || !fromNumber) {
    console.warn("[Twilio] SMS skipped — credentials not configured");
    return false;
  }
  if (!to || !to.startsWith("+")) {
    console.warn("[Twilio] SMS skipped — invalid phone number:", to);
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
    `🎰 LiveCashEmpire: Congrats ${username}! You just won the MEGA JACKPOT — ${prize.toLocaleString()} 💎 diamonds! Log in to cash out: livecashempire.app`
  );
}

export async function sendPayoutSms(phone: string, username: string, amountDollars: string, tier: string) {
  return sendSms(
    phone,
    `💸 LiveCashEmpire: Payout confirmed! ${username} (${tier} tier) — $${amountDollars} has been sent to your Stripe account. Keep grinding! 💎`
  );
}
