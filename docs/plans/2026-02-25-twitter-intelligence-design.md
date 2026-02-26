# Twitter Intelligence Feature Design

**Date:** 2026-02-25
**Status:** Approved

## Overview

Engram is an investment intelligence system that monitors Twitter to track developments affecting investment theses. It archives content from tracked accounts, runs AI-driven searches, and maintains memory documents that evolve over time.

## Core Concept

**Projects** are the organizing entity - one per investment (e.g., "Roblox", "Solana", "OpenAI"). Each project has:
- A thesis statement (the investment rationale)
- Tracked Twitter accounts (the subject itself + analysts who cover it)
- AI-generated memory documents that summarize the intelligence
- A feed of relevant content scored by the AI

## Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Architecture | Project-first | Investment is the unit of analysis, not individual accounts |
| Data fetching | RapidAPI TwttrAPI | Proven approach from News Watcher |
| Search keywords | AI-generated on the fly | Agent decides what to search based on thesis + open questions |
| Update frequency | Configurable per project | Default every few hours, hot projects can update more often |
| Primary UX | Dashboard check-ins | Browse what's new, read AI summaries |
| Memory model | Probabilistic | Open questions track shifting odds, not tasks to resolve |

## Data Model

### projects
```
id                      serial primary key
name                    text not null
description             text
thesis                  text not null (investment thesis - AI uses for relevance)
polling_interval_hours  integer default 4
status                  text default 'active' (active/paused/archived)
created_at              timestamp
updated_at              timestamp
```

### project_accounts
```
id              serial primary key
project_id      integer references projects(id) on delete cascade
username        text not null (Twitter handle without @)
account_type    text not null (subject/analyst)
display_name    text
bio_snapshot    text
created_at      timestamp
```

### content
```
id                  serial primary key
project_id          integer references projects(id) on delete cascade
source_type         text not null (account/search)
source_identifier   text not null (username or search query)
twitter_id          text not null unique
author_username     text not null
author_display_name text
text                text not null
tweet_created_at    timestamp
fetched_at          timestamp
ai_relevance_score  integer (0-100)
ai_summary          text (one-liner)
engagement_metrics  jsonb
```

### project_memory
```
id              serial primary key
project_id      integer references projects(id) on delete cascade
document_type   text not null
content         text not null (markdown)
version         integer default 1
synced_at       timestamp

unique(project_id, document_type)
```

**Memory document types:**
1. `thesis_status` - Is the thesis still valid? What's changed?
2. `key_developments` - Major news, announcements, events
3. `sentiment` - Market/social sentiment trends
4. `risks` - Emerging risks to the thesis
5. `opportunities` - Potential catalysts or upside
6. `open_questions` - Ongoing uncertainties to monitor (for user AND agent)

## Core Flows

### Adding a Project
1. User creates project with name + thesis
2. User adds accounts to track (subject and/or analyst types)
3. Project starts polling on schedule

### Polling Cycle (every N hours)
1. **Fetch** - Get recent tweets from all tracked accounts via RapidAPI
2. **Score** - AI rates each tweet's relevance to thesis (0-100)
3. **Investigate** - AI reads open questions + thesis, generates search queries, fetches results
4. **Synthesize** - AI updates memory documents based on new content
5. **Store** - Save content and updated memory to database

### AI Relevance Scoring
A tweet scores high if it:
- Directly affects the thesis (earnings, product launches, leadership changes)
- Signals sentiment shifts (major influencer turning bearish/bullish)
- Reveals new information
- Indicates a risk or opportunity materializing

A tweet scores low if it:
- Is routine noise (daily engagement posts, memes)
- Is off-topic for the thesis
- Repeats known information

### Open Questions Behavior
- Questions represent ongoing uncertainties, not tasks to resolve
- Agent looks for new evidence that shifts probabilities
- Surfaces relevant findings in feed
- Questions stay open until manually resolved or irrelevant
- Serves both user (things to watch) and agent (guides searches)

## UI Structure

### Pages
```
/                       → Project list (landing)
/projects/new           → Create project form
/projects/[id]          → Project dashboard (main view)
/projects/[id]/settings → Edit project, manage accounts
```

### Project Dashboard Layout
```
┌─────────────────────────────────────────────────────┐
│ ← Back    Project Name                   [Settings] │
│ Thesis statement here                               │
├─────────────────────────────────────────────────────┤
│ [Thesis Status] [Key Dev] [Sentiment]               │
│ [Risks] [Opportunities] [Open Questions]            │
│ (expandable memory cards)                           │
├─────────────────────────────────────────────────────┤
│ Recent Activity                    [Filter] [Refresh]│
├─────────────────────────────────────────────────────┤
│ @account · time                         Score: XX   │
│ Tweet text...                                       │
│ AI: One-line summary of relevance                   │
├─────────────────────────────────────────────────────┤
│ (more content items...)                             │
└─────────────────────────────────────────────────────┘
```

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=<supabase-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
ANTHROPIC_API_KEY=<claude-api-key>
RAPIDAPI_KEY=<rapidapi-key>
```

## Out of Scope (for now)

- Real-time alerts/notifications
- Multiple views per project
- Cross-project analysis
- Non-Twitter sources (RSS, GitHub, etc.)
- User authentication (single-user app)

## Next Steps

1. Create database tables in Supabase
2. Build project CRUD (API + UI)
3. Build account management (add/remove per project)
4. Integrate RapidAPI for tweet fetching
5. Build AI scoring and memory generation
6. Set up pg_cron for periodic polling
7. Build project dashboard UI
