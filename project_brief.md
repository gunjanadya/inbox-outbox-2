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
- Accepts a link, a text-only note, or both in one box, with zero required metadata. Only the first link is used as the item's URL; the rest is the note.

**Organize (AI)**

- Extract what the artifact is and what it's asking of me.
- Infer the likely action item (e.g. apply, RSVP, add to calendar, reach out, build, write, read, buy, follow up). Propose a concrete action item in one sentence. Include this in the card that displays the artifact in the UI.
- Extract hard dates and deadlines for each action item when present (event time, application close date). Not every artifact will have one. Deadlines for job postings are 2 weeks after the posting went up (or `capture_date + 14 days` if no posting date is visible). Deadlines will be at minimum 2 days after the date of capture (this rule supersedes all others: events, job postings, and all other artifacts with a deadline earlier than 2 days after capture are set to 2 days after capture). Due dates are calendar dates with no time of day (see 2026-12-18 decisions).
- Sort every item into a topic automatically, with manual correction available (FR-5).
- Only medium- to high-confidence classifications are filed under a user-defined topic. Low-confidence items go to `Uncategorized`, but the AI's best-guess topic is kept and shown on the card with a one-tap **Confirm** button (see Decisions log).

**Resurface**

- A view of all time-sensitive artifacts with a deadline within the next 3 days, easy to reach (FR-2).
- A focused view: when I sit down to work on one topic, I see only the relevant artifacts with nothing unrelated mixed in (FR-3).
- Expired artifacts (a past event, a closed job posting) are marked expired automatically (FR-4), not left to clutter.
- Search across all artifacts (active and archived) from the header.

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
- **Keep this brief current without being asked.** Whenever a design, architecture or UI decision is made (or a discovery changes how something should be built), add it to the Decisions log in the same change, before committing.

## 7. Decisions log

*(Claude adds each decision here with a short rationale as it is made, in the same change. Dated session sections below hold the detail; the bullets directly below are the standing summary.)*

- Tech stack: React + TypeScript + Vite PWA + Tailwind CSS (hosted on Vercel) + Supabase Edge Functions.
- Accounts & Auth (FR-6, TR-2): Supabase Auth with open self-signup (no allowlist) and email confirmation disabled for MVP; stored credentials for multiple users (<10 expected).
- Database & storage (FR-7, TR-1): Supabase PostgreSQL (Free Tier $0/month; Pro $25/month if needed to avoid 7-day inactivity pause) enforcing per-user isolation via Row Level Security (`auth.uid()`).
- Free-tier acceptance (TR-1): starting on Vercel and Supabase Free Tiers. AI calls are billed per token on the Anthropic API (Claude Haiku 5.5: $0.10 / $0.50 per MTok input/output, prompts under 100K tokens); Tavily page rendering uses its free monthly credit allowance; Gemini is only a fallback.
- Landing page & capture (FR-1): post-signup onboarding prompts new users to set initial topics (names only, no topic descriptions on initial setup). The landing page has one 5-line box for a link, a note, or both, plus "Send to inbox" and "View inbox" buttons. Text-only notes (no link) are supported since 2026-12-18 (see that session). Duplicate active links show a warning with a "Save anyway" button.
- Topics & management (FR-3, FR-5): each item belongs to one topic only; `Uncategorized` is a permanent system default topic; new users define their topic list themselves (not invented by the LLM). Creating, renaming, deleting topics (moving items to `Uncategorized`), and adding optional topic descriptions live in a separate tucked-away menu alongside Archive, not on the main landing page.
- Navigation & Inbox view (FR-2, FR-3): "View inbox" opens an overview list first (the "topic list") where the user picks "Time-Sensitive" or a specific topic to view its cards. Entering the inbox always starts at the topic list.
- Time-sensitive filter (FR-2): includes active items with due dates within the next 3 calendar days in the user's local timezone.
- Cards & editing (FR-4, FR-5): cards show page title, favicon, the AI-proposed one-sentence action item, and a footer with the due date, topic and URL. Active cards have an icon-only Edit button (popup to edit topic, due date, action item, note, URL and status) and a checkmark Complete button, which shows a "Marked complete" banner with Undo. Archived cards have a Make Active button and a status chip instead. Details: Session 2026-12-18.
- AI processing & reliability (FR-5): capture inserts the artifact into Postgres immediately so it never fails silently, then a Supabase Edge Function (`process-artifact`) classifies it asynchronously with Claude Haiku 5.5, falling back to Gemini when Claude is rate-limited, overloaded or out of credits. Low-confidence topics go to `Uncategorized` with a best guess and Confirm button. Details: Session 2026-12-16 (AI provider; Uncategorized).
- Status, expiry & archive (FR-4): `status` (`active`, `completed`, `expired`, `redundant`) applies to all artifacts. Auto-expiry uses a Supabase Postgres RPC checking `deadline < now` (no AI, no live URL re-scraping). Inactive artifacts are hidden on all active pages and shown in a separate Archive view (no permanent delete in MVP; restore added 2026-12-18 via Make Active, see that session).
- Notifications: push/email reminders are out of scope for MVP.

### Session 2026-12-16: Claude migration, page reading, best guesses, navigation

**AI provider**
- Switched classification from Gemini to **Claude Haiku 5.5** (`claude-haiku-5-5`) via `@anthropic-ai/sdk` in `supabase/functions/process-artifact/classifier.ts`. Settings: `output_config.effort: 'low'` (simple classification), structured outputs (`output_config.format` JSON schema; all fields required, nullable dates via `anyOf`), `max_tokens: 4096`, 20 s timeout, 1 SDK retry. No `temperature` (Haiku 5.5 rejects non-default sampling params). Refusal and `max_tokens` stop reasons map to "AI unable to parse link".
- **Gemini kept as fallback, not removed** (`gemini.ts`, `GEMINI_API_KEY` / `GEMINI_MODEL` secrets intentionally kept). It runs only when Claude returns 429 (rate limit or monthly spend cap), 529 (overloaded), 402 (`billing_error`), or a 400 whose message mentions "credit balance". Any other Claude error does not fall back. Both models share one prompt via `buildClassificationPrompt()` so behaviour stays identical. Logged as "Claude unavailable; falling back to Gemini."

**How the AI sees a page (discoveries)**
- Haiku has no tools; it only sees a snapshot built by the Edge Function: URL, note, capture time, timezone, topic list, page title, meta description, JSON-LD (up to 4,000 chars) and page text (up to 20,000 chars).
- `html.ts` reads up to 1 MB of HTML, prefers `<main>` then `<article>` text (falls back to `<body>` minus nav/header/footer/aside/form if under 300 chars), keeps line breaks, decodes numeric entities. Fixed two bugs: tags whose quoted attributes contain `>` leaked markup (seen on Wikipedia), and a `<script>`/`<style>`/`<svg>` left unclosed at the 1 MB cut-off leaked ~15K chars of script code (Facebook pages exceed 1 MB).
- **TikTok** pages are JavaScript shells (title is always "TikTok - Make Your Day", no text); TikTok's oEmbed no longer returns video captions. **Facebook** public pages expose only title/description to a plain fetch; posts, Instagram and LinkedIn are mostly behind login walls.
- **Tavily fallback** (`tavily.ts`, `TAVILY_API_KEY` secret): when the direct fetch yields under 300 chars of text, call Tavily Extract with `extract_depth: 'advanced'` (basic failed on TikTok; advanced returned the full caption in ~10 s) and give Claude that text. Skipped if the key is unset; any failure falls back to current behaviour. Tradeoffs accepted: ~10 s extra on those links, Tavily credits, and saved URLs for those pages are sent to Tavily. Login-walled posts can still come back empty.
- Not done (deferred): sending the redirect-resolved URL (`finalUrl`) to the prompt so short share links (`vm.tiktok.com`, `facebook.com/share/...`) show the username/post type; Android Web Share Target (`share_target` in the manifest) to receive the sharing app's caption text (not supported for iOS PWAs); screenshot + vision input.

**Uncategorized: best guess or error (FR-5)**
- Prompt now always asks for the closest user-defined topic, with `confidence` expressing certainty (use "Uncategorized" only when no topic is plausible). Previously low-confidence guesses were silently discarded, so social links just sat in Uncategorized with no explanation.
- New column `artifacts.suggested_topic_id` (migration `20261216120000_artifact_suggested_topic.sql`, FK `on delete set null`, RLS insert/update ownership checks extended). Rules: medium/high confidence → file under topic; low → `Uncategorized` + suggestion; no match → `Uncategorized`, no suggestion. Retrying clears the old suggestion; choosing a topic by hand in the edit modal clears it.
- Uncategorized cards always show one banner: blue "Best guess: <topic>" + **Confirm** (moves it to that topic); red "AI unable to parse link" + Retry; yellow "AI couldn't guess a topic" + Retry; yellow "Rate limit reached" + Retry. Sort order in Uncategorized: best guesses first, still-processing next, errors last. (Button styles in these banners were changed on 2026-12-18: each button matches its banner's color.)

**Navigation & header UI**
- Bottom bar (fixed, safe-area aware): left = back arrow with the label "All Topics" (icon-only until 2026-12-18) to the inbox topic list (hidden on the landing/capture page and when already on the topic list; shown while searching; also clears search); centre = active item count (all screens); right = menu (opens upward). Per-view "Back to capture" buttons and the "All topics" link were removed. Tapping the logo/title goes to Capture.
- Header: logo, "Inbox/Outbox" title and email stay. Search starts as an icon at the right; on hover or click it widens leftward (0.3 s ease-out) until 12 px from the logo, while the title and email fade out over the same 0.3 s ease-out (they must stay in sync; without the fade, email descenders peek under the box's rounded corner). Stays open while focused or non-empty; Esc clears.
- Search: every typed word must appear in title, action item, note, URL or topic name; results replace the current screen; active items first, then newest; archived items show a status chip and a Make Active button (see Session 2026-12-18).

**Workflow notes**
- Deploy steps: `supabase db push --remote --yes` (migrations) → `supabase functions deploy process-artifact --yes` → `git push origin main` (Vercel deploys the frontend). Run the migration first whenever the function or app writes a new column; otherwise the order doesn't matter.
- Local `npm run dev` uses `.env.local`, which points at the **production** Supabase project; a fully local stack needs Docker (`supabase start`), which is not installed. `.claude/launch.json` is a local preview helper and is not committed.
- Known minor gaps: menus inside `<main>` (e.g. Wikipedia's language list) still reach the AI; Facebook/TikTok topics rely on Tavily or the user's note.

### Session 2026-12-18: design tokens, completion banners, Undo, Make Active, date-only due dates

**Styling system (applies to all UI work)**
- All colors are semantic tokens defined once in `src/index.css` (`@theme` for light, `.dark` block for dark). Components use names like `bg-surface`, `text-fg-muted`, `border-line`, `bg-danger-soft`; they never use palette colors (`slate-*`, `emerald-*`…) or `dark:` color variants. To restyle, change a token value.
- Tokens: surfaces (`page`, `surface`, `field`, `subtle`, `muted`, `backdrop`), lines (`line-soft`, `line`, `line-strong`, `focus`), text (`fg`, `fg-muted`, `fg-subtle`, `fg-faint`), primary (`accent`, `accent-hover`, `on-accent`), and four tones (`success`, `info`, `warning`, `danger`) each with `-soft`, `-strong`, `-line`, `-fg`, `-icon`, `-solid`, `-solid-hover` (text on solid: `on-tone`).
- Shared styles hold color and look only; size, padding and radius stay in each component: `card`, `field`, `field-label`, `btn-primary`, `btn-secondary`, `btn-icon`, `notice-<tone>`, `btn-<tone>`.
- **Notices/banners:** `notice-<tone>` is a tinted box; its tint is translucent in dark mode (fine inside cards). Anything that floats over content (top banners, toasts) also gets `notice-floating`, which adds a solid surface under the tint and a shadow, so text underneath never shows through.
- **Buttons inside a notice** are solid and match the notice's tone: `btn-warning` in a warning notice, `btn-danger` in a danger notice, `btn-info` for Confirm, `btn-success` for Undo. (Previously both Retry buttons were white with a red outline, even in the yellow banner.)
- **Tone button colors and hover rule.** Every tone's button color is tied to its icon color (`--color-<tone>-solid: var(--color-<tone>-icon)`, the 600 shade in light mode), so a notice's button and icon always match. Buttons move away from the background on hover: one shade darker in light mode (tone 600 → 700, primary slate-900 → slate-950, outlined white → slate-50) and one shade lighter in dark mode. The user chose this after liking how the yellow Retry starts light and darkens. It changed Confirm (sky-700 → sky-600), Undo (emerald-700 → emerald-600) and the yellow buttons (amber-900 → amber-600). Accepted tradeoff: white text on the 600 shades is about 3.2–4.8:1 contrast (amber lowest), below the 4.5:1 guideline for small text in some cases.
- Consolidation side effects accepted: near-duplicate shades merged, all text fields share one border, and "Send to inbox" uses the standard primary style in dark mode (it was grey).

**Completion feedback**
- Marking an item complete (card checkmark or status change in the edit popup) shows a green, opaque "Marked complete: <title>" banner at the top with an **Undo** button. Undo sets the status back to what it was before (usually active); it does not revert other edits made in the same popup save.
- Each banner lasts 6 s (slide in, hold, fade); its lifetime is its CSS animation, which pauses while the pointer is on it or Undo has focus (JS pointer/focus events, not CSS `:hover`). Reduced-motion users get fade-only versions of the enter and exit animations. Gotcha: Tailwind's `@theme` only outputs `@keyframes` that a `--animate-*` theme variable uses, so the reduced-motion keyframes live outside `@theme` (the hold version was missing from the build until this was fixed, which would have left those banners on screen forever).
- **Banners stack.** Completing several items in quick succession shows one banner per item: the newest enters at the top and pushes older ones down (its top margin animates from minus one banner height to 0, so banners have a fixed height, `h-12`, with an 8 px gap). Each keeps its own timer and Undo; pointing at any banner pauses them all. At most 4 show at once; the oldest drops off. Undoing an item animates its banner out in two steps that never overlap: it fades out in place (0.2 s), then its empty slot closes and the banners below slide up (0.2 s). Fading and sliding at the same time looked messy because banners overlapped mid-transition.
- Known gap: if the Undo save fails (e.g. offline) the banner closes and the item stays completed with no message.

**Archive: Make Active (FR-4)**
- On archived cards (Archive view and archived search results), the status tag is replaced by a **Make Active** button; the status (Completed / Expired / Redundant) moves to a colored chip in the card footer beside the topic, so the "All" filter still shows it.
- Make Active sets the item back to `active` immediately, unless its due date has already passed. Then the auto-expiry RPC would re-expire it on the next load, so a popup (`PastDeadlineModal.tsx`, "Looks like this was due in the past.") asks first: **Set New Due Date** (date picker, prefilled with 2 days from today; today or later) or **Clear Due Date**. The user chose this popup over silently moving or clearing the date. Handler: `handleMakeActive` / `reactivateArtifact` in `App.tsx`.
- No banner or Undo for Make Active (not requested); the card simply leaves the archive.

**Due dates have no time (applies everywhere)**
- **Wording:** the UI says "Due Date" everywhere, never "Deadline" (title case in labels and buttons: "Due Date", "New Due Date", "Clear Due Date", "Set New Due Date"; cards show "Due 12/31/2026"). Code and the database keep the `deadline` name.
- A due date is a calendar date only. It is stored as 23:59:59 on that day in the owner's timezone and the UI never shows or asks for a time (date pickers are `type="date"`; helpers `toDateInputValue` / `fromDateInputValue` in `src/lib/dates.ts`).
- AI due dates: `process-artifact` applies the 2-day minimum, then moves the result to 23:59:59 local on that day (`endOfLocalDayMs` in `rules.ts`, DST-aware, falls back to UTC for an unknown timezone). An event at 6 PM is therefore due that day and stays active until midnight.
- Existing data: migration `20261218120000_due_dates_end_of_day.sql` moves every stored due date to 23:59:59 on the same local day (from `user_profiles.timezone`); it never moves a date earlier.
- The past-due popup accepts today (end of today hasn't passed yet).
- Popup copy: title "Looks like this was due in the past." (with period); "Clear Due Date" and "Set New Due Date" split the popup width 50/50 with centered text.

**Text-only notes and one capture box (2026-12-18)**
- Capture is a single 5-line textarea ("Paste a link, type a note, or both..."); the separate optional note box is gone. Enter adds a line; Cmd/Ctrl+Enter saves.
- On save, `splitCaptureText` (`src/lib/url.ts`) takes the **first** link as the item's URL; everything else, including any later links, becomes the note. Links are `http(s)://…`, `www.…`, or a bare host with a common TLD (`example.com/jobs`), so words like "node.js" or "e.g." and email addresses are not treated as links. Trailing sentence punctuation and unbalanced `)` are trimmed off the link.
- With no link, the item is a text-only note: `url` and `normalized_url` are null (migration `20261218150000_text_only_notes.sql` made them nullable and requires a URL or non-blank note). No duplicate check for text-only notes.
- The AI classifies a text-only note like a link (action item, topic, best guess, due date) from the note text alone; no page fetch or Tavily. The prompt now also returns a short `title` (≤8 words), stored in `page_title` for text-only notes and used for links only when the page gives no title (pages that fail to load still fall back to the hostname, as before).
- Cards: text-only notes show a note icon instead of a favicon, are not clickable, show the note text (up to 4 lines) and no URL line. Until the AI titles it, the title is the note's first line (`artifactTitle` in `src/lib/artifact.ts`). The edit popup's URL field is optional and the note field is a textarea.
- **Wording:** the UI calls each item a "note", never a "link" ("Capture a note", "AI unable to parse note", "sort your notes"). "Link" is kept only where it means the URL itself ("paste a link", "This link is already active"). The About page says "notes" too.

**Error reporting**
- Failed saves on the capture screen keep the general message ("Failed to save note. Please try again.") followed by a **Report the Problem** link. It opens a draft email (mailto) with subject "Inbox/Outbox problem: Saving a note" and a body holding the error message/code/details, whether the note had a link, the time, page and browser. It never includes the note's text. Helper: `problemReportHref` in `src/lib/report.ts`, reusable for other errors.
- The recipient comes from `VITE_SUPPORT_EMAIL` (set in `.env.local` and in Vercel's environment variables; listed empty in `.env.example`). When unset, the link is hidden. The address is kept out of the code on purpose. Validation messages (e.g. empty box) don't get the link.

**Testing notes**
- Local dev talks to production, so UI tests that save (complete, Undo, Make Active, edit) intercept `window.fetch` in the browser: writes to `/rest/v1/artifacts` are answered with the current row (fetched by GET) merged with the request body, so the UI behaves normally and nothing is written. Reload afterwards to drop the fake local state.
- The browser pane freezes CSS animations and throttles timers in a tab that isn't in front; bring the tab to the front before measuring animations. The pane's hover only fires `pointerenter` if the pointer actually moves onto the element (move it elsewhere first).
- AI due-date rules have a standalone Node test (`endOfLocalDayMs` / `resolveDeadlineIso`: New York winter/summer/DST days, Kolkata, UTC, unknown timezone); Deno and Docker are not installed, so function code is type-checked with `tsc` on copies.

**Open / not done (from this session)**
- Failed Undo (e.g. offline) closes the banner silently; the item stays completed.
- Make Active has no banner or Undo.
- White text on the 600-shade tone buttons is below 4.5:1 contrast for amber, green and blue.
- Reduced-motion banner animations were checked in the CSS build output only, not with the OS setting turned on.
