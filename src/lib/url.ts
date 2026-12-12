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
