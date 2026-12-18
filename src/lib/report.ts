/**
 * Where "Report the Problem" emails go. Set VITE_SUPPORT_EMAIL in .env.local
 * (local) and in Vercel's environment variables (production). When it isn't
 * set, the report link is hidden.
 */
export const SUPPORT_EMAIL: string = (import.meta.env.VITE_SUPPORT_EMAIL ?? '').trim();

/** Reads message/code/details/hint from an Error or a Supabase error object. */
function describeError(err: unknown): string[] {
  if (!err || typeof err !== 'object') return [`Error: ${String(err)}`];
  const e = err as Record<string, unknown>;
  const lines: string[] = [];
  for (const key of ['message', 'code', 'details', 'hint'] as const) {
    const value = e[key];
    if (typeof value === 'string' && value) {
      lines.push(`${key[0].toUpperCase()}${key.slice(1)}: ${value}`);
    }
  }
  return lines.length ? lines : ['Error: (no details)'];
}

/**
 * A mailto: link for a pre-filled problem report, or null when no support
 * address is configured. It carries the technical error, where it happened
 * and the browser, never the user's note text.
 */
export function problemReportHref(action: string, err: unknown, context: string[] = []): string | null {
  if (!SUPPORT_EMAIL) return null;
  const body = [
    `What I was doing: ${action}`,
    '',
    '(Add anything else that would help here.)',
    '',
    '--- Error details ---',
    ...describeError(err),
    ...context,
    `Time: ${new Date().toString()}`,
    `Page: ${window.location.href}`,
    `Browser: ${navigator.userAgent}`,
  ].join('\n');
  const subject = `Inbox/Outbox problem: ${action}`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
