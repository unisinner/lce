import { Router, type IRouter } from "express";
import { RtcTokenBuilder, RtcRole } from "agora-access-token";

const router: IRouter = Router();

const APP_ID = process.env.AGORA_APP_ID!;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE!;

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

  const expirationTimeInSeconds = 3600;
  const currentTimestamp = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

  const token = RtcTokenBuilder.buildTokenWithUid(
    APP_ID,
    APP_CERTIFICATE,
    channelName,
    uid,
    RtcRole.PUBLISHER,
    privilegeExpiredTs
  );

  res.json({ token, appId: APP_ID, channelName, uid });
});

export default router;
