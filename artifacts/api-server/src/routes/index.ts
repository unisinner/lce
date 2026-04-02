import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import gamesRouter from "./games";
import leaderboardRouter from "./leaderboard";
import payoutRouter from "./payout";
import contractsRouter from "./contracts";
import transactionsRouter from "./transactions";
import dashboardRouter from "./dashboard";
import agoraRouter from "./agora";
import stripeRouter from "./stripe";
import twilioRouter from "./twilio";
import chatRouter from "./chat";
import agenciesRouter from "./agencies";
import liveSessionsRouter from "./live_sessions";
import diamondsRouter from "./diamonds";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/users", usersRouter);
router.use("/games", gamesRouter);
router.use("/leaderboard", leaderboardRouter);
router.use("/payout", payoutRouter);
router.use("/contracts", contractsRouter);
router.use("/transactions", transactionsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/agora", agoraRouter);
router.use("/stripe", stripeRouter);
router.use("/sms", twilioRouter);
router.use("/chat", chatRouter);
router.use("/agencies", agenciesRouter);
router.use("/live-sessions", liveSessionsRouter);
router.use("/diamonds", diamondsRouter);

export default router;
