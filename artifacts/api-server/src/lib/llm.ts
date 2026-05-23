import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import * as publerClient from "./publer";

export interface ProviderConfig {
  id: string;
  name: string;
  available: boolean;
  models: string[];
  visionModels: string[];
  defaultModel: string;
  baseUrl?: string;
  envKey: string;
}

export const PROVIDERS: ProviderConfig[] = [
  {
    id: "openrouter",
    name: "OpenRouter",
    available: !!process.env.OPENROUTER_API_KEY,
    models: [
      "meta-llama/llama-3.3-70b-instruct",
      "mistralai/mistral-small-3.2-24b-instruct:free",
      "google/gemini-2.0-flash-001",
      "deepseek/deepseek-v4-flash:free",
      "anthropic/claude-3-haiku",
    ],
    visionModels: ["google/gemini-2.0-flash-001", "anthropic/claude-3-haiku"],
    defaultModel: "meta-llama/llama-3.3-70b-instruct",
    baseUrl: "https://openrouter.ai/api/v1",
    envKey: "OPENROUTER_API_KEY",
  },
  {
    id: "groq",
    name: "Groq",
    available: !!process.env.GROQ_API_KEY,
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "llama-3.1-70b-versatile", "gemma2-9b-it"],
    visionModels: [],
    defaultModel: "llama-3.3-70b-versatile",
    baseUrl: "https://api.groq.com/openai/v1",
    envKey: "GROQ_API_KEY",
  },
  {
    id: "openai",
    name: "OpenAI",
    available: !!process.env.OPENAI_API_KEY,
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
    visionModels: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
    defaultModel: "gpt-4o-mini",
    envKey: "OPENAI_API_KEY",
  },
];

export function modelSupportsVision(providerId: string, model: string): boolean {
  const provider = getProvider(providerId);
  if (!provider) return false;
  return provider.visionModels.includes(model);
}

export function getProvider(id: string): ProviderConfig | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

function createClient(provider: ProviderConfig): OpenAI {
  const apiKey = process.env[provider.envKey] ?? "";
  if (provider.baseUrl) {
    return new OpenAI({ apiKey, baseURL: provider.baseUrl });
  }
  return new OpenAI({ apiKey });
}

export interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: Array<{ id: string; type: "function"; function: { name: string; arguments: string } }>;
}

export interface ToolCallResult {
  id: string;
  name: string;
  arguments: string;
  status: "done" | "error";
  result: string;
  durationMs: number;
}

export const PUBLER_TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "publer_get_me",
      description: "Get the authenticated Publer user profile.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_list_workspaces",
      description: "List all Publer workspaces. Use returned id as workspace_id.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_list_accounts",
      description: "List social accounts in a workspace.",
      parameters: {
        type: "object",
        properties: {
          workspace_id: { type: "string" },
        },
        required: ["workspace_id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_list_posts",
      description: "List posts in a workspace. state can be: scheduled, published, draft, failed.",
      parameters: {
        type: "object",
        properties: {
          workspace_id: { type: "string" },
          state: { type: "string" },
        },
        required: ["workspace_id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_schedule_post",
      description: "Schedule a post in Publer for a future time.",
      parameters: {
        type: "object",
        properties: {
          workspace_id: { type: "string" },
          account_id: { type: "string" },
          provider: { type: "string", description: "Social network (facebook, instagram, twitter, linkedin, etc.)" },
          text: { type: "string" },
          scheduled_at: { type: "string", description: "ISO 8601 datetime string" },
          post_type: { type: "string" },
        },
        required: ["workspace_id", "account_id", "provider", "text", "scheduled_at"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_publish_now",
      description: "Publish a post immediately in Publer.",
      parameters: {
        type: "object",
        properties: {
          workspace_id: { type: "string" },
          account_id: { type: "string" },
          provider: { type: "string" },
          text: { type: "string" },
          post_type: { type: "string" },
        },
        required: ["workspace_id", "account_id", "provider", "text"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_get_job_status",
      description: "Get the status of a Publer job by ID.",
      parameters: {
        type: "object",
        properties: {
          job_id: { type: "string" },
          workspace_id: { type: "string" },
        },
        required: ["job_id", "workspace_id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "publer_get_followers",
      description: "Get follower analytics for a social account.",
      parameters: {
        type: "object",
        properties: {
          account_id: { type: "string" },
          workspace_id: { type: "string" },
          from_date: { type: "string" },
          to_date: { type: "string" },
        },
        required: ["account_id", "workspace_id"],
        additionalProperties: false,
      },
    },
  },
];

function slimWorkspaces(raw: unknown[]): unknown[] {
  return raw.map((w: unknown) => {
    const ws = w as Record<string, unknown>;
    return { id: ws.id, name: ws.name, plan: ws.plan };
  });
}

function slimAccounts(raw: unknown[]): unknown[] {
  return raw.map((a: unknown) => {
    const acc = a as Record<string, unknown>;
    return { id: acc.id, name: acc.name, provider: acc.provider ?? acc.type, followers_count: acc.followers_count ?? null };
  });
}

async function executeTool(name: string, args: Record<string, unknown>, publerApiKey?: string): Promise<string> {
  try {
    switch (name) {
      case "publer_get_me": {
        const me = await publerClient.getMe(publerApiKey) as Record<string, unknown>;
        return JSON.stringify({ id: me.id, name: me.name, email: me.email, plan: me.plan });
      }
      case "publer_list_workspaces": {
        const ws = await publerClient.listWorkspaces(publerApiKey);
        return JSON.stringify(slimWorkspaces(ws));
      }
      case "publer_list_accounts": {
        const accs = await publerClient.listAccounts(String(args.workspace_id), publerApiKey);
        return JSON.stringify(slimAccounts(accs as unknown[]));
      }
      case "publer_list_posts":
        return JSON.stringify(await publerClient.listPosts(
          String(args.workspace_id),
          args.state ? String(args.state) : undefined,
          0,
          publerApiKey
        ));
      case "publer_schedule_post":
        return JSON.stringify(await publerClient.schedulePost(
          String(args.workspace_id),
          String(args.account_id),
          String(args.provider),
          String(args.text),
          String(args.scheduled_at),
          args.post_type ? String(args.post_type) : undefined,
          publerApiKey
        ));
      case "publer_publish_now":
        return JSON.stringify(await publerClient.publishNow(
          String(args.workspace_id),
          String(args.account_id),
          String(args.provider),
          String(args.text),
          args.post_type ? String(args.post_type) : undefined,
          publerApiKey
        ));
      case "publer_get_job_status":
        return JSON.stringify(await publerClient.getJobStatus(
          String(args.job_id),
          String(args.workspace_id),
          publerApiKey
        ));
      case "publer_get_followers":
        return JSON.stringify(await publerClient.getFollowers(
          String(args.account_id),
          String(args.workspace_id),
          args.from_date ? String(args.from_date) : undefined,
          args.to_date ? String(args.to_date) : undefined,
          publerApiKey
        ));
      default:
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }
  } catch (err) {
    return JSON.stringify({ error: String(err) });
  }
}

export async function chat(
  providerId: string,
  model: string,
  messages: LLMMessage[],
  imageBase64?: string,
  imageMediaType?: string,
  publerApiKey?: string
): Promise<{ content: string; tokensUsed: number; toolEvents: ToolCallResult[] }> {
  const providerConfig = getProvider(providerId) ?? PROVIDERS[0];

  if (!providerConfig.available) {
    return {
      content: `Provider "${providerConfig.name}" is not configured. Please set ${providerConfig.envKey} in environment variables.`,
      tokensUsed: 0,
      toolEvents: [],
    };
  }

  const client = createClient(providerConfig);
  const toolEvents: ToolCallResult[] = [];
  let totalTokens = 0;

  const apiMessages: ChatCompletionMessageParam[] = messages.map((m) => {
    if (m.role === "tool") {
      return {
        role: "tool" as const,
        content: m.content,
        tool_call_id: m.tool_call_id ?? "",
      };
    }
    if (m.role === "assistant" && m.tool_calls) {
      return {
        role: "assistant" as const,
        content: m.content || null,
        tool_calls: m.tool_calls,
      };
    }
    return {
      role: m.role as "system" | "user" | "assistant",
      content: m.content,
    };
  });

  // Add image to last user message if provided
  if (imageBase64 && imageMediaType) {
    const lastUserIdx = apiMessages.map((m) => m.role).lastIndexOf("user");
    if (lastUserIdx >= 0) {
      const lastUser = apiMessages[lastUserIdx];
      apiMessages[lastUserIdx] = {
        role: "user",
        content: [
          { type: "text", text: typeof lastUser.content === "string" ? lastUser.content : "" },
          {
            type: "image_url",
            image_url: { url: `data:${imageMediaType};base64,${imageBase64}` },
          },
        ],
      };
    }
  }

  // Agentic loop — max 10 tool call rounds
  for (let round = 0; round < 10; round++) {
    const response = await client.chat.completions.create({
      model,
      messages: apiMessages,
      tools: PUBLER_TOOLS,
      tool_choice: "auto",
    });

    const choice = response.choices[0];
    totalTokens += response.usage?.total_tokens ?? 0;

    if (choice.finish_reason === "tool_calls" && choice.message.tool_calls) {
      apiMessages.push({
        role: "assistant",
        content: choice.message.content || null,
        tool_calls: choice.message.tool_calls,
      });

      for (const toolCall of choice.message.tool_calls) {
        const startMs = Date.now();
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;
        } catch {
          // ignore parse error
        }

        const result = await executeTool(toolCall.function.name, args, publerApiKey);
        const durationMs = Date.now() - startMs;

        toolEvents.push({
          id: toolCall.id,
          name: toolCall.function.name,
          arguments: toolCall.function.arguments,
          status: result.includes('"error"') ? "error" : "done",
          result,
          durationMs,
        });

        apiMessages.push({
          role: "tool",
          content: result,
          tool_call_id: toolCall.id,
        });
      }
      continue;
    }

    return {
      content: choice.message.content ?? "",
      tokensUsed: totalTokens,
      toolEvents,
    };
  }

  return {
    content: "Max tool call rounds reached.",
    tokensUsed: totalTokens,
    toolEvents,
  };
}
