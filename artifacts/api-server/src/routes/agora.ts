import { Router, type IRouter } from "express";
import { RtcTokenBuilder, RtcRole } from "agora-token";

const router: IRouter = Router();

const APP_ID = process.env.AGORA_APP_ID!;
const RAW_CERT = process.env.AGORA_APP_CERTIFICATE ?? "";

// Agora App Certificate must be exactly 32 lowercase-hex characters.
// Extract the first valid 32-char hex run in case the stored secret has
// extra text (spaces, "Active", button labels, etc.) accidentally pasted.
function extractCert(raw: string): string {
  const match = raw.match(/[0-9a-fA-F]{32}/);
  return match ? match[0] : raw.trim();
}

const APP_CERTIFICATE = extractCert(RAW_CERT);

router.post("/token", (req, res) => {
  const { channelName, uid } = req.body;

  if (!channelName || uid === undefined) {
    res.status(400).json({ error: "channelName and uid are required" });
    return;
  }

  if (!APP_ID || !APP_CERTIFICATE) {
    res.status(500).json({ error: "Agora credentials not configured" });
    return;
  }

  const privilegeExpiredTs = Math.floor(Date.now() / 1000) + 3600;

  const token = RtcTokenBuilder.buildTokenWithUid(
    APP_ID,
    APP_CERTIFICATE,
    channelName,
    Number(uid),
    RtcRole.PUBLISHER,
    privilegeExpiredTs
  );

  if (!token) {
    res.status(500).json({ error: "Token generation failed — check AGORA_APP_CERTIFICATE format (must be 32 hex chars)" });
    return;
  }

  res.json({ token, appId: APP_ID, channelName, uid });
});

export default router;
