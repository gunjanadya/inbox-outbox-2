# Inbox/Outbox

A minimal, AI-assisted action inbox for capturing notes fast (a link, a thought, or both) and surfacing time-sensitive items when they matter.

## Try the App

- **Live App:** [Open Inbox/Outbox](https://inbox-outbox-2.vercel.app/) 
- **Install on iPhone (PWA):** Open the live link in Safari → **Share** → **Add to Home Screen**.

## About

I built Inbox/Outbox because I needed a better system of keeping track of the notes I collect to act on later than just texting them to myself. More sophisticated platforms for building a second brain exist, but I don't need a sophisticated platform. I need something as simple as possible that reduces my mental load and lets me focus on the meaningful, not the mundane.

If you're playing around with Inbox/Outbox and have feedback for improvement, I'd love to hear! Feel free to reach out on [LinkedIn](https://www.linkedin.com/in/gunjanadya/) or open an issue in this repository.


## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide icons, PWA (`manifest.webmanifest` + service worker)
- **Backend & Auth:** Supabase Auth, Supabase PostgreSQL (Row Level Security + RPCs), Supabase Edge Functions (Deno + `@supabase/server`)
- **AI:** Anthropic Claude API via `@anthropic-ai/sdk` (default `claude-haiku-5-5`, configurable via `CLAUDE_MODEL` secret; key in `ANTHROPIC_API_KEY` secret)
- **AI fallback:** Google Gemini API (`GEMINI_API_KEY`, optional `GEMINI_MODEL`, default `gemini-flash-latest`), used only when Claude returns a rate limit (429), overload (529) or is out of credits (402, or a 400 "credit balance too low")
- **Page rendering fallback:** Tavily Extract API (advanced depth) for pages the direct fetch can't read, such as TikTok and Facebook (key in `TAVILY_API_KEY` secret; skipped if unset)
- **Hosting:** Vercel (frontend) + Supabase (database & Edge Functions)
- **Problem reports:** optional `VITE_SUPPORT_EMAIL` (in `.env.local` and Vercel) sets where the "Report the Problem" email link goes; the link is hidden when it's unset

## Architecture Overview

```text
React/Vite PWA (Vercel)
  ├── Supabase Auth (email/password)
  ├── Supabase Postgres (RLS per user_id)
  │     ├── user_profiles
  │     ├── topics (user-defined + permanent 'Uncategorized')
  │     └── artifacts (optional url, note, title, action_item, due date, status, ai_status)
  └── Supabase Edge Function: process-artifact
        ├── html.ts   → extracts title, favicon, meta/JSON-LD, text (no LLM; skipped for text-only notes)
        ├── tavily.ts → renders near-empty (JavaScript-built) pages via Tavily
        ├── classifier.ts → Claude writes a title and action item, picks topic + confidence, finds dates
        ├── gemini.ts → same classification via Gemini, only if Claude is rate-limited or out of credits
        └── rules.ts  → low-confidence best guess, 2-day/14-day date rules, due dates at 23:59:59 local
```

## Capture Pipeline

What happens after **Send to inbox**: the note is saved right away (so nothing is lost), then sorted in the background and the card updates in place.

```mermaid
flowchart TD
    A["Send to inbox"] --> B["Split text (url.ts)<br/>first link = URL, rest = note"]
    B -->|empty| X1["'Type a note or paste a link'"]
    B -->|has a link| C{"Same link already active?"}
    B -->|text only| D
    C -->|yes| X2["Duplicate warning<br/>Save anyway / Cancel"]
    X2 -->|Save anyway| D
    C -->|no| D["Insert row in artifacts<br/>Uncategorized, active, AI pending"]
    D -->|fails| X3["'Failed to save note'<br/>+ Report the Problem"]
    D -->|saved| E["Card appears in Uncategorized"]

    E --> F["Edge Function: process-artifact<br/>(item id + timezone)"]
    F --> G{"Has a link?"}
    G -->|yes| H["html.ts: title, icon, meta,<br/>JSON-LD, main text"]
    H --> I{"Under 300 chars of text?"}
    I -->|yes| J["Tavily renders the page"]
    I -->|no| K
    J --> K
    G -->|no, text only| K["Claude Haiku 5.5<br/>title, kind, action item, topic,<br/>confidence, due date"]
    K -->|rate limit / overloaded /<br/>out of credits| L["Gemini, same prompt"]
    K --> M
    L --> M["rules.ts<br/>topic: file, best guess, or Uncategorized<br/>due date: 14-day jobs, 2-day minimum,<br/>23:59:59 local"]
    K -->|can't parse| X4["Red banner + Retry"]
    L -->|also unavailable| X5["Yellow 'Rate limit reached' + Retry"]
    M --> N["Update row; card refreshes<br/>and moves to its topic"]

    N -.-> O["On every app load: past-due<br/>active items expire to Archive"]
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
│   │   ├── PastDeadlineModal.tsx        # "Due in the past" popup for Make Active
│   │   ├── SearchBox.tsx
│   │   ├── SearchResults.tsx
│   │   └── TopicManager.tsx
│   └── lib/
│       ├── artifact.ts                  # Display title for a note (title, link, or first line)
│       ├── dates.ts                     # 3-calendar-day window & date-only due date helpers
│       ├── supabase.ts                  # Supabase browser client
│       ├── theme.ts                     # OS-aware dark/light theme persistence
│       ├── report.ts                    # "Report the Problem" email draft
│       └── url.ts                       # Splits capture text into first link + note; URL normalization
├── supabase/
│   ├── migrations/                      # Schema, RLS policies, triggers, and RPCs
│   └── functions/process-artifact/      # Async page reading + Claude Edge Function
├── project_brief.md                     # Product brief and decisions log
└── vercel.json                          # SPA rewrite and PWA cache headers
```

