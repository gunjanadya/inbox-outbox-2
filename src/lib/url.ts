export interface ParsedUrlResult {
  valid: true;
  url: string;
  normalizedUrl: string;
}

export interface InvalidUrlResult {
  valid: false;
  error: string;
}

const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'igshid',
  'mc_cid',
  'mc_eid',
  'ref_src',
]);

const BARE_HOST_PATTERN =
  /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/:?#].*)?$/;

export function parseAndNormalizeUrl(
  rawInput: string
): ParsedUrlResult | InvalidUrlResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please paste a URL to capture.' };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      error: 'Please enter a valid URL (plain text notes without a URL are not supported).',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : BARE_HOST_PATTERN.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      error: 'Please enter a valid http:// or https:// URL.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Only http:// and https:// URLs are supported.',
    };
  }

  const hostParts = parsed.hostname.split('.').filter(Boolean);
  const tld = hostParts[hostParts.length - 1] ?? '';
  if (hostParts.length < 2 || tld.length < 2) {
    return {
      valid: false,
      error: 'Please enter a URL with a valid domain name.',
    };
  }

  // Canonicalize for duplicate detection while preserving functional query params.
  const norm = new URL(parsed.toString());
  norm.hostname = norm.hostname.toLowerCase();
  norm.hash = '';

  const keysToDelete: string[] = [];
  norm.searchParams.forEach((_value, key) => {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith('utm_') || TRACKING_PARAMS.has(lowerKey)) {
      keysToDelete.push(key);
    }
  });
  for (const key of keysToDelete) {
    norm.searchParams.delete(key);
  }
  norm.searchParams.sort();

  let normalized = norm.toString();
  if (norm.pathname.length > 1 && norm.pathname.endsWith('/')) {
    norm.pathname = norm.pathname.slice(0, -1);
    normalized = norm.toString();
  }

  return {
    valid: true,
    url: parsed.toString(),
    normalizedUrl: normalized,
  };
}

export interface SplitCapture {
  /** The first link in the text, or null when there is none. */
  url: ParsedUrlResult | null;
  /** Everything else (later links stay here), or null when empty. */
  note: string | null;
}

// Bare hosts ("example.com/jobs") only count as links with a common TLD, so
// words like "node.js" or "e.g." in a note aren't mistaken for links.
const COMMON_TLDS = new Set([
  'com', 'org', 'net', 'edu', 'gov', 'io', 'co', 'ai', 'app', 'dev', 'me',
  'ly', 'gl', 'gg', 'tv', 'fm', 'us', 'uk', 'ca', 'au', 'de', 'fr', 'in',
  'info', 'biz', 'xyz', 'site', 'blog', 'news', 'shop', 'store', 'page', 'link',
]);

const URL_TOKEN = /(?:https?:\/\/|www\.)[^\s<>"]+|\b[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.([a-zA-Z]{2,})(?:[/?#][^\s<>"]*)?/gi;

/** Trims sentence punctuation that follows a link ("see example.com." or "(example.com)"). */
function trimTrailingPunctuation(token: string): string {
  let t = token.replace(/[.,;:!?'"’”]+$/, '');
  while (t.endsWith(')') && (t.match(/\(/g)?.length ?? 0) < (t.match(/\)/g)?.length ?? 0)) {
    t = t.slice(0, -1).replace(/[.,;:!?'"’”]+$/, '');
  }
  return t;
}

/**
 * Splits free text from the capture box into its first link and the note.
 * Only the first link is used; any later links stay in the note as text.
 */
export function splitCaptureText(raw: string): SplitCapture {
  const text = raw.replace(/\r\n?/g, '\n');
  for (const match of text.matchAll(URL_TOKEN)) {
    const isBare = !/^(https?:\/\/|www\.)/i.test(match[0]);
    if (isBare && !COMMON_TLDS.has((match[1] ?? '').toLowerCase())) continue;
    // Skip the domain part of an email address.
    if (isBare && match.index! > 0 && text[match.index! - 1] === '@') continue;

    const token = trimTrailingPunctuation(match[0]);
    const parsed = parseAndNormalizeUrl(token);
    if (!parsed.valid) continue;

    const rest = text.slice(0, match.index) + text.slice(match.index! + token.length);
    return { url: parsed, note: tidyNote(rest) };
  }
  return { url: null, note: tidyNote(text) };
}

function tidyNote(text: string): string | null {
  const tidy = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return tidy || null;
}
