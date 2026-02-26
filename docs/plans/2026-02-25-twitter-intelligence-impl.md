# Twitter Intelligence Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an investment intelligence system that tracks Twitter accounts, scores content relevance, and maintains AI-generated memory documents per project.

**Architecture:** Project-first design where each investment has tracked accounts, a content feed with AI relevance scores, and 6 memory document types. RapidAPI fetches tweets, Claude scores and synthesizes. Supabase stores everything with pg_cron for periodic polling.

**Tech Stack:** Next.js 16, Supabase (Postgres + JS client), RapidAPI TwttrAPI, Claude API, Tailwind CSS

---

## Task 1: Create Database Tables

**Files:**
- None (run SQL in Supabase dashboard)

**Step 1: Create projects table**

Run in Supabase SQL Editor:
```sql
create table projects (
  id serial primary key,
  name text not null,
  description text,
  thesis text not null,
  polling_interval_hours integer default 4,
  status text default 'active' check (status in ('active', 'paused', 'archived')),
  last_polled_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);
```

**Step 2: Create project_accounts table**

```sql
create table project_accounts (
  id serial primary key,
  project_id integer not null references projects(id) on delete cascade,
  username text not null,
  account_type text not null check (account_type in ('subject', 'analyst')),
  display_name text,
  bio_snapshot text,
  created_at timestamp with time zone default now(),
  unique(project_id, username)
);
```

**Step 3: Create content table**

```sql
create table content (
  id serial primary key,
  project_id integer not null references projects(id) on delete cascade,
  source_type text not null check (source_type in ('account', 'search')),
  source_identifier text not null,
  twitter_id text not null,
  author_username text not null,
  author_display_name text,
  text text not null,
  tweet_created_at timestamp with time zone,
  fetched_at timestamp with time zone default now(),
  ai_relevance_score integer check (ai_relevance_score >= 0 and ai_relevance_score <= 100),
  ai_summary text,
  engagement_metrics jsonb,
  unique(project_id, twitter_id)
);

create index content_project_relevance_idx on content(project_id, ai_relevance_score desc);
```

**Step 4: Create project_memory table**

```sql
create table project_memory (
  id serial primary key,
  project_id integer not null references projects(id) on delete cascade,
  document_type text not null check (document_type in ('thesis_status', 'key_developments', 'sentiment', 'risks', 'opportunities', 'open_questions')),
  content text not null,
  version integer default 1,
  synced_at timestamp with time zone default now(),
  unique(project_id, document_type)
);
```

**Step 5: Verify tables exist**

Run: `select table_name from information_schema.tables where table_schema = 'public';`
Expected: projects, project_accounts, content, project_memory, health_check

---

## Task 2: Generate TypeScript Types

**Files:**
- Create: `src/lib/types.ts`

**Step 1: Create types file**

```typescript
// src/lib/types.ts

export type ProjectStatus = 'active' | 'paused' | 'archived';
export type AccountType = 'subject' | 'analyst';
export type SourceType = 'account' | 'search';
export type MemoryDocumentType =
  | 'thesis_status'
  | 'key_developments'
  | 'sentiment'
  | 'risks'
  | 'opportunities'
  | 'open_questions';

export interface Project {
  id: number;
  name: string;
  description: string | null;
  thesis: string;
  polling_interval_hours: number;
  status: ProjectStatus;
  last_polled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectAccount {
  id: number;
  project_id: number;
  username: string;
  account_type: AccountType;
  display_name: string | null;
  bio_snapshot: string | null;
  created_at: string;
}

export interface Content {
  id: number;
  project_id: number;
  source_type: SourceType;
  source_identifier: string;
  twitter_id: string;
  author_username: string;
  author_display_name: string | null;
  text: string;
  tweet_created_at: string | null;
  fetched_at: string;
  ai_relevance_score: number | null;
  ai_summary: string | null;
  engagement_metrics: {
    likes?: number;
    retweets?: number;
    replies?: number;
  } | null;
}

export interface ProjectMemory {
  id: number;
  project_id: number;
  document_type: MemoryDocumentType;
  content: string;
  version: number;
  synced_at: string;
}

export const MEMORY_DOCUMENT_TYPES: { type: MemoryDocumentType; label: string; description: string }[] = [
  { type: 'thesis_status', label: 'Thesis Status', description: 'Is the thesis still valid? What\'s changed?' },
  { type: 'key_developments', label: 'Key Developments', description: 'Major news, announcements, events' },
  { type: 'sentiment', label: 'Sentiment', description: 'Market/social sentiment trends' },
  { type: 'risks', label: 'Risks', description: 'Emerging risks to the thesis' },
  { type: 'opportunities', label: 'Opportunities', description: 'Potential catalysts or upside' },
  { type: 'open_questions', label: 'Open Questions', description: 'Ongoing uncertainties to monitor' },
];
```

**Step 2: Commit**

```bash
git add src/lib/types.ts
git commit -m "feat: add TypeScript types for database models"
```

---

## Task 3: Projects API - List and Create

**Files:**
- Create: `src/app/api/projects/route.ts`

**Step 1: Create projects API route**

```typescript
// src/app/api/projects/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

// GET /api/projects - List all projects
export async function GET() {
  try {
    const supabase = createServerClient();

    const { data: projects, error } = await supabase
      .from("projects")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ projects });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch projects" },
      { status: 500 }
    );
  }
}

// POST /api/projects - Create a new project
export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const body = await request.json();

    const { name, description, thesis, polling_interval_hours } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!thesis || typeof thesis !== "string") {
      return NextResponse.json({ error: "Thesis is required" }, { status: 400 });
    }

    const { data: project, error } = await supabase
      .from("projects")
      .insert({
        name: name.trim(),
        description: description?.trim() || null,
        thesis: thesis.trim(),
        polling_interval_hours: polling_interval_hours || 4,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create project" },
      { status: 500 }
    );
  }
}
```

**Step 2: Verify endpoint works**

Run: `npm run dev`
Test: `curl http://localhost:3001/api/projects`
Expected: `{"projects":[]}`

**Step 3: Commit**

```bash
git add src/app/api/projects/route.ts
git commit -m "feat: add projects list and create API"
```

---

## Task 4: Projects API - Get, Update, Delete

**Files:**
- Create: `src/app/api/projects/[id]/route.ts`

**Step 1: Create single project API route**

```typescript
// src/app/api/projects/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/projects/[id] - Get project with accounts and memory
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    const [projectResult, accountsResult, memoryResult, contentCountResult] = await Promise.all([
      supabase.from("projects").select("*").eq("id", id).single(),
      supabase.from("project_accounts").select("*").eq("project_id", id).order("created_at"),
      supabase.from("project_memory").select("*").eq("project_id", id),
      supabase.from("content").select("id", { count: "exact", head: true }).eq("project_id", id),
    ]);

    if (projectResult.error) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json({
      project: projectResult.data,
      accounts: accountsResult.data || [],
      memory: memoryResult.data || [],
      contentCount: contentCountResult.count || 0,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch project" },
      { status: 500 }
    );
  }
}

// PATCH /api/projects/[id] - Update project
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const body = await request.json();

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.name !== undefined) updates.name = body.name.trim();
    if (body.description !== undefined) updates.description = body.description?.trim() || null;
    if (body.thesis !== undefined) updates.thesis = body.thesis.trim();
    if (body.polling_interval_hours !== undefined) updates.polling_interval_hours = body.polling_interval_hours;
    if (body.status !== undefined) updates.status = body.status;

    const { data: project, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ project });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update project" },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/[id] - Delete project
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    const { error } = await supabase.from("projects").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete project" },
      { status: 500 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add src/app/api/projects/[id]/route.ts
git commit -m "feat: add project get, update, delete API"
```

---

## Task 5: Project Accounts API

**Files:**
- Create: `src/app/api/projects/[id]/accounts/route.ts`

**Step 1: Create accounts API route**

```typescript
// src/app/api/projects/[id]/accounts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/projects/[id]/accounts - List accounts for project
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    const { data: accounts, error } = await supabase
      .from("project_accounts")
      .select("*")
      .eq("project_id", id)
      .order("created_at");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ accounts });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch accounts" },
      { status: 500 }
    );
  }
}

// POST /api/projects/[id]/accounts - Add account to project
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const body = await request.json();

    const { username, account_type, display_name } = body;

    if (!username || typeof username !== "string") {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }
    if (!account_type || !["subject", "analyst"].includes(account_type)) {
      return NextResponse.json({ error: "Account type must be 'subject' or 'analyst'" }, { status: 400 });
    }

    const cleanUsername = username.replace(/^@/, "").toLowerCase();

    const { data: account, error } = await supabase
      .from("project_accounts")
      .insert({
        project_id: parseInt(id),
        username: cleanUsername,
        account_type,
        display_name: display_name?.trim() || null,
      })
      .select()
      .single();

    if (error) {
      if (error.message.includes("unique")) {
        return NextResponse.json({ error: "Account already added to this project" }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to add account" },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/[id]/accounts - Remove account from project
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get("accountId");

    if (!accountId) {
      return NextResponse.json({ error: "accountId is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("project_accounts")
      .delete()
      .eq("id", accountId)
      .eq("project_id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to remove account" },
      { status: 500 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add src/app/api/projects/[id]/accounts/route.ts
git commit -m "feat: add project accounts API"
```

---

## Task 6: Project Content API

**Files:**
- Create: `src/app/api/projects/[id]/content/route.ts`

**Step 1: Create content API route**

```typescript
// src/app/api/projects/[id]/content/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/projects/[id]/content - List content for project
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const { searchParams } = new URL(request.url);

    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");
    const sourceType = searchParams.get("source_type"); // 'account' or 'search'
    const minScore = searchParams.get("min_score"); // filter by minimum relevance

    let query = supabase
      .from("content")
      .select("*")
      .eq("project_id", id)
      .order("ai_relevance_score", { ascending: false, nullsFirst: false })
      .order("fetched_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (sourceType) {
      query = query.eq("source_type", sourceType);
    }
    if (minScore) {
      query = query.gte("ai_relevance_score", parseInt(minScore));
    }

    const { data: content, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ content });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch content" },
      { status: 500 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add src/app/api/projects/[id]/content/route.ts
git commit -m "feat: add project content API"
```

---

## Task 7: RapidAPI Twitter Client

**Files:**
- Create: `src/lib/twitter/rapidapi-client.ts`

**Step 1: Create RapidAPI client**

```typescript
// src/lib/twitter/rapidapi-client.ts

const RAPIDAPI_HOST = "twttrapi.p.rapidapi.com";

interface RapidAPITweet {
  id_str: string;
  full_text?: string;
  text?: string;
  created_at: string;
  user: {
    screen_name: string;
    name: string;
  };
  favorite_count?: number;
  retweet_count?: number;
  reply_count?: number;
}

interface RapidAPIResponse {
  data?: {
    user_result?: {
      result?: {
        timeline_response?: {
          timeline?: {
            instructions?: Array<{
              entries?: Array<{
                content?: {
                  content?: {
                    tweetResult?: {
                      result?: {
                        legacy?: RapidAPITweet;
                        core?: {
                          user_result?: {
                            result?: {
                              legacy?: {
                                screen_name: string;
                                name: string;
                              };
                            };
                          };
                        };
                      };
                    };
                  };
                };
              }>;
            }>;
          };
        };
      };
    };
  };
}

export interface ParsedTweet {
  twitter_id: string;
  text: string;
  author_username: string;
  author_display_name: string | null;
  tweet_created_at: string | null;
  engagement_metrics: {
    likes: number;
    retweets: number;
    replies: number;
  };
}

export async function fetchUserTweets(username: string, count: number = 20): Promise<ParsedTweet[]> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY not configured");
  }

  const response = await fetch(
    `https://${RAPIDAPI_HOST}/user-tweets?username=${encodeURIComponent(username)}&count=${count}`,
    {
      headers: {
        "x-rapidapi-host": RAPIDAPI_HOST,
        "x-rapidapi-key": apiKey,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`RapidAPI error: ${response.status} ${response.statusText}`);
  }

  const data: RapidAPIResponse = await response.json();
  const tweets: ParsedTweet[] = [];

  const instructions = data?.data?.user_result?.result?.timeline_response?.timeline?.instructions || [];

  for (const instruction of instructions) {
    const entries = instruction.entries || [];
    for (const entry of entries) {
      const tweetResult = entry.content?.content?.tweetResult?.result;
      if (!tweetResult?.legacy) continue;

      const legacy = tweetResult.legacy;
      const userLegacy = tweetResult.core?.user_result?.result?.legacy;

      tweets.push({
        twitter_id: legacy.id_str,
        text: legacy.full_text || legacy.text || "",
        author_username: userLegacy?.screen_name || username,
        author_display_name: userLegacy?.name || null,
        tweet_created_at: legacy.created_at ? new Date(legacy.created_at).toISOString() : null,
        engagement_metrics: {
          likes: legacy.favorite_count || 0,
          retweets: legacy.retweet_count || 0,
          replies: legacy.reply_count || 0,
        },
      });
    }
  }

  return tweets;
}

export async function searchTweets(query: string, count: number = 20): Promise<ParsedTweet[]> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY not configured");
  }

  const response = await fetch(
    `https://${RAPIDAPI_HOST}/search-top?query=${encodeURIComponent(query)}&count=${count}`,
    {
      headers: {
        "x-rapidapi-host": RAPIDAPI_HOST,
        "x-rapidapi-key": apiKey,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`RapidAPI error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const tweets: ParsedTweet[] = [];

  // Search results have a different structure - parse accordingly
  const instructions = data?.data?.search?.timeline_response?.timeline?.instructions || [];

  for (const instruction of instructions) {
    const entries = instruction.entries || [];
    for (const entry of entries) {
      const tweetResult = entry.content?.content?.tweetResult?.result;
      if (!tweetResult?.legacy) continue;

      const legacy = tweetResult.legacy;
      const userLegacy = tweetResult.core?.user_result?.result?.legacy;

      tweets.push({
        twitter_id: legacy.id_str,
        text: legacy.full_text || legacy.text || "",
        author_username: userLegacy?.screen_name || "unknown",
        author_display_name: userLegacy?.name || null,
        tweet_created_at: legacy.created_at ? new Date(legacy.created_at).toISOString() : null,
        engagement_metrics: {
          likes: legacy.favorite_count || 0,
          retweets: legacy.retweet_count || 0,
          replies: legacy.reply_count || 0,
        },
      });
    }
  }

  return tweets;
}
```

**Step 2: Commit**

```bash
git add src/lib/twitter/rapidapi-client.ts
git commit -m "feat: add RapidAPI Twitter client"
```

---

## Task 8: AI Scoring Service

**Files:**
- Create: `src/lib/ai/scorer.ts`

**Step 1: Create AI scorer**

```typescript
// src/lib/ai/scorer.ts
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic();

interface TweetToScore {
  twitter_id: string;
  text: string;
  author_username: string;
}

interface ScoredTweet {
  twitter_id: string;
  score: number;
  summary: string;
}

export async function scoreTweets(
  tweets: TweetToScore[],
  thesis: string,
  projectName: string
): Promise<ScoredTweet[]> {
  if (tweets.length === 0) return [];

  const tweetList = tweets
    .map((t, i) => `[${i}] @${t.author_username}: ${t.text}`)
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `You are analyzing tweets for investment relevance.

PROJECT: ${projectName}
THESIS: ${thesis}

Score each tweet from 0-100 based on how relevant it is to the investment thesis:
- 80-100: Directly affects thesis (earnings, major news, leadership changes)
- 60-79: Significant signal (sentiment shifts, notable analyst opinions)
- 40-59: Moderately relevant (related news, industry trends)
- 20-39: Tangentially related (mentions the subject but not thesis-relevant)
- 0-19: Noise (routine posts, off-topic, memes)

TWEETS:
${tweetList}

Respond with JSON array only, no other text:
[{"id": "tweet_id", "score": 75, "summary": "One-line explanation of relevance"}]`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== "text") {
    throw new Error("Unexpected response type from Claude");
  }

  try {
    const parsed = JSON.parse(content.text);
    return parsed.map((item: { id: string; score: number; summary: string }) => ({
      twitter_id: tweets[parseInt(item.id)]?.twitter_id || item.id,
      score: item.score,
      summary: item.summary,
    }));
  } catch {
    // If parsing fails, return tweets with default scores
    return tweets.map((t) => ({
      twitter_id: t.twitter_id,
      score: 50,
      summary: "Unable to score",
    }));
  }
}
```

**Step 2: Add anthropic dependency**

```bash
cd "c:/Vibe coded/Engram" && npm install @anthropic-ai/sdk
```

**Step 3: Commit**

```bash
git add src/lib/ai/scorer.ts package.json package-lock.json
git commit -m "feat: add AI tweet scoring service"
```

---

## Task 9: AI Memory Synthesis Service

**Files:**
- Create: `src/lib/ai/synthesizer.ts`

**Step 1: Create AI synthesizer**

```typescript
// src/lib/ai/synthesizer.ts
import Anthropic from "@anthropic-ai/sdk";
import { MemoryDocumentType, MEMORY_DOCUMENT_TYPES } from "@/lib/types";

const anthropic = new Anthropic();

interface ContentItem {
  text: string;
  author_username: string;
  ai_relevance_score: number | null;
  tweet_created_at: string | null;
}

interface CurrentMemory {
  document_type: MemoryDocumentType;
  content: string;
  version: number;
}

interface MemoryUpdate {
  document_type: MemoryDocumentType;
  content: string;
}

export async function synthesizeMemory(
  projectName: string,
  thesis: string,
  recentContent: ContentItem[],
  currentMemory: CurrentMemory[]
): Promise<MemoryUpdate[]> {
  const contentSummary = recentContent
    .filter((c) => (c.ai_relevance_score || 0) >= 40)
    .slice(0, 30)
    .map((c) => `[@${c.author_username}] ${c.text}`)
    .join("\n\n");

  const currentMemoryText = currentMemory
    .map((m) => {
      const label = MEMORY_DOCUMENT_TYPES.find((d) => d.type === m.document_type)?.label || m.document_type;
      return `### ${label}\n${m.content}`;
    })
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4000,
    messages: [
      {
        role: "user",
        content: `You are an investment research analyst maintaining intelligence documents.

PROJECT: ${projectName}
THESIS: ${thesis}

CURRENT MEMORY DOCUMENTS:
${currentMemoryText || "(No existing memory)"}

NEW CONTENT TO INCORPORATE:
${contentSummary || "(No new content)"}

Update each memory document based on the new content. Be concise but comprehensive.

Document types:
- thesis_status: Is the thesis still valid? What's changed? (2-3 paragraphs)
- key_developments: Major news, announcements, events (bullet points)
- sentiment: Market/social sentiment trends (1-2 paragraphs)
- risks: Emerging risks to the thesis (bullet points)
- opportunities: Potential catalysts or upside (bullet points)
- open_questions: Ongoing uncertainties to monitor - these guide future research (bullet points, phrase as questions)

For open_questions: These are NOT tasks to resolve. They are probabilistic uncertainties that the agent should monitor over time. Add new questions that emerged, keep existing ones that remain unresolved.

Respond with JSON array only:
[{"document_type": "thesis_status", "content": "markdown content..."}]

Include all 6 document types.`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== "text") {
    throw new Error("Unexpected response type from Claude");
  }

  try {
    return JSON.parse(content.text);
  } catch {
    throw new Error("Failed to parse memory synthesis response");
  }
}

export async function generateSearchQueries(
  projectName: string,
  thesis: string,
  openQuestions: string
): Promise<string[]> {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: `You are researching an investment.

PROJECT: ${projectName}
THESIS: ${thesis}

OPEN QUESTIONS:
${openQuestions || "(None yet)"}

Generate 2-3 Twitter search queries that would help find relevant information about this investment or answer the open questions. Focus on finding:
- Recent news or announcements
- Analyst opinions
- Market sentiment

Respond with JSON array of search query strings only:
["query 1", "query 2"]`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== "text") {
    return [`${projectName}`];
  }

  try {
    return JSON.parse(content.text);
  } catch {
    return [`${projectName}`];
  }
}
```

**Step 2: Commit**

```bash
git add src/lib/ai/synthesizer.ts
git commit -m "feat: add AI memory synthesis service"
```

---

## Task 10: Polling Service

**Files:**
- Create: `src/lib/polling/project-poller.ts`

**Step 1: Create polling service**

```typescript
// src/lib/polling/project-poller.ts
import { createServerClient } from "@/lib/supabase/server";
import { fetchUserTweets, searchTweets, ParsedTweet } from "@/lib/twitter/rapidapi-client";
import { scoreTweets } from "@/lib/ai/scorer";
import { synthesizeMemory, generateSearchQueries } from "@/lib/ai/synthesizer";
import { Project, ProjectAccount, ProjectMemory, Content } from "@/lib/types";

export async function pollProject(projectId: number): Promise<{ success: boolean; error?: string }> {
  const supabase = createServerClient();

  try {
    // 1. Fetch project data
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projectError || !project) {
      return { success: false, error: "Project not found" };
    }

    const { data: accounts } = await supabase
      .from("project_accounts")
      .select("*")
      .eq("project_id", projectId);

    const { data: currentMemory } = await supabase
      .from("project_memory")
      .select("*")
      .eq("project_id", projectId);

    // 2. Fetch tweets from tracked accounts
    const allTweets: (ParsedTweet & { source_type: string; source_identifier: string })[] = [];

    for (const account of accounts || []) {
      try {
        const tweets = await fetchUserTweets(account.username, 10);
        allTweets.push(
          ...tweets.map((t) => ({
            ...t,
            source_type: "account" as const,
            source_identifier: account.username,
          }))
        );
      } catch (err) {
        console.error(`Failed to fetch tweets for @${account.username}:`, err);
      }
    }

    // 3. Generate and run AI-driven searches
    const openQuestionsDoc = (currentMemory || []).find((m) => m.document_type === "open_questions");
    const searchQueries = await generateSearchQueries(
      project.name,
      project.thesis,
      openQuestionsDoc?.content || ""
    );

    for (const query of searchQueries) {
      try {
        const tweets = await searchTweets(query, 10);
        allTweets.push(
          ...tweets.map((t) => ({
            ...t,
            source_type: "search" as const,
            source_identifier: query,
          }))
        );
      } catch (err) {
        console.error(`Failed to search for "${query}":`, err);
      }
    }

    // 4. Dedupe by twitter_id
    const uniqueTweets = Array.from(
      new Map(allTweets.map((t) => [t.twitter_id, t])).values()
    );

    // 5. Filter out already-stored tweets
    const { data: existingContent } = await supabase
      .from("content")
      .select("twitter_id")
      .eq("project_id", projectId)
      .in("twitter_id", uniqueTweets.map((t) => t.twitter_id));

    const existingIds = new Set((existingContent || []).map((c) => c.twitter_id));
    const newTweets = uniqueTweets.filter((t) => !existingIds.has(t.twitter_id));

    if (newTweets.length === 0) {
      // No new content, still update last_polled_at
      await supabase
        .from("projects")
        .update({ last_polled_at: new Date().toISOString() })
        .eq("id", projectId);

      return { success: true };
    }

    // 6. Score new tweets
    const scored = await scoreTweets(
      newTweets.map((t) => ({
        twitter_id: t.twitter_id,
        text: t.text,
        author_username: t.author_username,
      })),
      project.thesis,
      project.name
    );

    const scoreMap = new Map(scored.map((s) => [s.twitter_id, s]));

    // 7. Store new content
    const contentToInsert = newTweets.map((t) => ({
      project_id: projectId,
      source_type: t.source_type,
      source_identifier: t.source_identifier,
      twitter_id: t.twitter_id,
      author_username: t.author_username,
      author_display_name: t.author_display_name,
      text: t.text,
      tweet_created_at: t.tweet_created_at,
      ai_relevance_score: scoreMap.get(t.twitter_id)?.score || null,
      ai_summary: scoreMap.get(t.twitter_id)?.summary || null,
      engagement_metrics: t.engagement_metrics,
    }));

    await supabase.from("content").insert(contentToInsert);

    // 8. Fetch all recent content for memory synthesis
    const { data: recentContent } = await supabase
      .from("content")
      .select("*")
      .eq("project_id", projectId)
      .order("fetched_at", { ascending: false })
      .limit(50);

    // 9. Synthesize memory
    const memoryUpdates = await synthesizeMemory(
      project.name,
      project.thesis,
      recentContent || [],
      (currentMemory || []) as ProjectMemory[]
    );

    // 10. Upsert memory documents
    for (const update of memoryUpdates) {
      const existing = (currentMemory || []).find((m) => m.document_type === update.document_type);

      if (existing) {
        await supabase
          .from("project_memory")
          .update({
            content: update.content,
            version: existing.version + 1,
            synced_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
      } else {
        await supabase.from("project_memory").insert({
          project_id: projectId,
          document_type: update.document_type,
          content: update.content,
        });
      }
    }

    // 11. Update last_polled_at
    await supabase
      .from("projects")
      .update({ last_polled_at: new Date().toISOString() })
      .eq("id", projectId);

    return { success: true };
  } catch (error) {
    console.error("Polling error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}
```

**Step 2: Commit**

```bash
git add src/lib/polling/project-poller.ts
git commit -m "feat: add project polling service"
```

---

## Task 11: Poll API Endpoint

**Files:**
- Create: `src/app/api/projects/[id]/poll/route.ts`

**Step 1: Create poll API route**

```typescript
// src/app/api/projects/[id]/poll/route.ts
import { NextRequest, NextResponse } from "next/server";
import { pollProject } from "@/lib/polling/project-poller";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/projects/[id]/poll - Trigger manual poll
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const projectId = parseInt(id);

    if (isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const result = await pollProject(projectId);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to poll project" },
      { status: 500 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add src/app/api/projects/[id]/poll/route.ts
git commit -m "feat: add manual poll API endpoint"
```

---

## Task 12: Project List Page (Landing)

**Files:**
- Modify: `src/app/page.tsx`

**Step 1: Update landing page**

```typescript
// src/app/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Project } from "@/lib/types";

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/projects")
      .then((res) => res.json())
      .then((data) => {
        setProjects(data.projects || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHrs < 1) return "Just now";
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    return `${diffDays}d ago`;
  };

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="sticky top-0 z-10 bg-[var(--background)]/80 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Engram</h1>
          <ThemeToggle />
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-secondary)]">
            Investment intelligence tracking
          </p>
          <Link
            href="/projects/new"
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] transition-colors"
          >
            + New Project
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[var(--text-muted)]">Loading...</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-[var(--border)] rounded-xl">
            <p className="text-[var(--text-muted)] mb-4">No projects yet</p>
            <Link
              href="/projects/new"
              className="text-[var(--accent)] hover:underline"
            >
              Create your first project
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="block p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-semibold text-[var(--text-primary)]">
                      {project.name}
                    </h2>
                    <p className="text-sm text-[var(--text-muted)] mt-1 line-clamp-2">
                      {project.thesis}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      project.status === "active"
                        ? "bg-green-500/10 text-green-500"
                        : project.status === "paused"
                        ? "bg-yellow-500/10 text-yellow-500"
                        : "bg-gray-500/10 text-gray-500"
                    }`}
                  >
                    {project.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 mt-3 text-xs text-[var(--text-muted)]">
                  <span>Last polled: {formatTimeAgo(project.last_polled_at)}</span>
                  <span>Every {project.polling_interval_hours}h</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
```

**Step 2: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: add project list landing page"
```

---

## Task 13: New Project Page

**Files:**
- Create: `src/app/projects/new/page.tsx`

**Step 1: Create new project page**

```typescript
// src/app/projects/new/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [thesis, setThesis] = useState("");
  const [description, setDescription] = useState("");
  const [pollingInterval, setPollingInterval] = useState(4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          thesis,
          description: description || null,
          polling_interval_hours: pollingInterval,
        }),
      });

      const data = await res.json();

      if (data.error) {
        setError(data.error);
      } else {
        router.push(`/projects/${data.project.id}/settings`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="sticky top-0 z-10 bg-[var(--background)]/80 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              ← Back
            </Link>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              New Project
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Project Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Roblox"
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Investment Thesis *
            </label>
            <textarea
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              placeholder="e.g., Long on gaming metaverse growth. Roblox has strong network effects and expanding monetization."
              rows={3}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              required
            />
            <p className="text-xs text-[var(--text-muted)] mt-1">
              This guides AI relevance scoring. Be specific about what you're tracking.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Additional context or notes"
              rows={2}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Polling Interval
            </label>
            <select
              value={pollingInterval}
              onChange={(e) => setPollingInterval(parseInt(e.target.value))}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value={1}>Every hour</option>
              <option value={2}>Every 2 hours</option>
              <option value={4}>Every 4 hours</option>
              <option value={8}>Every 8 hours</option>
              <option value={12}>Every 12 hours</option>
              <option value={24}>Daily</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || !name || !thesis}
            className="w-full px-4 py-3 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create Project"}
          </button>
        </form>
      </div>
    </main>
  );
}
```

**Step 2: Commit**

```bash
git add src/app/projects/new/page.tsx
git commit -m "feat: add new project page"
```

---

## Task 14: Project Settings Page

**Files:**
- Create: `src/app/projects/[id]/settings/page.tsx`

**Step 1: Create settings page**

```typescript
// src/app/projects/[id]/settings/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Project, ProjectAccount } from "@/lib/types";

export default function ProjectSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [accounts, setAccounts] = useState<ProjectAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [thesis, setThesis] = useState("");
  const [description, setDescription] = useState("");
  const [pollingInterval, setPollingInterval] = useState(4);
  const [status, setStatus] = useState<string>("active");

  // Add account state
  const [newUsername, setNewUsername] = useState("");
  const [newAccountType, setNewAccountType] = useState<"subject" | "analyst">("subject");
  const [addingAccount, setAddingAccount] = useState(false);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      const data = await res.json();
      if (data.project) {
        setProject(data.project);
        setAccounts(data.accounts || []);
        setName(data.project.name);
        setThesis(data.project.thesis);
        setDescription(data.project.description || "");
        setPollingInterval(data.project.polling_interval_hours);
        setStatus(data.project.status);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          thesis,
          description: description || null,
          polling_interval_hours: pollingInterval,
          status,
        }),
      });
      await fetchProject();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) return;

    setAddingAccount(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          account_type: newAccountType,
        }),
      });
      const data = await res.json();
      if (data.error) {
        alert(data.error);
      } else {
        setNewUsername("");
        await fetchProject();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAddingAccount(false);
    }
  };

  const handleRemoveAccount = async (accountId: number) => {
    if (!confirm("Remove this account?")) return;

    try {
      await fetch(`/api/projects/${projectId}/accounts?accountId=${accountId}`, {
        method: "DELETE",
      });
      await fetchProject();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this project? This cannot be undone.")) return;

    try {
      await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
      router.push("/");
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-[var(--text-muted)]">Loading...</div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-[var(--text-muted)]">Project not found</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="sticky top-0 z-10 bg-[var(--background)]/80 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href={`/projects/${projectId}`}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              ← Back
            </Link>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              Settings
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-6 space-y-8">
        {/* Project Details */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Project Details</h2>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Thesis
            </label>
            <textarea
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              rows={3}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                Polling Interval
              </label>
              <select
                value={pollingInterval}
                onChange={(e) => setPollingInterval(parseInt(e.target.value))}
                className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
              >
                <option value={1}>Every hour</option>
                <option value={2}>Every 2 hours</option>
                <option value={4}>Every 4 hours</option>
                <option value={8}>Every 8 hours</option>
                <option value={12}>Every 12 hours</option>
                <option value={24}>Daily</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </section>

        {/* Tracked Accounts */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Tracked Accounts</h2>

          <form onSubmit={handleAddAccount} className="flex gap-2">
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value.replace(/^@/, ""))}
              placeholder="Username"
              className="flex-1 px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
            <select
              value={newAccountType}
              onChange={(e) => setNewAccountType(e.target.value as "subject" | "analyst")}
              className="px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            >
              <option value="subject">Subject</option>
              <option value="analyst">Analyst</option>
            </select>
            <button
              type="submit"
              disabled={addingAccount || !newUsername.trim()}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {addingAccount ? "..." : "Add"}
            </button>
          </form>

          {accounts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No accounts tracked yet.</p>
          ) : (
            <div className="space-y-2">
              {accounts.map((account) => (
                <div
                  key={account.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div>
                    <span className="font-medium text-[var(--text-primary)]">
                      @{account.username}
                    </span>
                    <span
                      className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                        account.account_type === "subject"
                          ? "bg-blue-500/10 text-blue-500"
                          : "bg-purple-500/10 text-purple-500"
                      }`}
                    >
                      {account.account_type}
                    </span>
                  </div>
                  <button
                    onClick={() => handleRemoveAccount(account.id)}
                    className="text-red-500 hover:text-red-400 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Danger Zone */}
        <section className="space-y-4 pt-4 border-t border-[var(--border)]">
          <h2 className="text-lg font-semibold text-red-500">Danger Zone</h2>
          <button
            onClick={handleDelete}
            className="px-4 py-2 rounded-lg border border-red-500 text-red-500 hover:bg-red-500/10"
          >
            Delete Project
          </button>
        </section>
      </div>
    </main>
  );
}
```

**Step 2: Commit**

```bash
git add src/app/projects/[id]/settings/page.tsx
git commit -m "feat: add project settings page"
```

---

## Task 15: Project Dashboard Page

**Files:**
- Create: `src/app/projects/[id]/page.tsx`

**Step 1: Create dashboard page**

```typescript
// src/app/projects/[id]/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Project, ProjectMemory, Content, MEMORY_DOCUMENT_TYPES } from "@/lib/types";

export default function ProjectDashboardPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [memory, setMemory] = useState<ProjectMemory[]>([]);
  const [content, setContent] = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);
  const [polling, setPolling] = useState(false);
  const [expandedMemory, setExpandedMemory] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [projectRes, contentRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/content?limit=30`),
      ]);

      const projectData = await projectRes.json();
      const contentData = await contentRes.json();

      if (projectData.project) {
        setProject(projectData.project);
        setMemory(projectData.memory || []);
      }
      setContent(contentData.content || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePoll = async () => {
    setPolling(true);
    try {
      await fetch(`/api/projects/${projectId}/poll`, { method: "POST" });
      await fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setPolling(false);
    }
  };

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    return `${diffDays}d ago`;
  };

  const getMemoryContent = (docType: string) => {
    return memory.find((m) => m.document_type === docType);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-[var(--text-muted)]">Loading...</div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-[var(--text-muted)]">Project not found</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="sticky top-0 z-10 bg-[var(--background)]/80 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              ← Back
            </Link>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              {project.name}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/projects/${projectId}/settings`}
              className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-sm text-[var(--text-secondary)] hover:bg-[var(--surface)]"
            >
              Settings
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Thesis */}
        <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <p className="text-[var(--text-secondary)]">{project.thesis}</p>
        </div>

        {/* Memory Cards */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">
            Intelligence
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {MEMORY_DOCUMENT_TYPES.map(({ type, label }) => {
              const doc = getMemoryContent(type);
              const isExpanded = expandedMemory === type;

              return (
                <div
                  key={type}
                  className={`rounded-xl border bg-[var(--surface)] overflow-hidden transition-all ${
                    doc
                      ? "border-[var(--border)] cursor-pointer hover:border-[var(--accent)]"
                      : "border-dashed border-[var(--border)] opacity-50"
                  } ${isExpanded ? "col-span-2 md:col-span-3" : ""}`}
                  onClick={() => doc && setExpandedMemory(isExpanded ? null : type)}
                >
                  <div className="p-3 flex items-center justify-between">
                    <span className="font-medium text-sm text-[var(--text-primary)]">
                      {label}
                    </span>
                    {doc && (
                      <span className="text-xs text-[var(--text-muted)]">
                        v{doc.version}
                      </span>
                    )}
                  </div>
                  {isExpanded && doc && (
                    <div className="px-3 pb-3 border-t border-[var(--border)]">
                      <div className="pt-3 text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                        {doc.content}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Content Feed */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Recent Activity
            </h2>
            <button
              onClick={handlePoll}
              disabled={polling}
              className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {polling ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {content.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-[var(--border)] rounded-xl">
              <p className="text-[var(--text-muted)]">No content yet</p>
              <button
                onClick={handlePoll}
                disabled={polling}
                className="mt-2 text-[var(--accent)] hover:underline text-sm"
              >
                Run first poll
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {content.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-[var(--text-primary)]">
                          @{item.author_username}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatTimeAgo(item.tweet_created_at)}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-xs rounded ${
                            item.source_type === "account"
                              ? "bg-blue-500/10 text-blue-500"
                              : "bg-green-500/10 text-green-500"
                          }`}
                        >
                          {item.source_type}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                        {item.text}
                      </p>
                      {item.ai_summary && (
                        <p className="mt-2 text-xs text-[var(--accent)]">
                          AI: {item.ai_summary}
                        </p>
                      )}
                    </div>
                    {item.ai_relevance_score !== null && (
                      <div
                        className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                          item.ai_relevance_score >= 80
                            ? "bg-green-500/20 text-green-500"
                            : item.ai_relevance_score >= 60
                            ? "bg-yellow-500/20 text-yellow-500"
                            : item.ai_relevance_score >= 40
                            ? "bg-orange-500/20 text-orange-500"
                            : "bg-gray-500/20 text-gray-500"
                        }`}
                      >
                        {item.ai_relevance_score}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
```

**Step 2: Commit**

```bash
git add src/app/projects/[id]/page.tsx
git commit -m "feat: add project dashboard page"
```

---

## Task 16: Update Environment and Push

**Files:**
- Modify: `c:\Vibe coded\Engram\.env.local`
- Modify: `c:\Vibe coded\Engram\.env.example`

**Step 1: Update .env.example with new variables**

```
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
ANTHROPIC_API_KEY=your-anthropic-api-key
RAPIDAPI_KEY=your-rapidapi-key
```

**Step 2: Add environment variables to Vercel**

In Vercel dashboard, add:
- `ANTHROPIC_API_KEY`
- `RAPIDAPI_KEY`

**Step 3: Push to GitHub**

```bash
cd "c:/Vibe coded/Engram"
git push origin master
```

---

## Verification Checklist

- [ ] Database tables created in Supabase
- [ ] `npm run dev` starts without errors
- [ ] Can create a new project at `/projects/new`
- [ ] Can add accounts in project settings
- [ ] Can trigger manual poll and see content
- [ ] Memory documents populate after polling
- [ ] Content shows with relevance scores
- [ ] Deployed to Vercel and working

---

## Future Tasks (Out of Scope)

- Set up pg_cron for automatic polling
- Add content pagination/infinite scroll
- Add memory document history viewing
- Cross-project dashboard view
