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
    <main className="rounded-2xl card p-6">
      <h2 className="text-base font-semibold text-fg">Capture a link</h2>
      <p className="mt-1 text-xs text-fg-subtle">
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
            className="w-full rounded-lg field px-3.5 py-2.5 text-sm"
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
            className="w-full rounded-lg field px-3.5 py-2 text-sm"
          />
        </div>

        {validationError && (
          <div
            role="alert"
            className="rounded-lg notice-danger px-3 py-2 text-xs"
          >
            {validationError}
          </div>
        )}

        {duplicateMatch && (
          <div
            role="status"
            className="rounded-xl notice-warning p-3.5 text-xs"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-icon" />
              <div className="flex-1">
                <p className="font-medium">
                  This URL is already active in your inbox.
                </p>
                <p className="mt-0.5 text-warning-fg">
                  Captured on{' '}
                  {new Date(duplicateMatch.capturedAt).toLocaleDateString()}.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSaveAnyway()}
                    className="rounded-lg bg-warning-solid px-3 py-1.5 text-xs font-medium text-on-tone hover:bg-warning-solid-hover disabled:opacity-60"
                  >
                    Save anyway
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setDuplicateMatch(null)}
                    className="rounded-lg border border-warning-line bg-surface px-3 py-1.5 text-xs font-medium text-warning-fg hover:bg-warning-soft"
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
            className="flex items-center gap-2 rounded-lg notice-success px-3 py-2 text-xs font-medium"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success-icon" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex gap-2.5 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg btn-primary px-4 py-2.5 text-sm"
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
            className="inline-flex items-center justify-center gap-1.5 rounded-lg btn-secondary bg-surface px-4 py-2.5 text-sm"
          >
            View inbox
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </main>
  );
}
