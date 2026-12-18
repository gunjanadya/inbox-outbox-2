import { useState, type FormEvent } from 'react';
import { CalendarClock, Loader2, X } from 'lucide-react';
import type { Artifact } from '../types';
import { artifactTitle } from '../lib/artifact';
import { dateInputValueFromToday, fromDateInputValue } from '../lib/dates';

interface PastDeadlineModalProps {
  artifact: Artifact;
  onClose: () => void;
  /** Makes the item active with this due date (null clears it). */
  onReactivate: (deadline: string | null) => Promise<void>;
}

/**
 * Shown when "Make Active" is tapped on an archived item whose deadline has
 * already passed. Without a new due date, the automatic expiry would put it
 * straight back in the archive on the next load.
 */
export function PastDeadlineModal({ artifact, onClose, onReactivate }: PastDeadlineModalProps) {
  // Suggest the app's usual minimum: two days from today.
  const [deadlineInput, setDeadlineInput] = useState(() => dateInputValueFromToday(2));
  const [saving, setSaving] = useState<'set' | 'clear' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const title = artifactTitle(artifact);
  const wasDue = artifact.deadline ? new Date(artifact.deadline).toLocaleDateString() : '';

  async function save(kind: 'set' | 'clear', deadline: string | null) {
    setSaving(kind);
    setError(null);
    try {
      await onReactivate(deadline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not make this item active.');
      setSaving(null);
    }
  }

  function handleSet(e: FormEvent) {
    e.preventDefault();
    const next = fromDateInputValue(deadlineInput);
    if (!next) {
      setError('Please pick a date.');
      return;
    }
    // Stored as 23:59:59 that day, so today still counts as not yet past.
    if (new Date(next).getTime() <= Date.now()) {
      setError('Pick today or a later date, or clear the due date.');
      return;
    }
    void save('set', next);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-backdrop p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="past-deadline-title"
    >
      <div className="w-full max-w-md rounded-t-2xl border border-line bg-surface p-6 shadow-xl sm:rounded-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-warning-icon" />
            <h2 id="past-deadline-title" className="text-base font-semibold text-fg">
              Looks like this was due in the past.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-fg-faint hover:bg-muted hover:text-fg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-fg-subtle">
          <span className="font-medium text-fg-muted">{title}</span> was due {wasDue}. Set a new
          due date or clear it to make the item active again.
        </p>

        <form onSubmit={handleSet} noValidate className="mt-4 space-y-3">
          <div>
            <label htmlFor="past-deadline-input" className="field-label">
              New Due Date
            </label>
            <input
              id="past-deadline-input"
              type="date"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              className="w-full rounded-lg field px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-lg notice-danger px-3 py-2 text-xs">
              {error}
            </div>
          )}

          {/* Two equal halves across the full width. */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void save('clear', null)}
              disabled={saving !== null}
              className="inline-flex items-center justify-center gap-2 rounded-lg btn-secondary bg-surface px-3 py-2 text-center text-sm"
            >
              {saving === 'clear' && <Loader2 className="h-4 w-4 animate-spin" />}
              Clear Due Date
            </button>
            <button
              type="submit"
              disabled={saving !== null}
              className="inline-flex items-center justify-center gap-2 rounded-lg btn-primary px-3 py-2 text-center text-sm"
            >
              {saving === 'set' && <Loader2 className="h-4 w-4 animate-spin" />}
              Set New Due Date
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
