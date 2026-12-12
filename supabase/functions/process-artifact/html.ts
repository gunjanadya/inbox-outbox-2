export interface FetchedPageMetadata {
  fetchOk: boolean;
  finalUrl: string;
  pageTitle: string;
  faviconUrl: string;
  metaDescription: string;
  jsonLdSnippets: string;
  bodyText: string;
}

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&nbsp;': ' ',
};

function decodeEntities(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|#39|#x27|nbsp);/gi,
    (match) => ENTITY_MAP[match.toLowerCase()] ?? match
  );
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]'
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) {
    return true;
  }
  if (/^169\.254\./.test(host)) {
    return true;
  }
  const match172 = host.match(/^172\.(\d+)\./);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function defaultFavicon(hostname: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`;
}

function extractMetaContent(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
      new RegExp(
        `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
        'i'
      ),
      new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
        'i'
      ),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        return decodeEntities(match[1].replace(/\s+/g, ' ').trim());
      }
    }
  }
  return '';
}

function extractTitle(html: string, fallbackHost: string): string {
  const ogTitle = extractMetaContent(html, ['og:title', 'twitter:title']);
  if (ogTitle) return ogTitle.slice(0, 200);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    const cleaned = decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim());
    if (cleaned) return cleaned.slice(0, 200);
  }
  return fallbackHost;
}

function extractFavicon(html: string, baseUrl: string, fallbackHost: string): string {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const relMatch = tag.match(/\brel=["']([^"']+)["']/i);
    const rel = relMatch?.[1]?.toLowerCase() ?? '';
    if (!/\b(icon|shortcut icon|apple-touch-icon)\b/.test(rel)) continue;

    const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
    if (!hrefMatch?.[1]) continue;

    try {
      const resolved = new URL(hrefMatch[1].trim(), baseUrl);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        return resolved.toString();
      }
    } catch {
      // Fall through to default favicon
    }
  }
  return defaultFavicon(fallbackHost);
}

function extractJsonLd(html: string): string {
  const matches = [
    ...html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    ),
  ];
  const snippets: string[] = [];
  let total = 0;
  for (const m of matches.slice(0, 3)) {
    const content = (m[1] ?? '').replace(/\s+/g, ' ').trim();
    if (!content) continue;
    const remaining = 2000 - total;
    if (remaining <= 0) break;
    snippets.push(content.slice(0, remaining));
    total += Math.min(content.length, remaining);
  }
  return snippets.join('\n');
}

function extractVisibleText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  return decodeEntities(stripped).replace(/\s+/g, ' ').trim().slice(0, 6000);
}

export async function fetchPageMetadata(rawUrl: string): Promise<FetchedPageMetadata> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      fetchOk: false,
      finalUrl: rawUrl,
      pageTitle: rawUrl,
      faviconUrl: '',
      metaDescription: '',
      jsonLdSnippets: '',
      bodyText: '',
    };
  }

  const fallbackHost = parsed.hostname;
  const fallbackFavicon = defaultFavicon(fallbackHost);

  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    isBlockedHost(parsed.hostname)
  ) {
    return {
      fetchOk: false,
      finalUrl: rawUrl,
      pageTitle: fallbackHost,
      faviconUrl: fallbackFavicon,
      metaDescription: '',
      jsonLdSnippets: '',
      bodyText: '',
    };
  }

  try {
    const response = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; InboxOutboxBot/1.0; +https://github.com/gunjanadya/inbox-outbox-2)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    const finalUrl = response.url || parsed.toString();
    const finalHost = new URL(finalUrl).hostname || fallbackHost;

    if (!response.ok) {
      return {
        fetchOk: false,
        finalUrl,
        pageTitle: finalHost,
        faviconUrl: defaultFavicon(finalHost),
        metaDescription: '',
        jsonLdSnippets: '',
        bodyText: '',
      };
    }

    const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('text/plain')
    ) {
      return {
        fetchOk: false,
        finalUrl,
        pageTitle: finalHost,
        faviconUrl: defaultFavicon(finalHost),
        metaDescription: '',
        jsonLdSnippets: '',
        bodyText: '',
      };
    }

    const rawHtml = (await response.text()).slice(0, 250_000);
    const pageTitle = extractTitle(rawHtml, finalHost);
    const metaDescription = extractMetaContent(rawHtml, [
      'og:description',
      'twitter:description',
      'description',
    ]);
    const faviconUrl = extractFavicon(rawHtml, finalUrl, finalHost);
    const jsonLdSnippets = extractJsonLd(rawHtml);
    const bodyText = extractVisibleText(rawHtml);

    return {
      fetchOk: bodyText.length > 0 || pageTitle !== finalHost,
      finalUrl,
      pageTitle,
      faviconUrl,
      metaDescription,
      jsonLdSnippets,
      bodyText,
    };
  } catch {
    return {
      fetchOk: false,
      finalUrl: rawUrl,
      pageTitle: fallbackHost,
      faviconUrl: fallbackFavicon,
      metaDescription: '',
      jsonLdSnippets: '',
      bodyText: '',
    };
  }
}
