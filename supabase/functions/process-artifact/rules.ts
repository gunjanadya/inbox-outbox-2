import type { GeminiClassification, TopicOption } from './gemini.ts';

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

function parseIsoTimestamp(raw: string | null | undefined): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // If date-only YYYY-MM-DD, treat as end-of-day UTC so it doesn't shift backward across US timezones.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T23:59:59Z`
    : trimmed;

  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

export function resolveTopicId(
  classification: GeminiClassification,
  topics: TopicOption[]
): { topicId: string | null; confidence: 'low' | 'medium' | 'high' } {
  const uncategorized = topics.find((t) => t.is_system) ?? null;
  const confidence = classification.confidence;

  if (confidence === 'low') {
    return { topicId: uncategorized?.id ?? null, confidence: 'low' };
  }

  const wanted = classification.topic_name.trim().toLowerCase();
  const matched = topics.find(
    (t) => !t.is_system && t.name.trim().toLowerCase() === wanted
  );

  if (!matched) {
    return { topicId: uncategorized?.id ?? null, confidence: 'low' };
  }

  return { topicId: matched.id, confidence };
}

export function resolveDeadlineIso(
  classification: GeminiClassification,
  capturedAtIso: string
): string | null {
  const capturedMs = Date.parse(capturedAtIso);
  if (Number.isNaN(capturedMs)) return null;

  let candidateMs = parseIsoTimestamp(classification.deadline_iso);

  if (candidateMs === null && classification.artifact_kind === 'job_posting') {
    const postingMs = parseIsoTimestamp(classification.posting_date_iso);
    candidateMs =
      postingMs !== null
        ? postingMs + FOURTEEN_DAYS_MS
        : capturedMs + FOURTEEN_DAYS_MS;
  }

  if (candidateMs === null) return null;

  // Superceding rule: all deadlines are at minimum 2 days after capture date.
  const minDeadlineMs = capturedMs + TWO_DAYS_MS;
  if (candidateMs < minDeadlineMs) {
    candidateMs = minDeadlineMs;
  }

  return new Date(candidateMs).toISOString();
}
