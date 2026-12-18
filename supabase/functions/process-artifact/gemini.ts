/**
 * Gemini fallback: used only when Claude reports a rate limit or overload.
 * Same prompt and output fields as the Claude classifier.
 */
import {
  buildClassificationPrompt,
  type Classification,
  type ClassifyParams,
  type ClassifyResult,
} from './classifier.ts';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    can_parse: { type: 'BOOLEAN' },
    title: { type: 'STRING' },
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
    'title',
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

export function geminiFallbackAvailable(): boolean {
  return Boolean(Deno.env.get('GEMINI_API_KEY'));
}

export async function classifyArtifactWithGemini(
  params: ClassifyParams
): Promise<ClassifyResult> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return { status: 'parse_failed', message: 'Missing GEMINI_API_KEY secret.' };
  }

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const prompt = buildClassificationPrompt(params);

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

    const parsed = JSON.parse(stripJsonFences(rawText)) as Classification;
    if (
      typeof parsed.can_parse !== 'boolean' ||
      typeof parsed.action_item !== 'string'
    ) {
      console.error('Malformed Gemini JSON:', rawText.slice(0, 300));
      return { status: 'parse_failed', message: 'Malformed Gemini JSON.' };
    }

    if (!parsed.can_parse || !parsed.action_item.trim()) {
      console.warn('Gemini marked note unparseable:', { url: params.url, parsed });
      return { status: 'parse_failed', message: 'AI unable to parse note' };
    }

    return { status: 'ok', data: parsed };
  } catch (err) {
    console.error('Gemini request/parse threw error:', err);
    return {
      status: 'parse_failed',
      message: err instanceof Error ? err.message : 'AI unable to parse note',
    };
  }
}
