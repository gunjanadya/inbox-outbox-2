# Inbox/Outbox

A minimal, AI-assisted action inbox for capturing links fast and surfacing time-sensitive items when they matter.

## Try the App

- **Live App:** [Open Inbox/Outbox](https://inbox-outbox-2.vercel.app/) 
- **Install on iPhone (PWA):** Open the live link in Safari → **Share** → **Add to Home Screen**.

## About

I built Inbox/Outbox because I needed a better system of keeping track of the links I collect to act on later than just texting them to myself. More sophisticated platforms for building a second brain exist, but I don't need a sophisticated platform. I need something as simple as possible that reduces my mental load and lets me focus on the meaningful, not the mundane.

If you're playing around with Inbox/Outbox and have feedback for improvement, I'd love to hear! Feel free to reach out on [LinkedIn](https://www.linkedin.com/in/gunjanadya/) or open an issue in this repository.


## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide icons, PWA (`manifest.webmanifest` + service worker)
- **Backend & Auth:** Supabase Auth, Supabase PostgreSQL (Row Level Security + RPCs), Supabase Edge Functions (Deno + `@supabase/server`)
- **AI:** Anthropic Claude API via `@anthropic-ai/sdk` (default `claude-haiku-5-5`, configurable via `CLAUDE_MODEL` secret; key in `ANTHROPIC_API_KEY` secret)
- **AI fallback:** Google Gemini API (`GEMINI_API_KEY`, optional `GEMINI_MODEL`, default `gemini-flash-latest`), used only when Claude returns a rate limit (429), overload (529) or is out of credits (402, or a 400 "credit balance too low")
- **Page rendering fallback:** Tavily Extract API (advanced depth) for pages the direct fetch can't read, such as TikTok and Facebook (key in `TAVILY_API_KEY` secret; skipped if unset)
- **Hosting:** Vercel (frontend) + Supabase (database & Edge Functions)

## Architecture Overview

```text
React/Vite PWA (Vercel)
  ├── Supabase Auth (email/password)
  ├── Supabase Postgres (RLS per user_id)
  │     ├── user_profiles
  │     ├── topics (user-defined + permanent 'Uncategorized')
  │     └── artifacts (url, metadata, action_item, deadline, status, ai_status)
  └── Supabase Edge Function: process-artifact
        ├── html.ts   → extracts title, favicon, meta/JSON-LD, text (no LLM)
        ├── tavily.ts → renders near-empty (JavaScript-built) pages via Tavily
        ├── classifier.ts → Claude classifies topic, confidence, action item, dates
        ├── gemini.ts → same classification via Gemini, only if Claude is rate-limited or out of credits
        └── rules.ts  → enforces low-confidence fallback & 2-day/14-day date rules
```

## Project Structure

```text
├── index.html
├── public/                              # PWA manifest, service worker, favicons, icons
├── src/
│   ├── App.tsx                          # Auth/onboarding gate, navigation, pancake menu
│   ├── components/
│   │   ├── AboutView.tsx
│   │   ├── ArchiveView.tsx
│   │   ├── ArtifactCard.tsx
│   │   ├── AuthScreen.tsx
│   │   ├── CaptureLanding.tsx
│   │   ├── EditArtifactModal.tsx
│   │   ├── InboxOverview.tsx
│   │   ├── OnboardingTopicsScreen.tsx
│   │   └── TopicManager.tsx
│   └── lib/
│       ├── dates.ts                     # 3-calendar-day local window & datetime helpers
│       ├── supabase.ts                  # Supabase browser client
│       ├── theme.ts                     # OS-aware dark/light theme persistence
│       └── url.ts                       # URL validation & tracking-param normalization
├── supabase/
│   ├── migrations/                      # Schema, RLS policies, triggers, and RPCs
│   └── functions/process-artifact/      # Async link metadata + Claude Edge Function
├── project_brief.md                     # Product brief and decisions log
└── vercel.json                          # SPA rewrite and PWA cache headers
```

