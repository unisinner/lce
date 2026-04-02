import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, leaderboardTable, jackpotsTable, jackpotEntriesTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { sendJackpotWinSms } from "../services/twilio";
import {
  SpinWheelBody,
  AnswerTriviaBody,
  EnterJackpotBody,
  DrawJackpotBody,
  RollDiceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const TRIVIA_QUESTIONS = [
  { id: 1, question: "What is the capital of France?", options: ["London", "Paris", "Berlin", "Madrid"], answer: "Paris", timeLimit: 30 },
  { id: 2, question: "How many sides does a hexagon have?", options: ["5", "6", "7", "8"], answer: "6", timeLimit: 30 },
  { id: 3, question: "What planet is closest to the Sun?", options: ["Venus", "Earth", "Mercury", "Mars"], answer: "Mercury", timeLimit: 30 },
  { id: 4, question: "What is 12 x 12?", options: ["132", "144", "124", "148"], answer: "144", timeLimit: 30 },
  { id: 5, question: "Who painted the Mona Lisa?", options: ["Picasso", "Van Gogh", "Da Vinci", "Rembrandt"], answer: "Da Vinci", timeLimit: 30 },
  { id: 6, question: "What is the largest ocean?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], answer: "Pacific", timeLimit: 30 },
  { id: 7, question: "How many bones are in the human body?", options: ["196", "206", "216", "226"], answer: "206", timeLimit: 30 },
  { id: 8, question: "What is the chemical symbol for gold?", options: ["Go", "Gd", "Au", "Ag"], answer: "Au", timeLimit: 30 },
];

async function addDiamonds(userId: number, amount: number, description: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) return null;

  const newDiamonds = user.diamonds + amount;
  const [updated] = await db.update(usersTable)
    .set({ diamonds: newDiamonds })
    .where(eq(usersTable.id, userId))
    .returning();

  await db.insert(transactionsTable).values({ userId, diamondsChange: amount, description });

  if (amount > 0) {
    await db.update(leaderboardTable)
      .set({ score: sql`score + ${amount}` })
      .where(eq(leaderboardTable.userId, userId));
  }

  return updated;
}

router.post("/spin", async (req, res) => {
  const parsed = SpinWheelBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId, cost } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.diamonds < cost) {
    res.status(400).json({ error: "Not enough diamonds" });
    return;
  }

  const prizes = [5, 10, 15, 20, 25, 50, 0, 0];
  const prize = prizes[Math.floor(Math.random() * prizes.length)];
  const net = prize - cost;

  const updated = await addDiamonds(userId, net, `Spin the Wheel: won ${prize} diamonds`);
  res.json({ success: true, prize, newBalance: updated?.diamonds ?? user.diamonds + net });
});

router.get("/trivia/question", (_req, res) => {
  const q = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)];
  res.json({ id: q.id, question: q.question, options: q.options, timeLimit: q.timeLimit });
});

router.post("/trivia/answer", async (req, res) => {
  const parsed = AnswerTriviaBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId, questionId, answer } = parsed.data;
  const question = TRIVIA_QUESTIONS.find(q => q.id === questionId);
  if (!question) {
    res.status(400).json({ error: "Question not found" });
    return;
  }

  const correct = answer === question.answer;
  const reward = correct ? 30 : 0;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  let newBalance = user.diamonds;
  if (correct) {
    const updated = await addDiamonds(userId, reward, `Trivia correct answer: won ${reward} diamonds`);
    newBalance = updated?.diamonds ?? user.diamonds + reward;
  }

  res.json({ correct, reward, newBalance });
});

router.get("/jackpot/current", async (_req, res) => {
  const [jackpot] = await db.select().from(jackpotsTable)
    .where(eq(jackpotsTable.winnerId, null as unknown as number))
    .limit(1);

  if (!jackpot) {
    const [created] = await db.insert(jackpotsTable).values({
      entryDiamonds: 50,
      totalPool: 0,
      entrantCount: 0,
    }).returning();
    res.json({ id: created.id, totalPool: created.totalPool, entrantCount: created.entrantCount, entryDiamonds: created.entryDiamonds });
    return;
  }

  res.json({ id: jackpot.id, totalPool: jackpot.totalPool, entrantCount: jackpot.entrantCount, entryDiamonds: jackpot.entryDiamonds });
});

router.post("/jackpot/enter", async (req, res) => {
  const parsed = EnterJackpotBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId, entryDiamonds } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.diamonds < entryDiamonds) {
    res.status(400).json({ error: "Not enough diamonds" });
    return;
  }

  let [jackpot] = await db.select().from(jackpotsTable)
    .where(eq(jackpotsTable.winnerId, null as unknown as number))
    .limit(1);

  if (!jackpot) {
    [jackpot] = await db.insert(jackpotsTable).values({ entryDiamonds: 50, totalPool: 0, entrantCount: 0 }).returning();
  }

  await db.update(usersTable).set({ diamonds: user.diamonds - entryDiamonds }).where(eq(usersTable.id, userId));
  await db.insert(transactionsTable).values({ userId, diamondsChange: -entryDiamonds, description: "Jackpot entry" });
  await db.insert(jackpotEntriesTable).values({ jackpotId: jackpot.id, userId });
  await db.update(jackpotsTable).set({
    totalPool: jackpot.totalPool + entryDiamonds,
    entrantCount: jackpot.entrantCount + 1,
  }).where(eq(jackpotsTable.id, jackpot.id));

  res.json({ message: "Entered jackpot successfully" });
});

router.post("/jackpot/draw", async (req, res) => {
  const parsed = DrawJackpotBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { jackpotId } = parsed.data;

  const [jackpot] = await db.select().from(jackpotsTable).where(eq(jackpotsTable.id, jackpotId)).limit(1);
  if (!jackpot) {
    res.status(404).json({ error: "Jackpot not found" });
    return;
  }

  const entries = await db.select().from(jackpotEntriesTable).where(eq(jackpotEntriesTable.jackpotId, jackpotId));
  if (entries.length === 0) {
    res.status(400).json({ error: "No entries yet" });
    return;
  }

  const winner = entries[Math.floor(Math.random() * entries.length)];
  const [winnerUser] = await db.select().from(usersTable).where(eq(usersTable.id, winner.userId)).limit(1);

  const prize = jackpot.totalPool;
  await db.update(jackpotsTable).set({ winnerId: winner.userId }).where(eq(jackpotsTable.id, jackpotId));
  await addDiamonds(winner.userId, prize, `Jackpot winner! Won ${prize} diamonds`);

  if (winnerUser?.phone) {
    sendJackpotWinSms(winnerUser.phone, winnerUser.username, prize).catch(() => {});
  }

  res.json({
    winnerId: winner.userId,
    winnerUsername: winnerUser?.username ?? "Unknown",
    prize,
  });
});

router.post("/dice", async (req, res) => {
  const parsed = RollDiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { userId, bet, guess } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || user.diamonds < bet) {
    res.status(400).json({ error: "Not enough diamonds" });
    return;
  }

  const rolled = Math.floor(Math.random() * 6) + 1;
  const won = rolled === guess;
  const reward = won ? bet * 5 : -bet;

  const updated = await addDiamonds(userId, reward, won ? `Dice: rolled ${rolled}, won ${bet * 5} diamonds` : `Dice: rolled ${rolled}, lost ${bet} diamonds`);

  res.json({ rolled, won, reward: won ? bet * 5 : 0, newBalance: updated?.diamonds ?? user.diamonds + reward });
});

export default router;
