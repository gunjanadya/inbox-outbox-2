import type { Classification, TopicOption } from './classifier.ts';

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

/**
 * Medium/high confidence: file under the matched topic.
 * Low confidence: file under Uncategorized, but keep the matched topic as
 * `suggestedTopicId` so the user can confirm it with one tap.
 * No match (or "Uncategorized"): Uncategorized with no suggestion.
 */
export function resolveTopicId(
  classification: Classification,
  topics: TopicOption[]
): {
  topicId: string | null;
  suggestedTopicId: string | null;
  confidence: 'low' | 'medium' | 'high';
} {
  const uncategorizedId = topics.find((t) => t.is_system)?.id ?? null;

  const wanted = classification.topic_name.trim().toLowerCase();
  const matched = topics.find(
    (t) => !t.is_system && t.name.trim().toLowerCase() === wanted
  );

  if (!matched) {
    return { topicId: uncategorizedId, suggestedTopicId: null, confidence: 'low' };
  }

  if (classification.confidence === 'low') {
    return { topicId: uncategorizedId, suggestedTopicId: matched.id, confidence: 'low' };
  }

  return {
    topicId: matched.id,
    suggestedTopicId: null,
    confidence: classification.confidence,
  };
}

export function resolveDeadlineIso(
  classification: Classification,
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
