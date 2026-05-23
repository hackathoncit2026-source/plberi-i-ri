const PUBLER_BASE = "https://app.publer.com/api/v1";

function publerHeaders(apiKey: string, workspaceId?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer-API ${apiKey}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (workspaceId) {
    headers["Publer-Workspace-Id"] = workspaceId;
  }
  return headers;
}

function resolveKey(apiKey?: string): string {
  const key = apiKey ?? process.env.PUBLER_API_KEY ?? "";
  if (!key) throw new Error("No Publer API key configured. Set your key in the Publer page.");
  return key;
}

async function publerRequest<T = unknown>(
  method: string,
  path: string,
  options: { apiKey?: string; workspaceId?: string; params?: Record<string, string>; body?: unknown } = {}
): Promise<T> {
  const key = resolveKey(options.apiKey);
  let url = `${PUBLER_BASE}${path}`;
  if (options.params) {
    const qs = new URLSearchParams(options.params).toString();
    url += `?${qs}`;
  }

  const response = await fetch(url, {
    method,
    headers: publerHeaders(key, options.workspaceId),
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Publer ${method} ${path} failed (${response.status}): ${text}`);
  }

  const text = await response.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

export async function listWorkspaces(apiKey?: string): Promise<unknown[]> {
  const data = await publerRequest<unknown>("GET", "/workspaces", { apiKey });
  return Array.isArray(data) ? data : [];
}

export async function listAccounts(workspaceId: string, apiKey?: string): Promise<unknown[]> {
  const data = await publerRequest<unknown>("GET", "/accounts", { workspaceId, apiKey });
  return Array.isArray(data) ? data : [];
}

export async function listPosts(workspaceId: string, state = "scheduled", page = 0, apiKey?: string): Promise<unknown> {
  return publerRequest("GET", "/posts", {
    workspaceId,
    apiKey,
    params: { state, page: String(page) },
  });
}

export async function getMe(apiKey?: string): Promise<unknown> {
  return publerRequest("GET", "/users/me", { apiKey });
}

export async function schedulePost(
  workspaceId: string,
  accountId: string,
  provider: string,
  text: string,
  scheduledAt: string,
  postType = "status",
  apiKey?: string
): Promise<unknown> {
  const body = {
    bulk: {
      state: "scheduled",
      posts: [{
        networks: { [provider]: { type: postType, text } },
        accounts: [{ id: accountId, scheduled_at: scheduledAt }],
      }],
    },
  };
  return publerRequest("POST", "/posts/schedule", { workspaceId, body, apiKey });
}

export async function publishNow(
  workspaceId: string,
  accountId: string,
  provider: string,
  text: string,
  postType = "status",
  apiKey?: string
): Promise<unknown> {
  const now = new Date().toISOString();
  const body = {
    bulk: {
      state: "scheduled",
      posts: [{
        networks: { [provider]: { type: postType, text } },
        accounts: [{ id: accountId, scheduled_at: now }],
      }],
    },
  };
  return publerRequest("POST", "/posts/schedule", { workspaceId, body, apiKey });
}

export async function getJobStatus(jobId: string, workspaceId: string, apiKey?: string): Promise<unknown> {
  return publerRequest("GET", `/job_status/${jobId}`, { workspaceId, apiKey });
}

export async function getFollowers(
  accountId: string,
  workspaceId: string,
  fromDate?: string,
  toDate?: string,
  apiKey?: string
): Promise<unknown> {
  const today = new Date().toISOString().split("T")[0];
  const from = fromDate ?? new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];
  const to = toDate ?? today;
  return publerRequest("GET", `/analytics/${accountId}/chart_data`, {
    workspaceId,
    apiKey,
    params: { "chart_ids[]": "followers", from, to },
  });
}
