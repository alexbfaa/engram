# Engram Scaffold Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create a working Next.js + Supabase scaffold that deploys to Vercel with a health check endpoint.

**Architecture:** Next.js 14 App Router with Supabase JS client for database access. No ORM - direct Supabase queries. Tailwind for styling with dark mode support.

**Tech Stack:** Next.js 14, Supabase (Postgres + JS client), Tailwind CSS, TypeScript, Vercel

---

## Prerequisites (Manual Steps)

Before starting implementation, the user must:

1. **Create Supabase project** at https://supabase.com/dashboard
2. **Get credentials** from Project Settings > API:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **Create health_check table** in Supabase SQL Editor:
   ```sql
   create table health_check (
     id serial primary key,
     checked_at timestamp default now()
   );
   ```

---

### Task 1: Initialize Next.js Project

**Files:**
- Create: `c:\Vibe coded\Engram\package.json`
- Create: `c:\Vibe coded\Engram\tsconfig.json`
- Create: `c:\Vibe coded\Engram\next.config.ts`
- Create: `c:\Vibe coded\Engram\tailwind.config.ts`
- Create: `c:\Vibe coded\Engram\postcss.config.mjs`
- Create: `c:\Vibe coded\Engram\src\app\globals.css`

**Step 1: Create package.json**

```json
{
  "name": "engram",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "next": "14.2.5",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.38",
    "tailwindcss": "^3.4.4",
    "typescript": "^5.4.5"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

**Step 3: Create next.config.ts**

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

**Step 4: Create tailwind.config.ts**

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
```

**Step 5: Create postcss.config.mjs**

```javascript
/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
```

**Step 6: Create src/app/globals.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --background: #ffffff;
  --foreground: #171717;
  --surface: #f5f5f5;
  --surface-elevated: #ffffff;
  --border: #e5e5e5;
  --text-primary: #171717;
  --text-secondary: #525252;
  --text-muted: #a3a3a3;
  --accent: #3b82f6;
  --accent-hover: #2563eb;
}

.dark {
  --background: #0a0a0a;
  --foreground: #ededed;
  --surface: #171717;
  --surface-elevated: #262626;
  --border: #262626;
  --text-primary: #ededed;
  --text-secondary: #a3a3a3;
  --text-muted: #525252;
  --accent: #3b82f6;
  --accent-hover: #60a5fa;
}

body {
  background: var(--background);
  color: var(--foreground);
}
```

**Step 7: Run npm install**

Run: `cd "c:/Vibe coded/Engram" && npm install`
Expected: Dependencies installed successfully

**Step 8: Commit**

```bash
cd "c:/Vibe coded/Engram"
git add -A
git commit -m "chore: initialize Next.js project with Tailwind"
```

---

### Task 2: Create Supabase Client

**Files:**
- Create: `c:\Vibe coded\Engram\src\lib\supabase\client.ts`
- Create: `c:\Vibe coded\Engram\src\lib\supabase\server.ts`
- Create: `c:\Vibe coded\Engram\.env.local`
- Create: `c:\Vibe coded\Engram\.env.example`
- Create: `c:\Vibe coded\Engram\.gitignore`

**Step 1: Create .gitignore**

```
# dependencies
/node_modules
/.pnp
.pnp.js

# testing
/coverage

# next.js
/.next/
/out/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*

# local env files
.env*.local

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts
```

**Step 2: Create .env.example**

```
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

**Step 3: Create .env.local (user fills in values)**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

**Step 4: Create src/lib/supabase/client.ts**

```typescript
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

**Step 5: Create src/lib/supabase/server.ts**

```typescript
import { createClient } from "@supabase/supabase-js";

export function createServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createClient(supabaseUrl, supabaseAnonKey);
}
```

**Step 6: Commit**

```bash
cd "c:/Vibe coded/Engram"
git add -A
git commit -m "feat: add Supabase client configuration"
```

---

### Task 3: Create Root Layout and Landing Page

**Files:**
- Create: `c:\Vibe coded\Engram\src\app\layout.tsx`
- Create: `c:\Vibe coded\Engram\src\app\page.tsx`

**Step 1: Create src/app/layout.tsx**

```typescript
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Engram",
  description: "Persistent intelligence gathering system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
```

**Step 2: Create src/app/page.tsx**

```typescript
export default function Home() {
  return (
    <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-[var(--text-primary)] mb-4">
          Engram
        </h1>
        <p className="text-[var(--text-secondary)] mb-8">
          Persistent intelligence gathering system
        </p>
        <div className="text-sm text-[var(--text-muted)]">
          Scaffold deployed successfully
        </div>
      </div>
    </main>
  );
}
```

**Step 3: Run dev server to verify**

Run: `cd "c:/Vibe coded/Engram" && npm run dev`
Expected: Server starts on http://localhost:3000, page shows "Engram" heading

**Step 4: Commit**

```bash
cd "c:/Vibe coded/Engram"
git add -A
git commit -m "feat: add root layout and landing page"
```

---

### Task 4: Create ThemeToggle Component

**Files:**
- Create: `c:\Vibe coded\Engram\src\components\ThemeToggle.tsx`
- Modify: `c:\Vibe coded\Engram\src\app\layout.tsx`
- Modify: `c:\Vibe coded\Engram\src\app\page.tsx`

**Step 1: Create src/components/ThemeToggle.tsx**

```typescript
"use client";

import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const shouldBeDark = stored === "dark" || (!stored && prefersDark);
    setIsDark(shouldBeDark);
    document.documentElement.classList.toggle("dark", shouldBeDark);
  }, []);

  const toggle = () => {
    const newValue = !isDark;
    setIsDark(newValue);
    localStorage.setItem("theme", newValue ? "dark" : "light");
    document.documentElement.classList.toggle("dark", newValue);
  };

  if (!mounted) {
    return (
      <button className="w-10 h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)]" />
    );
  }

  return (
    <button
      onClick={toggle}
      className="w-10 h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-elevated)] transition-colors flex items-center justify-center"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <svg className="w-5 h-5 text-[var(--text-secondary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="w-5 h-5 text-[var(--text-secondary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  );
}
```

**Step 2: Update src/app/page.tsx to include ThemeToggle**

```typescript
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Home() {
  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="fixed top-0 right-0 p-4">
        <ThemeToggle />
      </header>
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-[var(--text-primary)] mb-4">
            Engram
          </h1>
          <p className="text-[var(--text-secondary)] mb-8">
            Persistent intelligence gathering system
          </p>
          <div className="text-sm text-[var(--text-muted)]">
            Scaffold deployed successfully
          </div>
        </div>
      </div>
    </main>
  );
}
```

**Step 3: Verify dark mode toggle works**

Run: `cd "c:/Vibe coded/Engram" && npm run dev`
Expected: Click toggle switches between light and dark themes

**Step 4: Commit**

```bash
cd "c:/Vibe coded/Engram"
git add -A
git commit -m "feat: add dark mode toggle"
```

---

### Task 5: Create Health Check API Endpoint

**Files:**
- Create: `c:\Vibe coded\Engram\src\app\api\health\route.ts`

**Step 1: Create src/app/api/health/route.ts**

```typescript
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = createServerClient();

    // Test database connectivity by inserting and reading from health_check
    const { error: insertError } = await supabase
      .from("health_check")
      .insert({ checked_at: new Date().toISOString() });

    if (insertError) {
      console.error("Health check insert error:", insertError);
      return NextResponse.json(
        { status: "error", db: "disconnected", error: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ status: "ok", db: "connected" });
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
```

**Step 2: Verify health endpoint works**

First, ensure `.env.local` has valid Supabase credentials and the `health_check` table exists.

Run: `cd "c:/Vibe coded/Engram" && npm run dev`
Then visit: http://localhost:3000/api/health
Expected: `{ "status": "ok", "db": "connected" }`

**Step 3: Commit**

```bash
cd "c:/Vibe coded/Engram"
git add -A
git commit -m "feat: add health check API endpoint"
```

---

### Task 6: Create CLAUDE.md Project Configuration

**Files:**
- Create: `c:\Vibe coded\Engram\CLAUDE.md`

**Step 1: Create CLAUDE.md**

```markdown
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
| Framework | Next.js 14 (App Router) |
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
```

**Step 2: Commit**

```bash
cd "c:/Vibe coded/Engram"
git add -A
git commit -m "docs: add CLAUDE.md project configuration"
```

---

### Task 7: Deploy to Vercel

**Step 1: Create GitHub repository**

Go to https://github.com/new and create a repository named `engram`

**Step 2: Push to GitHub**

```bash
cd "c:/Vibe coded/Engram"
git remote add origin https://github.com/<your-username>/engram.git
git branch -M main
git push -u origin main
```

**Step 3: Deploy to Vercel**

1. Go to https://vercel.com/new
2. Import the `engram` repository
3. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click Deploy

**Step 4: Verify deployment**

Visit: `https://engram-<your-vercel-suffix>.vercel.app`
Expected: Landing page shows "Engram" heading

Visit: `https://engram-<your-vercel-suffix>.vercel.app/api/health`
Expected: `{ "status": "ok", "db": "connected" }`

---

## Verification Checklist

- [ ] `npm run dev` starts locally without errors
- [ ] Landing page renders with "Engram" branding
- [ ] Dark/light mode toggle works
- [ ] `/api/health` returns `{ status: "ok", db: "connected" }`
- [ ] Project deploys to Vercel successfully
- [ ] Deployed health check endpoint works

---

## Next Steps

After scaffold is verified, create implementation plan for:
1. Account management (add/remove tracked Twitter accounts)
2. Content archiving (fetch and store tweets via RapidAPI)
3. Memory system (AI-generated summaries per account)
