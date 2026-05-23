import { Router, type IRouter } from "express";
import { db, conversationsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { CreateConversationBody } from "@workspace/api-zod";
import { DEMO_USER_ID } from "../lib/demo-user";

const router: IRouter = Router();

router.get("/conversations", async (_req, res): Promise<void> => {
  const rows = await db.select()
    .from(conversationsTable)
    .where(eq(conversationsTable.userId, DEMO_USER_ID))
    .orderBy(desc(conversationsTable.updatedAt));

  res.json(rows.map((c) => ({
    id: c.id,
    title: c.title,
    provider: c.provider,
    model: c.model,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    messageCount: c.messageCount,
    lastMessage: c.lastMessage ?? null,
  })));
});

router.post("/conversations", async (req, res): Promise<void> => {
  const parsed = CreateConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { title, provider = "openrouter", model = "meta-llama/llama-3.3-70b-instruct" } = parsed.data;

  const [conv] = await db.insert(conversationsTable).values({
    userId: DEMO_USER_ID,
    title,
    provider,
    model,
  }).returning();

  res.status(201).json({
    id: conv.id,
    title: conv.title,
    provider: conv.provider,
    model: conv.model,
    createdAt: conv.createdAt.toISOString(),
    updatedAt: conv.updatedAt.toISOString(),
    messageCount: conv.messageCount,
    lastMessage: conv.lastMessage ?? null,
  });
});

router.get("/conversations/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const [conv] = await db.select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, DEMO_USER_ID)))
    .limit(1);

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  res.json({
    id: conv.id,
    title: conv.title,
    provider: conv.provider,
    model: conv.model,
    createdAt: conv.createdAt.toISOString(),
    updatedAt: conv.updatedAt.toISOString(),
    messageCount: conv.messageCount,
    lastMessage: conv.lastMessage ?? null,
  });
});

router.delete("/conversations/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  await db.delete(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, DEMO_USER_ID)));

  res.status(204).send();
});

export default router;
