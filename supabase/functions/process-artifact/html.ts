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
  '&apos;': "'",
  '&nbsp;': ' ',
};

function decodeEntities(text: string): string {
  return text
    .replace(
      /&(amp|lt|gt|quot|apos|#39|#x27|nbsp);/gi,
      (match) => ENTITY_MAP[match.toLowerCase()] ?? match
    )
    .replace(/&#(\d+);/g, (match, dec) => safeCodePoint(Number(dec)) ?? match)
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => safeCodePoint(parseInt(hex, 16)) ?? match);
}

function safeCodePoint(code: number): string | undefined {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return undefined;
  try {
    return String.fromCodePoint(code);
  } catch {
    return undefined;
  }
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
    const remaining = 4000 - total;
    if (remaining <= 0) break;
    snippets.push(content.slice(0, remaining));
    total += Math.min(content.length, remaining);
  }
  return snippets.join('\n');
}

const MAX_BODY_TEXT_CHARS = 20_000;
// If the <main>/<article> region yields less text than this, it was probably
// a stub (e.g. an empty app shell), so fall back to the whole <body>.
const MIN_MAIN_TEXT_CHARS = 300;

function removeElements(html: string, tags: string[]): string {
  let out = html;
  for (const tag of tags) {
    out = out.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, 'gi'), ' ');
  }
  return out;
}

/** Outer slice from the first `<tag ...>` to the last `</tag>`, or '' if absent. */
function sliceRegion(html: string, tag: string): string {
  const open = html.search(new RegExp(`<${tag}\\b`, 'i'));
  if (open === -1) return '';
  const closeRe = new RegExp(`<\\/${tag}\\s*>`, 'gi');
  let lastClose = -1;
  let m: RegExpExecArray | null;
  while ((m = closeRe.exec(html)) !== null) {
    lastClose = m.index + m[0].length;
  }
  return lastClose > open ? html.slice(open, lastClose) : '';
}

function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|dd|dt|blockquote|pre)\s*>/gi, '\n')
    // Quoted attribute values may legally contain '>' (e.g. Wikipedia's
    // data-mw JSON), so skip over them rather than ending the tag early.
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ' ');

  return decodeEntities(withBreaks)
    .replace(/[ \t\f\v\r]+/g, ' ')
    .replace(/ *\n[\s]*/g, '\n')
    .trim();
}

function extractVisibleText(html: string): string {
  // Never useful as text anywhere on the page.
  const cleaned = removeElements(html.replace(/<!--[\s\S]*?-->/g, ' '), [
    'script',
    'style',
    'noscript',
    'svg',
    'template',
    'iframe',
    'select',
  ])
    // Any of these still open had no closing tag, usually because the HTML
    // was cut off at the size limit mid-block (e.g. Facebook's >1 MB pages).
    // Drop everything from there to the end rather than leak its code as text.
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*$/i, ' ');

  // Prefer the page's main content region. Inside it, keep <header>/<footer>
  // (an article header often carries the post or event date) but drop
  // navigation, sidebars and forms.
  for (const tag of ['main', 'article']) {
    const region = sliceRegion(cleaned, tag);
    if (!region) continue;
    const text = htmlToText(removeElements(region, ['nav', 'aside', 'form']));
    if (text.length >= MIN_MAIN_TEXT_CHARS) {
      return text.slice(0, MAX_BODY_TEXT_CHARS);
    }
  }

  // Fallback: whole body minus site-wide chrome.
  const body = sliceRegion(cleaned, 'body') || cleaned;
  return htmlToText(
    removeElements(body, ['nav', 'header', 'footer', 'aside', 'form'])
  ).slice(0, MAX_BODY_TEXT_CHARS);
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

    const rawHtml = (await response.text()).slice(0, 1_000_000);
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
