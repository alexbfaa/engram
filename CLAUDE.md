# Engram - Project Overview

## Quick Start

```bash
npm install          # Install dependencies
npm run dev          # Start dev server on localhost:3000
npm run build        # Production build
npm run start        # Start production server
```

## Purpose

Engram is a persistent intelligence gathering system that builds knowledge about Twitter accounts, topics, and investments over time. It archives content and uses AI to extract insights into structured memory documents.

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 16 (App Router) |
| Hosting | Vercel |
| Database | Supabase Postgres |
| DB Client | Supabase JS (no ORM) |
| Scheduling | Supabase pg_cron |
| Styling | Tailwind CSS |
| AI | Claude API |

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=<supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
```

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Landing page
├── components/            # React components
└── lib/
    └── supabase/          # Supabase client setup
```

## Database

Tables are managed in Supabase dashboard. No ORM migrations - edit tables directly in the SQL editor.

Current tables:
- `health_check` - Connectivity test table

## Key Principles

- **Simplicity First**: Make every change as simple as possible
- **No ORM**: Use Supabase JS client directly, manage schema in dashboard
- **Periodic Intelligence**: Not real-time monitoring, scheduled updates
