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

export interface GeminiClassification {
  can_parse: boolean;
  artifact_kind: ArtifactKind;
  action_item: string;
  topic_name: string;
  confidence: 'low' | 'medium' | 'high';
  posting_date_iso: string | null;
  deadline_iso: string | null;
}

export type GeminiCallResult =
  | { status: 'ok'; data: GeminiClassification }
  | { status: 'rate_limited'; message: string }
  | { status: 'parse_failed'; message: string };

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    can_parse: { type: 'BOOLEAN' },
    artifact_kind: {
      type: 'STRING',
      enum: [
        'article',
        'social_post',
        'job_posting',
        'event',
        'apartment_listing',
        'other',
      ],
    },
    action_item: { type: 'STRING' },
    topic_name: { type: 'STRING' },
    confidence: {
      type: 'STRING',
      enum: ['low', 'medium', 'high'],
    },
    posting_date_iso: { type: 'STRING', nullable: true },
    deadline_iso: { type: 'STRING', nullable: true },
  },
  required: [
    'can_parse',
    'artifact_kind',
    'action_item',
    'topic_name',
    'confidence',
  ],
};

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function classifyArtifactWithGemini(params: {
  url: string;
  note: string | null;
  capturedAtIso: string;
  timezone: string;
  topics: TopicOption[];
  metadata: FetchedPageMetadata;
}): Promise<GeminiCallResult> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY secret in Edge Function environment.');
    return { status: 'parse_failed', message: 'Missing GEMINI_API_KEY secret.' };
  }

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const userTopics = params.topics
    .filter((t) => !t.is_system)
    .map((t) =>
      t.description ? `- ${t.name}: ${t.description}` : `- ${t.name}`
    )
    .join('\n');

  const prompt = `You are the organizer for Inbox/Outbox, a personal action-inbox app.
Analyze the captured URL, optional user note, and fetched webpage metadata, then return structured JSON.

Context:
- Captured at: ${params.capturedAtIso}
- User local timezone: ${params.timezone}
- URL: ${params.url}
- User note: ${params.note ?? '(none)'}
- Page fetch succeeded: ${params.metadata.fetchOk}
- Page title: ${params.metadata.pageTitle || '(none)'}
- Meta description: ${params.metadata.metaDescription || '(none)'}
- Structured JSON-LD: ${params.metadata.jsonLdSnippets || '(none)'}
- Page text excerpt: ${params.metadata.bodyText || '(unavailable — page blocked or empty)'}

User-defined topics:
${userTopics || '(none defined)'}
- Uncategorized (system fallback)

Rules:
1. Only set can_parse = false if the link and note contain no discernible topic or intent at all (e.g. an opaque shortened URL with no fetched page content and no note). If the URL path, page title, metadata, text, or user note gives enough context to propose a reasonable 1-sentence action, set can_parse = true.
2. Propose a concrete action item in ONE clear sentence (e.g. "Apply for the Software Engineer role at Acme.", "RSVP for the Saturday pottery workshop.", "Read the guide on Postgres indexing.").
3. Choose topic_name ONLY from the user-defined topics listed above or "Uncategorized". Never invent a new topic name.
4. Set confidence to "high", "medium", or "low". Only assign a user-defined topic when confidence is "medium" or "high". If confidence is "low" (or unsure), set topic_name = "Uncategorized" and confidence = "low".
5. Dates:
   - If there is an explicit event date/time, RSVP cutoff, application deadline, or listing deadline, set deadline_iso in ISO 8601 format (include timezone offset if known, or end-of-day 23:59:59 in ${params.timezone} when only a calendar date is given).
   - If artifact_kind is "job_posting" and you see when the job was posted (either an exact date or relative phrase like "Posted 3 days ago"), set posting_date_iso in ISO 8601 format based on Captured at (${params.capturedAtIso}). Otherwise leave posting_date_iso null.
   - If there is no deadline and it is not a job posting, set deadline_iso = null.`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });

    if (response.status === 429) {
      return { status: 'rate_limited', message: 'Rate limit reached, retry' };
    }

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error(`Gemini HTTP ${response.status}:`, errBody.slice(0, 500));
      if (errBody.includes('RESOURCE_EXHAUSTED')) {
        return { status: 'rate_limited', message: 'Rate limit reached, retry' };
      }
      return {
        status: 'parse_failed',
        message: `Gemini API error (${response.status}): ${errBody.slice(0, 200)}`,
      };
    }

    const payload = await response.json();
    const parts = Array.isArray(payload?.candidates?.[0]?.content?.parts)
      ? (payload.candidates[0].content.parts as Array<{
          text?: unknown;
          thought?: unknown;
        }>)
      : [];

    // Thinking-enabled Flash models may emit `{ thought: true, text: ... }` parts before the JSON answer.
    const answerPart = [...parts]
      .reverse()
      .find((part) => typeof part?.text === 'string' && !part?.thought);

    const rawText = typeof answerPart?.text === 'string' ? answerPart.text : '';
    if (!rawText.trim()) {
      console.error('Empty Gemini response payload:', JSON.stringify(payload).slice(0, 500));
      return { status: 'parse_failed', message: 'Empty Gemini response.' };
    }

    const parsed = JSON.parse(stripJsonFences(rawText)) as GeminiClassification;
    if (
      typeof parsed.can_parse !== 'boolean' ||
      typeof parsed.action_item !== 'string'
    ) {
      console.error('Malformed Gemini JSON:', rawText.slice(0, 300));
      return { status: 'parse_failed', message: 'Malformed Gemini JSON.' };
    }

    if (!parsed.can_parse || !parsed.action_item.trim()) {
      console.warn('Gemini marked link unparseable:', { url: params.url, parsed });
      return { status: 'parse_failed', message: 'AI unable to parse link' };
    }

    return { status: 'ok', data: parsed };
  } catch (err) {
    console.error('Gemini request/parse threw error:', err);
    return {
      status: 'parse_failed',
      message: err instanceof Error ? err.message : 'AI unable to parse link',
    };
  }
}
