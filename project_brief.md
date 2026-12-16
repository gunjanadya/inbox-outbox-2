## 1. The problem

I constantly come across social posts, news articles, event flyers, job postings, and apartment listings that I want to act on. Usually I can't act in the moment, so I currently text myself artifacts (links, photos, and notes), but forget about them before I can act on them. This is usually because I forget to reopen the text chain to find them, or because the artifacts get buried behind newer messages in the text thread. If AI handled the organizing, I could spend my time on the part that matters: acting on these artifacts.

The most important aspect of this app is that the capture process must be frictionless. Every added bit of complexity makes it less likely that I will actually use the app rather than simply texting myself. Beyond this, I have two requirements for how the app handles captured artifacts.

Firstly, I need my artifacts organized. Right now, artifacts for many different kinds of topics and ideas are all mixed together, so when I go looking for a specific artifact, it's hard to find and easy for me to get distracted by other artifacts. For example, I might capture several job postings over the course of a few days and sit down to apply for them all at once. I want to see all the active job postings I've captured, and I don't want to have to dig for them through unrelated artifacts. Another example is a blog post or craft project idea, which may bring together several research artifacts. When I want to dedicate time to writing or crafting, I want to see only the artifacts relevant to those ideas, so I do not get distracted by unrelated ones.

Secondly, many of these action items are time-bound, such as RSVPing to an event I want to attend. These time-sensitive action items should be brought to my attention.

Success will look like more of my captured artifacts ending up in status completed and fewer expired or redundant.

## 2. What the app does

An "action inbox" with three jobs:

1. **Capture** an artifact with as little effort as possible.
2. **Organize** each artifact automatically: figure out what it is, when it is relevant, and which idea it belongs to.
3. **Resurface** artifacts at the right moment, in a form that makes acting on them easy.

## 3. Guiding principles (in priority order)

1. **Frictionless capture is the top priority.** Capturing an artifact should take as few taps/clicks as possible (ideally fewer than 5, per FR-1), with no required fields, no categorizing, no decisions. If a design choice adds friction to capture, it needs a very strong justification.
2. **The unit of value is artifacts being completed, not captured.** The app succeeds when I complete artifacts, not when I've captured artifacts. Every artifact should be categorized by topic accurately, and surfaced at the right time if it is time bound.
3. **AI does the filing; I do the deciding.** AI proposes an artifact's type and its deadline, and any topic it belongs to. I can override cheaply, but I should rarely have to.
4. **Reminders must earn their interruption.** Timing should be driven by the action item (event dates, application deadlines, how perishable the artifact is) and by my actual capacity, not a generic daily nag.
5. **Capture should never fail silently.** If an artifact is captured, I should be able to trust it landed.

## 3a. Artifact types to support (initially)

- URLs (articles, social media posts, job postings, apartment listings)

## 3b. Functional requirements

*What Inbox/Outbox must let me do. Numbered so later sessions can reference them (e.g. “FR-3”). Each one describes an outcome, not an implementation.*

- **FR-1 Capture.** I can capture an artifact in as few clicks as possible, ideally fewer than 5.
- **FR-2 Upcoming time-sensitive action items.** I can easily view all upcoming time-sensitive artifacts.
- **FR-3 Topic view.** I can view all artifacts relating to a particular topic without seeing any unrelated artifacts.
- **FR-4 Status.** I can inactivate an artifact by setting its status to completed, expired, or redundant.
- **FR-5 Automatic topic sorting.** All artifacts are automatically sorted into topics, and I can manually correct the categorization of any item.
- **FR-6 Login.** The MVP includes a login screen, and users' credentials are stored so they can log back in.
- **FR-7 Privacy between users.** Users only see their own items.

## 3c. Technical requirements

*Constraints on how Inbox/Outbox is built and run.*

- **TR-1 Low cost.** This is a personal project with an extremely limited budget, so the cost to build and maintain it must be kept low. Hard ceiling: $50/month. Target: $15/month.
- **TR-2 Multiple users.** The MVP supports multiple users, each with their own login. I anticipate fewer than 10, so scale is not a major concern.
- **TR-3 Platform.** Built first as a PWA, with a plan to scale to a native iPhone app later.

## 4. Core behaviors

**Capture**

- Landing page is the primary capture surface for MVP (share sheet / browser action deferred post-MVP).
- Accepts a URL with zero required metadata; a second text box allows an optional note. Non-URL submissions are rejected with validation.

**Organize (AI)**

- Extract what the artifact is and what it's asking of me.
- Infer the likely action item (e.g. apply, RSVP, add to calendar, reach out, build, write, read, buy, follow up). Propose a concrete action item in one sentence. Include this in the card that displays the artifact in the UI.
- Extract hard dates and deadlines for each action item when present (event time, application close date). Not every artifact will have one. Deadlines for job postings are 2 weeks after the posting went up (or `capture_date + 14 days` if no posting date is visible). Deadlines will be at minimum 2 days after the date of capture (this rule supersedes all others: events, job postings, and all other artifacts with a deadline earlier than 2 days after capture are set to 2 days after capture).
- Sort every item into a topic automatically, with manual correction available (FR-5).
- Place low-confidence topic categorizations into the `Uncategorized` topic rather than guessing (only medium- to high-confidence classifications are assigned to user-defined topics).

**Resurface**

- A view of all time-sensitive artifacts with a deadline within the next 3 days, easy to reach (FR-2).
- A focused view: when I sit down to work on one topic, I see only the relevant artifacts with nothing unrelated mixed in (FR-3).
- Expired artifacts (a past event, a closed job posting) are marked expired automatically (FR-4), not left to clutter.

**Act**

- The AI infers one-step action item examples for the user (e.g. open the application, add the event to my calendar, start a draft, create a project stub); for MVP, the app does not execute external integrations—it displays the link, proposed action item, and status controls.
- Easy outcomes for every item: set its status to completed, expired, or redundant (FR-4).

## 5. Non-goals (for now)

- Not a general notes app, knowledge base, or read-later archive.
- Not a social or collaborative tool.
- No manual folder/tag management as a core workflow (correcting the AI's topic sorting, FR-5, is the exception).

## 6. How I want to work with Claude

- **Claude writes the code; I make the design and architecture calls.** Before implementing anything that involves a meaningful design or architecture choice, summarize the options and tradeoffs briefly and ask me.
- Keep capture friction in mind as a standing constraint: flag any proposal that adds steps or required input to the capture path.
- Treat cost as a standing constraint (TR-1): flag any proposal that adds ongoing cost (hosting, AI usage, notifications, and so on) and offer a lower-cost option where one exists.
- Prefer the simplest thing that works, and build in small, testable increments so I can react to something real early.
- Be explicit about assumptions and note what you did not verify.
- At the end of a session, summarize what was built, what decisions were made, and what's open, so I can fold it into the next session's brief.

## 8. Decisions log

*(Fill in as we go. Add each decision with a one-line rationale, and paste this section back into future sessions.)*

- Tech stack: React + TypeScript + Vite PWA + Tailwind CSS (hosted on Vercel) + Supabase Edge Functions.
- Accounts & Auth (FR-6, TR-2): Supabase Auth with open self-signup (no allowlist) and email confirmation disabled for MVP; stored credentials for multiple users (<10 expected).
- Database & storage (FR-7, TR-1): Supabase PostgreSQL (Free Tier $0/month; Pro $25/month if needed to avoid 7-day inactivity pause) enforcing per-user isolation via Row Level Security (`auth.uid()`).
- Free-tier acceptance (TR-1): starting on Vercel and Supabase Free Tiers; AI calls are billed per token on the Anthropic API (Claude Haiku 5.5: $0.10 / $0.50 per MTok input/output).
- Landing page & capture (FR-1): post-signup onboarding prompts new users to set initial topics (names only, no topic descriptions on initial setup). Post-setup landing page has a URL input box, a second optional note box, a "Send to inbox" button, and a "View inbox" button. Non-URL input is rejected with validation; duplicate active URLs show a warning with a "Save anyway" button.
- Topics & management (FR-3, FR-5): each item belongs to one topic only; `Uncategorized` is a permanent system default topic; new users define their topic list themselves (not invented by the LLM). Creating, renaming, deleting topics (moving items to `Uncategorized`), and adding optional topic descriptions live in a separate tucked-away menu alongside Archive, not on the main landing page.
- Navigation & Inbox view (FR-2, FR-3): "View inbox" opens an overview list first where the user picks "Time-Sensitive" or a specific topic to view its cards.
- Time-sensitive filter (FR-2): includes active items with deadlines within the next 3 calendar days in the user's local timezone.
- Cards & editing (FR-4, FR-5): cards display page title, favicon, the AI-proposed one-sentence action item, due date on the bottom left, an icon-only Edit button opening a popup to edit all item details (topic, deadline, action item, note, URL, status), and a checkmark Complete button on the bottom right of active cards.
- AI processing & reliability (FR-5): Anthropic Claude API (`claude-haiku-5-5` by default, configurable via `CLAUDE_MODEL` env var; key in `ANTHROPIC_API_KEY` secret) called asynchronously from Supabase Edge Functions via `@anthropic-ai/sdk`, using structured outputs (JSON schema). Capture inserts the artifact into Postgres immediately so it never fails silently, then triggers Claude asynchronously. Low-confidence topic classifications route to `Uncategorized`. Parse failures show `"AI unable to parse link"` on the card; rate-limit (429), overloaded (529) and out-of-credits (402 / "credit balance too low") responses from Claude fall back to Google Gemini (`GEMINI_API_KEY`, same prompt); only if that also fails or is unconfigured does the card show `"Rate limit reached, retry"`.
- Status, expiry & archive (FR-4): `status` (`active`, `completed`, `expired`, `redundant`) applies to all artifacts. Auto-expiry uses a Supabase Postgres RPC checking `deadline < now` (no AI, no live URL re-scraping). Inactive artifacts are hidden on all active pages and shown in a separate Archive view (no restore or permanent delete in MVP).
- Notifications: push/email reminders are out of scope for MVP.

