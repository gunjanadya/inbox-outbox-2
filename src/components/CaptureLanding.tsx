import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Send, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { parseAndNormalizeUrl } from '../lib/url';
import type { Artifact } from '../types';

interface DuplicateMatch {
  id: string;
  url: string;
  normalizedUrl: string;
  note: string | null;
  capturedAt: string;
}

interface CaptureLandingProps {
  userId: string;
  uncategorizedTopicId: string | null;
  onArtifactCreated: (artifact: Artifact) => void;
  onViewInbox: () => void;
}

export function CaptureLanding({
  userId,
  uncategorizedTopicId,
  onArtifactCreated,
  onViewInbox,
}: CaptureLandingProps) {
  const [urlInput, setUrlInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [duplicateMatch, setDuplicateMatch] = useState<DuplicateMatch | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function insertArtifact(
    url: string,
    normalizedUrl: string,
    note: string | null
  ) {
    const { data, error } = await supabase
      .from('artifacts')
      .insert({
        user_id: userId,
        url,
        normalized_url: normalizedUrl,
        note,
        topic_id: uncategorizedTopicId,
        status: 'active',
        ai_status: 'pending',
      })
      .select('*')
      .single();

    if (error) throw error;

    const created = data as Artifact;
    onArtifactCreated(created);
    setUrlInput('');
    setNoteInput('');
    setDuplicateMatch(null);
    setValidationError(null);
    setSavedNotice('Saved to inbox! Organizing in the background...');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidationError(null);
    setSavedNotice(null);

    const parsed = parseAndNormalizeUrl(urlInput);
    if (!parsed.valid) {
      setDuplicateMatch(null);
      setValidationError(parsed.error);
      return;
    }

    const trimmedNote = noteInput.trim() || null;
    setSubmitting(true);
    try {
      const { data: existing, error: dupError } = await supabase
        .from('artifacts')
        .select('id, url, captured_at')
        .eq('user_id', userId)
        .eq('status', 'active')
        .eq('normalized_url', parsed.normalizedUrl)
        .order('captured_at', { ascending: false })
        .limit(1);

      if (dupError) throw dupError;

      if (existing && existing.length > 0) {
        setDuplicateMatch({
          id: existing[0].id as string,
          url: parsed.url,
          normalizedUrl: parsed.normalizedUrl,
          note: trimmedNote,
          capturedAt: existing[0].captured_at as string,
        });
        return;
      }

      await insertArtifact(parsed.url, parsed.normalizedUrl, trimmedNote);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to save link. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveAnyway() {
    if (!duplicateMatch) return;
    setSubmitting(true);
    setValidationError(null);
    try {
      await insertArtifact(
        duplicateMatch.url,
        duplicateMatch.normalizedUrl,
        duplicateMatch.note
      );
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Failed to save link. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">Capture a link</h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
        Paste any URL you want to act on later. No sorting required.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
        <div>
          <label htmlFor="capture-url" className="sr-only">
            URL
          </label>
          <input
            id="capture-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (validationError) setValidationError(null);
              if (duplicateMatch) setDuplicateMatch(null);
              if (savedNotice) setSavedNotice(null);
            }}
            placeholder="https://example.com/..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-neutral-400"
          />
        </div>

        <div>
          <label htmlFor="capture-note" className="sr-only">
            Optional note
          </label>
          <input
            id="capture-note"
            type="text"
            value={noteInput}
            onChange={(e) => {
              setNoteInput(e.target.value);
              if (duplicateMatch) setDuplicateMatch(null);
              if (savedNotice) setSavedNotice(null);
            }}
            placeholder="Optional note (e.g. why I saved this)..."
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-neutral-400"
          />
        </div>

        {validationError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {validationError}
          </div>
        )}

        {duplicateMatch && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="flex-1">
                <p className="font-medium">
                  This URL is already active in your inbox.
                </p>
                <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                  Captured on{' '}
                  {new Date(duplicateMatch.capturedAt).toLocaleDateString()}.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSaveAnyway()}
                    className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-60 dark:bg-amber-400 dark:text-neutral-950 dark:hover:bg-amber-300"
                  >
                    Save anyway
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setDuplicateMatch(null)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100/60 dark:border-amber-800 dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex gap-2.5 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-neutral-700 dark:text-neutral-100 dark:hover:bg-neutral-600"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Send to inbox
          </button>

          <button
            type="button"
            onClick={onViewInbox}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            View inbox
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </main>
  );
}
