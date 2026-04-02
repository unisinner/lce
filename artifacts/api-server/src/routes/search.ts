import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { ilike, or } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (req, res) => {
  const q = (req.query.q as string || "").trim();
  if (!q || q.length < 2) { res.json([]); return; }

  const results = await db.select({
    id: usersTable.id,
    username: usersTable.username,
    avatarUrl: (usersTable as any).avatarUrl,
    bio: (usersTable as any).bio,
    role: usersTable.role,
    diamonds: usersTable.diamonds,
  }).from(usersTable)
    .where(ilike(usersTable.username, `%${q}%`))
    .limit(20);

  res.json(results);
});

export default router;
