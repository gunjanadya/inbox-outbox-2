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

/** Offset of `timeZone` from UTC at instant `ms`, in milliseconds (e.g. -5h for New York in winter). */
function timeZoneOffsetMs(ms: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(ms))
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)])
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/**
 * Due dates have no time of day: every due date is 23:59:59 on its calendar
 * day in the user's timezone. Returns that instant for the day `ms` falls on.
 */
export function endOfLocalDayMs(ms: number, timeZone: string): number {
  let tz = timeZone;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
  } catch {
    tz = 'UTC';
  }
  const offset = timeZoneOffsetMs(ms, tz);
  const local = new Date(ms + offset);
  const endLocalAsUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 23, 59, 59);
  // Re-check the offset at the target instant in case a DST change falls in between.
  const guess = endLocalAsUtc - offset;
  return endLocalAsUtc - timeZoneOffsetMs(guess, tz);
}

export function resolveDeadlineIso(
  classification: Classification,
  capturedAtIso: string,
  timeZone = 'UTC'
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

  // No times on due dates: move to the end of that calendar day (never earlier).
  return new Date(endOfLocalDayMs(candidateMs, timeZone)).toISOString();
}
