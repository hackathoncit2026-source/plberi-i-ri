import { Router, type IRouter } from "express";
import { db, conversationsTable, messagesTable, usageStatsTable } from "@workspace/db";
import { eq, count, sum, gte, and } from "drizzle-orm";
import { DEMO_USER_ID } from "../lib/demo-user";

const router: IRouter = Router();

router.get("/analytics/summary", async (_req, res): Promise<void> => {
  const userId = DEMO_USER_ID;

  const [convCount] = await db.select({ count: count() })
    .from(conversationsTable)
    .where(eq(conversationsTable.userId, userId));

  const convIds = await db.select({ id: conversationsTable.id })
    .from(conversationsTable)
    .where(eq(conversationsTable.userId, userId));

  let totalMessages = 0;
  if (convIds.length > 0) {
    const allMsgCounts = await Promise.all(
      convIds.map((c) =>
        db.select({ count: count() })
          .from(messagesTable)
          .where(eq(messagesTable.conversationId, c.id))
          .then(([r]) => r?.count ?? 0)
      )
    );
    totalMessages = allMsgCounts.reduce((a: number, b: number) => a + b, 0);
  }

  const [toolCount] = await db.select({ total: sum(usageStatsTable.toolCallCount) })
    .from(usageStatsTable)
    .where(eq(usageStatsTable.userId, userId));

  const today = new Date().toISOString().split("T")[0];
  const [todayStats] = await db.select({ total: sum(usageStatsTable.messageCount) })
    .from(usageStatsTable)
    .where(and(
      eq(usageStatsTable.userId, userId),
      eq(usageStatsTable.date, today)
    ));

  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0];
  const weekStats = await db.select({ count: sum(usageStatsTable.messageCount) })
    .from(usageStatsTable)
    .where(and(
      eq(usageStatsTable.userId, userId),
      gte(usageStatsTable.date, weekAgo)
    ));

  const [latestStat] = await db.select({ provider: usageStatsTable.provider })
    .from(usageStatsTable)
    .where(eq(usageStatsTable.userId, userId))
    .orderBy(usageStatsTable.updatedAt)
    .limit(1);

  res.json({
    totalConversations: convCount?.count ?? 0,
    totalMessages,
    totalToolCalls: Number(toolCount?.total ?? 0),
    activeProvider: latestStat?.provider ?? "openrouter",
    todayMessages: Number(todayStats?.total ?? 0),
    weekMessages: Number(weekStats[0]?.count ?? 0),
  });
});

router.get("/analytics/usage", async (_req, res): Promise<void> => {
  const rows = await db.select()
    .from(usageStatsTable)
    .where(eq(usageStatsTable.userId, DEMO_USER_ID))
    .orderBy(usageStatsTable.date);

  res.json(rows.map((r) => ({
    provider: r.provider,
    messageCount: r.messageCount,
    toolCallCount: r.toolCallCount,
    date: r.date,
  })));
});

export default router;
