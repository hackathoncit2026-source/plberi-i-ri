import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { DEMO_USER_ID } from "../lib/demo-user";

const router: IRouter = Router();

router.get("/settings", async (_req, res): Promise<void> => {
  const [user] = await db.select({
    publerApiKey: usersTable.publerApiKey,
    activeProvider: usersTable.activeProvider,
    activeModel: usersTable.activeModel,
  })
    .from(usersTable)
    .where(eq(usersTable.id, DEMO_USER_ID))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({
    publerApiKey: user.publerApiKey ? "***" + user.publerApiKey.slice(-4) : null,
    publerConnected: !!user.publerApiKey,
    activeProvider: user.activeProvider,
    activeModel: user.activeModel,
  });
});

router.put("/settings", async (req, res): Promise<void> => {
  const { publerApiKey, activeProvider, activeModel } = req.body as {
    publerApiKey?: string;
    activeProvider?: string;
    activeModel?: string;
  };

  const updates: Record<string, unknown> = {};
  if (publerApiKey !== undefined) updates.publerApiKey = publerApiKey || null;
  if (activeProvider !== undefined) updates.activeProvider = activeProvider;
  if (activeModel !== undefined) updates.activeModel = activeModel;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  await db.update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, DEMO_USER_ID));

  res.json({ ok: true });
});

router.delete("/settings/publer", async (_req, res): Promise<void> => {
  await db.update(usersTable)
    .set({ publerApiKey: null })
    .where(eq(usersTable.id, DEMO_USER_ID));
  res.json({ ok: true });
});

export default router;
