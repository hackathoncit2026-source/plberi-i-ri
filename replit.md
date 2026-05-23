# Publer AI Platform

An AI-powered social media management assistant that integrates with Publer to manage posts, accounts, workspaces, and analytics via natural language chat.

## Architecture

- **`artifacts/api-server`** — Express.js REST API (port 3001). Handles auth, conversations, AI chat with tool-calling, and Publer API proxying.
- **`artifacts/publer-ai`** — React + Vite frontend (port 5173). Chat UI, analytics, providers page, and Publer account viewer.
- **`lib/db`** — Drizzle ORM schema (PostgreSQL). Tables: users, conversations, messages, usage_stats.
- **`lib/api-zod`** — Zod validation schemas generated from OpenAPI spec.
- **`lib/api-client-react`** — React Query hooks generated from OpenAPI spec.

## Running Locally

### 1. Install dependencies
```bash
pnpm install
```

### 2. Set up environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```
Required:
- `DATABASE_URL` — PostgreSQL connection string
- At least one AI key: `OPENROUTER_API_KEY`, `GROQ_API_KEY`, or `OPENAI_API_KEY`

Optional:
- `PUBLER_API_KEY` — for social media account management features
- `PORT` — API server port (default: 3001)

### 3. Push database schema
```bash
pnpm db:push
```

### 4. Start both servers
```bash
pnpm dev
```

This runs API server (port 3001) and frontend (port 5173) concurrently.

Or start them separately:
```bash
pnpm dev:api    # API only
pnpm dev:web    # Frontend only
```

### 5. Open the app
Navigate to `http://localhost:5173`

Login with demo credentials:
- Email: `demo@publer.ai`
- Password: `demo`

## AI Chat — How It Works

The AI chatbot uses a tool-calling loop (max 10 rounds) to interact with Publer:

| Tool | Description |
|------|-------------|
| `publer_get_me` | Get Publer user profile |
| `publer_list_workspaces` | List all workspaces |
| `publer_list_accounts` | List social accounts in a workspace |
| `publer_list_posts` | List posts by state (scheduled/published/draft/failed) |
| `publer_schedule_post` | Schedule a post for a future time |
| `publer_publish_now` | Publish a post immediately |
| `publer_get_job_status` | Poll job status after posting |
| `publer_get_followers` | Get follower analytics |

Supported AI providers: OpenRouter, Groq, OpenAI

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `OPENROUTER_API_KEY` | One required | OpenRouter API key |
| `GROQ_API_KEY` | One required | Groq API key |
| `OPENAI_API_KEY` | One required | OpenAI API key |
| `PUBLER_API_KEY` | For Publer features | Publer API key |
| `PORT` | No | API server port (default: 3001) |
| `JWT_SECRET` | No | JWT signing secret (change in production!) |

## User Preferences
- Launch locally with `pnpm install` only, cross-platform (Windows/Mac/Linux)
- No Linux-specific shell commands in scripts
