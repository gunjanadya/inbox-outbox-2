import Anthropic from '@anthropic-ai/sdk';
import type { FetchedPageMetadata } from './html.ts';

export type ArtifactKind =
  | 'article'
  | 'social_post'
  | 'job_posting'
  | 'event'
  | 'apartment_listing'
  | 'other';

export interface TopicOption {
  id: string;
  name: string;
  description: string | null;
  is_system: boolean;
}

export interface Classification {
  can_parse: boolean;
  /** Short title; used as the card title for text-only notes and pages with no title. */
  title: string;
  artifact_kind: ArtifactKind;
  action_item: string;
  topic_name: string;
  confidence: 'low' | 'medium' | 'high';
  posting_date_iso: string | null;
  deadline_iso: string | null;
}

export type ClassifyResult =
  | { status: 'ok'; data: Classification }
  | { status: 'rate_limited'; message: string }
  | { status: 'parse_failed'; message: string };

// JSON Schema for Claude structured outputs (output_config.format).
const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    can_parse: { type: 'boolean' },
    title: { type: 'string' },
    artifact_kind: {
      type: 'string',
      enum: [
        'article',
        'social_post',
        'job_posting',
        'event',
        'apartment_listing',
        'other',
      ],
    },
    action_item: { type: 'string' },
    topic_name: { type: 'string' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    posting_date_iso: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    deadline_iso: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  },
  required: [
    'can_parse',
    'title',
    'artifact_kind',
    'action_item',
    'topic_name',
    'confidence',
    'posting_date_iso',
    'deadline_iso',
  ],
  additionalProperties: false,
};

export interface ClassifyParams {
  /** Null for a text-only note (nothing was fetched). */
  url: string | null;
  note: string | null;
  capturedAtIso: string;
  timezone: string;
  topics: TopicOption[];
  metadata: FetchedPageMetadata;
}

/** The classification prompt, shared by Claude and the Gemini fallback. */
export function buildClassificationPrompt(params: ClassifyParams): string {
  const userTopics = params.topics
    .filter((t) => !t.is_system)
    .map((t) =>
      t.description ? `- ${t.name}: ${t.description}` : `- ${t.name}`
    )
    .join('\n');

  const context = params.url
    ? `Analyze the captured URL, optional user note, and fetched webpage metadata, then return structured JSON.

Context:
- Captured at: ${params.capturedAtIso}
- User local timezone: ${params.timezone}
- URL: ${params.url}
- User note: ${params.note ?? '(none)'}
- Page fetch succeeded: ${params.metadata.fetchOk}
- Page title: ${params.metadata.pageTitle || '(none)'}
- Meta description: ${params.metadata.metaDescription || '(none)'}
- Structured JSON-LD: ${params.metadata.jsonLdSnippets || '(none)'}
- Page text excerpt: ${params.metadata.bodyText || '(unavailable — page blocked or empty)'}`
    : `This item is a text-only note the user typed (there is no URL or web page). Analyze the note the same way you would a saved link, then return structured JSON.

Context:
- Captured at: ${params.capturedAtIso}
- User local timezone: ${params.timezone}
- Note text: ${params.note ?? '(empty)'}`;

  const prompt = `You are the organizer for Inbox/Outbox, a personal action-inbox app.
${context}

User-defined topics:
${userTopics || '(none defined)'}
- Uncategorized (system fallback)

Rules:
1. Only set can_parse = false if the link and note contain no discernible topic or intent at all (e.g. an opaque shortened URL with no fetched page content and no note). If the URL path, page title, metadata, text, or user note gives enough context to propose a reasonable 1-sentence action, set can_parse = true.
2. Propose a concrete action item in ONE clear sentence (e.g. "Apply for the Software Engineer role at Acme.", "RSVP for the Saturday pottery workshop.", "Read the guide on Postgres indexing.").
3. Choose topic_name ONLY from the user-defined topics listed above or "Uncategorized". Never invent a new topic name.
4. Always give your best guess: set topic_name to the user-defined topic that fits best, even when you are unsure. Use "Uncategorized" only when none of the user-defined topics is even a plausible fit.
5. Set confidence to "high", "medium", or "low" for how sure you are that topic_name is right. Use "low" when the guess rests on thin evidence (e.g. only a URL or a username). The app files low-confidence items under Uncategorized and shows your guess for the user to confirm.
6. Dates:
   - If there is an explicit event date/time, RSVP cutoff, application deadline, or listing deadline, set deadline_iso in ISO 8601 format (the app keeps only the calendar date and sets the time to 23:59:59 in ${params.timezone}, so getting the right date matters most).
   - If artifact_kind is "job_posting" and you see when the job was posted (either an exact date or relative phrase like "Posted 3 days ago"), set posting_date_iso in ISO 8601 format based on Captured at (${params.capturedAtIso}). Otherwise leave posting_date_iso null.
   - If there is no deadline and it is not a job posting, set deadline_iso = null.
7. Set title to a short, specific title for the item (at most 8 words, no trailing period). For a text-only note, summarize what the note is about (e.g. "Dentist appointment reminder", "Gift ideas for Mom"). For a link, give a clean title for the page.`;
  return prompt;
}

export async function classifyArtifact(params: ClassifyParams): Promise<ClassifyResult> {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) {
    console.error('Missing ANTHROPIC_API_KEY secret in Edge Function environment.');
    return { status: 'parse_failed', message: 'Missing ANTHROPIC_API_KEY secret.' };
  }

  const model = Deno.env.get('CLAUDE_MODEL') || 'claude-haiku-5-5';
  const client = new Anthropic({ apiKey, timeout: 20_000, maxRetries: 1 });

  const prompt = buildClassificationPrompt(params);

  try {
    const response = await client.messages.create({
      model,
      max_tokens: 4096,
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: RESPONSE_SCHEMA },
      },
      messages: [{ role: 'user', content: prompt }],
    });

    if (response.stop_reason === 'refusal') {
      console.warn('Claude declined request:', response.stop_details);
      return { status: 'parse_failed', message: 'AI unable to parse note' };
    }
    if (response.stop_reason === 'max_tokens') {
      console.error('Claude hit max_tokens before finishing JSON.');
      return { status: 'parse_failed', message: 'Claude response truncated.' };
    }

    const rawText = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    if (!rawText.trim()) {
      console.error('Empty Claude response:', JSON.stringify(response.content).slice(0, 500));
      return { status: 'parse_failed', message: 'Empty Claude response.' };
    }

    const parsed = JSON.parse(rawText) as Classification;
    if (
      typeof parsed.can_parse !== 'boolean' ||
      typeof parsed.action_item !== 'string'
    ) {
      console.error('Malformed Claude JSON:', rawText.slice(0, 300));
      return { status: 'parse_failed', message: 'Malformed Claude JSON.' };
    }

    if (!parsed.can_parse || !parsed.action_item.trim()) {
      console.warn('Claude marked note unparseable:', { url: params.url, parsed });
      return { status: 'parse_failed', message: 'AI unable to parse note' };
    }

    return { status: 'ok', data: parsed };
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return { status: 'rate_limited', message: 'Rate limit reached, retry' };
    }
    if (err instanceof Anthropic.APIError) {
      console.error(`Claude API error ${err.status}:`, err.message);
      // 529 = overloaded; surface it as a retryable condition like a 429.
      if (err.status === 529) {
        return { status: 'rate_limited', message: 'Rate limit reached, retry' };
      }
      // Out of Anthropic credits: 402 is the API's billing_error; older
      // responses used a 400 saying "credit balance is too low". Report it
      // like a rate limit so index.ts falls back to Gemini.
      if (err.status === 402 || (err.status === 400 && /credit balance/i.test(err.message))) {
        console.error('Anthropic credits exhausted; top up in the Claude Console billing page.');
        return { status: 'rate_limited', message: 'Anthropic credit balance too low' };
      }
      return {
        status: 'parse_failed',
        message: `Claude API error (${err.status}): ${err.message.slice(0, 200)}`,
      };
    }
    console.error('Claude request/parse threw error:', err);
    return {
      status: 'parse_failed',
      message: err instanceof Error ? err.message : 'AI unable to parse note',
    };
  }
}
