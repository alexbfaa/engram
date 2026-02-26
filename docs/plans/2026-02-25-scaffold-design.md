# Engram Scaffold Design

**Date:** 2026-02-25
**Status:** Approved

## Overview

Engram is a persistent intelligence gathering system that builds knowledge about Twitter accounts, topics, and investments over time. This document covers the initial scaffold to validate the tech stack before building features.

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Name | Engram | Evokes memory/knowledge accumulation |
| Framework | Next.js 14 (App Router) | Modern React, great Vercel integration |
| Hosting | Vercel | Native Next.js support, simple deploys |
| Database | Supabase Postgres | Managed Postgres with good DX |
| DB Client | Supabase JS | No ORM complexity, auto-generated types |
| Scheduling | Supabase pg_cron | Native cron for periodic tasks |
| Styling | Tailwind CSS | Rapid UI development |
| AI | Claude API | Intelligence extraction and summarization |

## Initial Scope

Twitter intelligence only:
- Track Twitter accounts
- Archive tweets, replies, mentions
- Build memory documents (profile, strategy, relationships, etc.)

Future expansion (out of scope for now):
- RSS feeds
- GitHub activity
- Other social platforms

## Scaffold Structure

```
Engram/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Landing/dashboard
│   │   ├── layout.tsx            # Root layout with providers
│   │   └── api/
│   │       └── health/route.ts   # Health check endpoint
│   ├── lib/
│   │   └── supabase/
│   │       ├── client.ts         # Browser client
│   │       └── server.ts         # Server client
│   └── components/
│       └── ThemeToggle.tsx       # Dark/light mode
├── public/
├── .env.local                    # SUPABASE_URL, SUPABASE_ANON_KEY
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.ts
```

## Database Schema (Scaffold)

Minimal table to validate connectivity:

```sql
create table health_check (
  id serial primary key,
  checked_at timestamp default now()
);
```

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=<supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
```

## Verification Criteria

The scaffold is complete when:

1. `npm run dev` starts locally without errors
2. Landing page renders with "Engram" branding
3. Dark/light mode toggle works
4. `/api/health` returns `{ status: "ok", db: "connected" }`
5. Project deploys to Vercel successfully
6. Deployed health check endpoint works

## Next Steps

After scaffold is verified:
1. Create implementation plan for Twitter intelligence feature
2. Build account management (add/remove tracked accounts)
3. Build content archiving (fetch and store tweets)
4. Build memory system (AI-generated summaries)
