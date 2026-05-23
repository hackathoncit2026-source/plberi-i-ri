import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { SetActiveProviderBody } from "@workspace/api-zod";
import { DEMO_USER_ID } from "../lib/demo-user";
import { PROVIDERS } from "../lib/llm";

const router: IRouter = Router();

router.get("/providers", async (_req, res): Promise<void> => {
  const [user] = await db.select()
    .from(usersTable)
    .where(eq(usersTable.id, DEMO_USER_ID))
    .limit(1);

  res.json(PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    available: p.available,
    models: p.models,
    visionModels: p.visionModels,
    activeModel: user?.activeProvider === p.id ? (user.activeModel ?? p.defaultModel) : p.defaultModel,
    isActive: user?.activeProvider === p.id,
  })));
});

router.get("/providers/active", async (_req, res): Promise<void> => {
  const [user] = await db.select()
    .from(usersTable)
    .where(eq(usersTable.id, DEMO_USER_ID))
    .limit(1);

  const activeId = user?.activeProvider ?? "openrouter";
  const provider = PROVIDERS.find((p) => p.id === activeId) ?? PROVIDERS[0];

  res.json({
    id: provider.id,
    name: provider.name,
    available: provider.available,
    models: provider.models,
    activeModel: user?.activeModel ?? provider.defaultModel,
    isActive: true,
  });
});

router.put("/providers/active", async (req, res): Promise<void> => {
  const parsed = SetActiveProviderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { providerId, model } = parsed.data;
  const provider = PROVIDERS.find((p) => p.id === providerId);

  if (!provider) {
    res.status(400).json({ error: `Unknown provider: ${providerId}` });
    return;
  }

  const activeModel = model ?? provider.defaultModel;

  await db.update(usersTable)
    .set({ activeProvider: providerId, activeModel })
    .where(eq(usersTable.id, DEMO_USER_ID));

  res.json({
    id: provider.id,
    name: provider.name,
    available: provider.available,
    models: provider.models,
    activeModel,
    isActive: true,
  });
});

export default router;
