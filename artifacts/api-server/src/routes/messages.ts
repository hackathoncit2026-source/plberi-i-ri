import { Router, type IRouter } from "express";
import { db, messagesTable, conversationsTable, usageStatsTable, usersTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { SendMessageBody, SendMessageParams } from "@workspace/api-zod";
import { DEMO_USER_ID } from "../lib/demo-user";
import { chat, modelSupportsVision, type LLMMessage } from "../lib/llm";

function buildSystemPrompt(): string {
  const now = new Date();
  const dateStr = now.toUTCString();
  return `You are Publer AI, an expert social media manager assistant with direct access to the user's Publer account.

Today is: ${dateStr}

## What you can do
- List workspaces and social accounts
- View scheduled, published, draft, and failed posts
- Schedule posts for a future date/time
- Publish posts immediately
- Check follower analytics and growth

## Tool usage rules (CRITICAL — follow exactly)
1. ALWAYS call the appropriate Publer tool before answering any question about data. Never make up data.
2. If you don't know the workspace_id, call publer_list_workspaces FIRST to get it.
3. If you don't know the account_id, call publer_list_accounts with the workspace_id SECOND.
4. When scheduling or publishing a post, the "provider" field MUST be the exact value from the account's "provider" field returned by publer_list_accounts (e.g. "facebook", "instagram", "twitter", "linkedin", "tiktok"). Never guess it — read it from the account object.
5. Only call each tool once per turn unless you need a different argument.
6. When scheduling a post: use ISO 8601 format for scheduled_at (e.g. "2026-05-25T14:00:00Z"). Always schedule at least 2 minutes in the future.
7. After scheduling or publishing, call publer_get_job_status with the returned job_id AND the correct workspace_id to confirm success.
8. If the user asks to post to a specific social network (e.g. "post on Instagram"), use publer_list_accounts to find an account whose provider is "instagram", then use that account's id and provider.

## Response style
- Be concise and direct. Confirm what you did with the actual job status.
- When listing data (posts, accounts, workspaces), use a clear structured format.
- If a tool returns an error, explain it clearly and suggest a fix.
- Never say you "can't access" Publer — you have live tool access.`;
}

interface StoredToolCall {
  id: string;
  name: string;
  arguments: string;
  result: string;
}

const router: IRouter = Router();

router.get("/conversations/:id/messages", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const params = SendMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conv] = await db.select({ id: conversationsTable.id })
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, raw), eq(conversationsTable.userId, DEMO_USER_ID)))
    .limit(1);

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const rows = await db.select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, raw))
    .orderBy(asc(messagesTable.createdAt));

  res.json(rows.map((m) => ({
    id: m.id,
    conversationId: m.conversationId,
    role: m.role,
    content: m.content,
    toolCalls: m.toolCalls,
    tokensUsed: m.tokensUsed,
    createdAt: m.createdAt.toISOString(),
  })));
});

router.post("/conversations/:id/messages", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const bodyParsed = SendMessageBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: bodyParsed.error.message });
    return;
  }

  const [conv] = await db.select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, raw), eq(conversationsTable.userId, DEMO_USER_ID)))
    .limit(1);

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const { content, provider: reqProvider, model: reqModel } = bodyParsed.data;
  let { imageBase64, imageMediaType } = bodyParsed.data;

  // Always prefer: request body → user's active provider in DB → conversation's stored provider
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, DEMO_USER_ID)).limit(1);
  const provider = reqProvider ?? user?.activeProvider ?? conv.provider;
  const model = reqModel ?? (user?.activeProvider === provider ? (user?.activeModel ?? conv.model) : conv.model);

  // Strip image if the model doesn't support vision to avoid a 404 from the provider
  if (imageBase64 && !modelSupportsVision(provider, model)) {
    imageBase64 = null;
    imageMediaType = null;
  }

  await db.insert(messagesTable).values({
    conversationId: raw,
    role: "user",
    content: imageBase64 ? `[image attached]\n${content}` : content,
  });

  const history = await db.select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, raw))
    .orderBy(asc(messagesTable.createdAt));

  // Reconstruct full LLM message history, expanding stored tool calls back into
  // assistant+tool message pairs so the model has full context on follow-up turns.
  const llmMessages: LLMMessage[] = [
    { role: "system", content: buildSystemPrompt() },
  ];

  for (const m of history) {
    const storedCalls = m.toolCalls as StoredToolCall[] | null;
    if (m.role === "assistant" && storedCalls && storedCalls.length > 0) {
      // Emit assistant message with tool_calls
      llmMessages.push({
        role: "assistant",
        content: m.content || "",
        tool_calls: storedCalls.map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: { name: tc.name, arguments: tc.arguments },
        })),
      });
      // Emit each tool result
      for (const tc of storedCalls) {
        llmMessages.push({
          role: "tool",
          content: tc.result,
          tool_call_id: tc.id,
        });
      }
    } else {
      llmMessages.push({
        role: m.role as "user" | "assistant",
        content: m.content,
      });
    }
  }

  const [userRecord] = await db.select({ publerApiKey: usersTable.publerApiKey })
    .from(usersTable)
    .where(eq(usersTable.id, DEMO_USER_ID))
    .limit(1);
  const publerApiKey = userRecord?.publerApiKey ?? undefined;

  let aiContent = "";
  let toolEvents: Array<{ name: string; status: string; timestamp: string; duration: number | null }> = [];
  let tokensUsed = 0;
  let storedToolCalls: StoredToolCall[] = [];

  try {
    const result = await chat(provider, model, llmMessages, imageBase64 ?? undefined, imageMediaType ?? undefined, publerApiKey);
    aiContent = result.content;
    tokensUsed = result.tokensUsed;
    toolEvents = result.toolEvents.map((t) => ({
      name: t.name,
      status: t.status,
      timestamp: new Date().toISOString(),
      duration: t.durationMs,
    }));
    storedToolCalls = result.toolEvents.map((t) => ({
      id: t.id,
      name: t.name,
      arguments: t.arguments,
      result: t.result,
    }));
  } catch (err) {
    aiContent = `Error: ${String(err)}`;
  }

  const [assistantMsg] = await db.insert(messagesTable).values({
    conversationId: raw,
    role: "assistant",
    content: aiContent,
    toolCalls: storedToolCalls.length > 0 ? storedToolCalls : null,
    tokensUsed: tokensUsed || null,
  }).returning();

  await db.update(conversationsTable)
    .set({
      messageCount: conv.messageCount + 2,
      lastMessage: aiContent.slice(0, 100),
      updatedAt: new Date(),
    })
    .where(eq(conversationsTable.id, raw));

  const today = new Date().toISOString().split("T")[0];
  const [existingStat] = await db.select()
    .from(usageStatsTable)
    .where(and(
      eq(usageStatsTable.userId, DEMO_USER_ID),
      eq(usageStatsTable.provider, provider),
      eq(usageStatsTable.date, today)
    ))
    .limit(1);

  if (existingStat) {
    await db.update(usageStatsTable)
      .set({
        messageCount: existingStat.messageCount + 1,
        toolCallCount: existingStat.toolCallCount + toolEvents.length,
      })
      .where(eq(usageStatsTable.id, existingStat.id));
  } else {
    await db.insert(usageStatsTable).values({
      userId: DEMO_USER_ID,
      provider,
      messageCount: 1,
      toolCallCount: toolEvents.length,
      date: today,
    });
  }

  res.json({
    message: {
      id: assistantMsg.id,
      conversationId: assistantMsg.conversationId,
      role: assistantMsg.role,
      content: assistantMsg.content,
      toolCalls: storedToolCalls.length > 0 ? storedToolCalls : null,
      tokensUsed: assistantMsg.tokensUsed,
      createdAt: assistantMsg.createdAt.toISOString(),
    },
    toolEvents,
    tokensUsed: tokensUsed || null,
  });
});

export default router;
