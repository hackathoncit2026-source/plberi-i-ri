import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { DEMO_USER_ID } from "../lib/demo-user";
import * as publerClient from "../lib/publer";

const router: IRouter = Router();

async function getUserPublerKey(): Promise<string | undefined> {
  const [user] = await db.select({ publerApiKey: usersTable.publerApiKey })
    .from(usersTable)
    .where(eq(usersTable.id, DEMO_USER_ID))
    .limit(1);
  return user?.publerApiKey ?? undefined;
}

router.get("/publer/workspaces", async (_req, res): Promise<void> => {
  const apiKey = await getUserPublerKey();
  const workspaces = await publerClient.listWorkspaces(apiKey);
  const mapped = (workspaces as Array<Record<string, unknown>>).map((w) => ({
    id: String(w.id ?? ""),
    name: String(w.name ?? ""),
    avatar: w.avatar ? String(w.avatar) : null,
  }));
  res.json(mapped);
});

router.get("/publer/accounts", async (req, res): Promise<void> => {
  const workspaceId = typeof req.query.workspace_id === "string" ? req.query.workspace_id : "";

  if (!workspaceId) {
    res.status(400).json({ error: "workspace_id is required" });
    return;
  }

  const apiKey = await getUserPublerKey();
  const accounts = await publerClient.listAccounts(workspaceId, apiKey);
  const mapped = (accounts as Array<Record<string, unknown>>).map((a) => ({
    id: String(a.id ?? ""),
    name: String(a.name ?? ""),
    provider: String(a.provider ?? a.type ?? ""),
    avatar: a.avatar ? String(a.avatar) : null,
    followersCount: typeof a.followers_count === "number" ? a.followers_count : null,
  }));
  res.json(mapped);
});

router.get("/publer/posts", async (req, res): Promise<void> => {
  const workspaceId = typeof req.query.workspace_id === "string" ? req.query.workspace_id : "";
  const state = typeof req.query.state === "string" ? req.query.state : "scheduled";

  if (!workspaceId) {
    res.status(400).json({ error: "workspace_id is required" });
    return;
  }

  const apiKey = await getUserPublerKey();
  const data = await publerClient.listPosts(workspaceId, state, 0, apiKey) as Record<string, unknown>;
  const posts = Array.isArray(data) ? data : (Array.isArray(data?.posts) ? data.posts as unknown[] : []);

  res.json({
    posts: (posts as Array<Record<string, unknown>>).map((p) => ({
      id: String(p.id ?? ""),
      text: String(p.text ?? p.content ?? ""),
      state: String(p.state ?? state),
      scheduledAt: p.scheduled_at ? String(p.scheduled_at) : null,
      createdAt: p.created_at ? String(p.created_at) : new Date().toISOString(),
      provider: p.provider ? String(p.provider) : null,
    })),
    total: posts.length,
  });
});

export default router;
