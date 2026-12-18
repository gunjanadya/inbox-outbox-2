import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Send, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { splitCaptureText } from '../lib/url';
import { problemReportHref } from '../lib/report';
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
  // One box for a link, a note, or both; split apart on save.
  const [captureInput, setCaptureInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  // Set only for failed saves: a mailto link with the error details.
  const [reportHref, setReportHref] = useState<string | null>(null);

  function showSaveError(err: unknown, hadLink: boolean) {
    console.error('Saving a note failed:', err);
    setValidationError('Failed to save note. Please try again.');
    setReportHref(
      problemReportHref('Saving a note', err, [`Note had a link: ${hadLink ? 'yes' : 'no'}`])
    );
  }
  const [duplicateMatch, setDuplicateMatch] = useState<DuplicateMatch | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function insertArtifact(
    url: string | null,
    normalizedUrl: string | null,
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
    setCaptureInput('');
    setDuplicateMatch(null);
    setValidationError(null);
    setSavedNotice('Saved to inbox! Organizing in the background...');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidationError(null);
    setReportHref(null);
    setSavedNotice(null);

    const { url: parsed, note: trimmedNote } = splitCaptureText(captureInput);
    if (!parsed && !trimmedNote) {
      setDuplicateMatch(null);
      setValidationError('Type a note or paste a link to capture.');
      return;
    }

    setSubmitting(true);
    try {
      if (!parsed) {
        // Text-only note: nothing to compare for duplicates.
        await insertArtifact(null, null, trimmedNote);
        return;
      }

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
      showSaveError(err, Boolean(parsed));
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
      showSaveError(err, true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="rounded-2xl card p-6">
      <h2 className="text-base font-semibold text-fg">Capture a note</h2>
      <p className="mt-1 text-xs text-fg-subtle">
        Paste a link, jot down a thought, or both. No sorting required.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
        <div>
          <label htmlFor="capture-input" className="sr-only">
            Note
          </label>
          <textarea
            id="capture-input"
            rows={5}
            autoComplete="off"
            value={captureInput}
            onChange={(e) => {
              setCaptureInput(e.target.value);
              if (validationError) setValidationError(null);
              setReportHref(null);
              if (duplicateMatch) setDuplicateMatch(null);
              if (savedNotice) setSavedNotice(null);
            }}
            onKeyDown={(e) => {
              // Cmd/Ctrl+Enter saves; plain Enter adds a new line.
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Paste a link, type a note, or both..."
            className="block w-full resize-none rounded-lg field px-3.5 py-2.5 text-sm"
          />
        </div>

        {validationError && (
          <div
            role="alert"
            className="rounded-lg notice-danger px-3 py-2 text-xs"
          >
            {validationError}
            {reportHref && (
              <>
                {' '}
                <a href={reportHref} className="font-medium underline underline-offset-2">
                  Report the Problem
                </a>
              </>
            )}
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
                  This link is already active in your inbox.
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
                    className="rounded-lg btn-warning px-3 py-1.5 text-xs"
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
