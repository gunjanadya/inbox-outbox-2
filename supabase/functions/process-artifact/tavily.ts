import type { FetchedPageMetadata } from './html.ts';

/**
 * Fallback for pages our plain fetch can't read (JavaScript-built pages such
 * as TikTok, or huge script-only pages such as Facebook): Tavily Extract
 * renders the page on its side and returns its text.
 * Docs: https://docs.tavily.com/documentation/api-reference/endpoint/extract
 */

const TAVILY_EXTRACT_URL = 'https://api.tavily.com/extract';
const MAX_TEXT_CHARS = 20_000;
// Below this much page text, the direct fetch is treated as having failed.
const MIN_DIRECT_TEXT_CHARS = 300;
const TIMEOUT_SECONDS = 25;

export function needsRenderedFallback(metadata: FetchedPageMetadata): boolean {
  return metadata.bodyText.trim().length < MIN_DIRECT_TEXT_CHARS;
}

/** Returns the rendered page text, or null if Tavily is unavailable or fails. */
export async function extractWithTavily(url: string): Promise<string | null> {
  if (!/^https?:\/\//i.test(url)) return null;

  const apiKey = Deno.env.get('TAVILY_API_KEY');
  if (!apiKey) {
    console.warn('TAVILY_API_KEY not set; skipping rendered-page fallback.');
    return null;
  }

  try {
    const response = await fetch(TAVILY_EXTRACT_URL, {
      method: 'POST',
      // A little longer than Tavily's own timeout, so it can report a failure.
      signal: AbortSignal.timeout((TIMEOUT_SECONDS + 5) * 1000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        urls: [url],
        // Advanced renders JavaScript; basic failed on TikTok in testing.
        extract_depth: 'advanced',
        format: 'text',
        timeout: TIMEOUT_SECONDS,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error(`Tavily HTTP ${response.status}:`, errBody.slice(0, 300));
      return null;
    }

    const payload = await response.json();
    const result = Array.isArray(payload?.results) ? payload.results[0] : null;
    const text =
      typeof result?.raw_content === 'string' ? result.raw_content.trim() : '';

    if (!text) {
      console.warn('Tavily returned no content:', {
        url,
        failed: payload?.failed_results,
      });
      return null;
    }

    return text.slice(0, MAX_TEXT_CHARS);
  } catch (err) {
    console.error('Tavily request failed:', err);
    return null;
  }
}
