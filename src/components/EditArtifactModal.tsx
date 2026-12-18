import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  fromLocalDateTimeInputValue,
  toLocalDateTimeInputValue,
} from '../lib/dates';
import { parseAndNormalizeUrl } from '../lib/url';
import type { Artifact, ArtifactStatus, Topic } from '../types';

interface EditArtifactModalProps {
  artifact: Artifact;
  topics: Topic[];
  onClose: () => void;
  onSaved: (updated: Artifact) => void;
}

const STATUS_OPTIONS: Array<{ value: ArtifactStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'expired', label: 'Expired' },
  { value: 'redundant', label: 'Redundant' },
];

export function EditArtifactModal({
  artifact,
  topics,
  onClose,
  onSaved,
}: EditArtifactModalProps) {
  const uncategorized = topics.find((t) => t.is_system) ?? null;

  const [url, setUrl] = useState(artifact.url);
  const [pageTitle, setPageTitle] = useState(artifact.page_title ?? '');
  const [actionItem, setActionItem] = useState(artifact.action_item ?? '');
  const [note, setNote] = useState(artifact.note ?? '');
  const [topicId, setTopicId] = useState(
    artifact.topic_id ?? uncategorized?.id ?? ''
  );
  const [deadlineInput, setDeadlineInput] = useState(
    toLocalDateTimeInputValue(artifact.deadline)
  );
  const [status, setStatus] = useState<ArtifactStatus>(artifact.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sortedTopics = [...topics].sort((a, b) => {
    if (a.is_system !== b.is_system) return a.is_system ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsedUrl = parseAndNormalizeUrl(url);
    if (!parsedUrl.valid) {
      setError(parsedUrl.error);
      return;
    }

    const nextDeadline = fromLocalDateTimeInputValue(deadlineInput);
    if (deadlineInput.trim() && !nextDeadline) {
      setError('Please enter a valid deadline date and time.');
      return;
    }

    setSaving(true);
    try {
      const nextTopicId = topicId || uncategorized?.id || null;
      const { data, error: updateError } = await supabase
        .from('artifacts')
        .update({
          url: parsedUrl.url,
          normalized_url: parsedUrl.normalizedUrl,
          page_title: pageTitle.trim() || null,
          action_item: actionItem.trim() || null,
          note: note.trim() || null,
          topic_id: nextTopicId,
          // Choosing a topic by hand settles the AI's suggestion.
          ...(nextTopicId !== artifact.topic_id ? { suggested_topic_id: null } : {}),
          deadline: nextDeadline,
          status,
        })
        .eq('id', artifact.id)
        .select('*')
        .single();

      if (updateError) throw updateError;
      onSaved(data as Artifact);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save artifact changes.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-backdrop p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-artifact-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-surface p-6 shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="edit-artifact-title"
            className="text-base font-semibold text-fg"
          >
            Edit artifact
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-fg-faint hover:bg-muted hover:text-fg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div>
            <label
              htmlFor="edit-title"
              className="field-label"
            >
              Page title
            </label>
            <input
              id="edit-title"
              type="text"
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              placeholder="Page title"
              className="w-full rounded-lg field px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="edit-url"
              className="field-label"
            >
              URL
            </label>
            <input
              id="edit-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-lg field px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="edit-action-item"
              className="field-label"
            >
              Action item
            </label>
            <textarea
              id="edit-action-item"
              rows={2}
              value={actionItem}
              onChange={(e) => setActionItem(e.target.value)}
              placeholder="One-sentence action item"
              className="w-full rounded-lg field px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="edit-note"
              className="field-label"
            >
              Note
            </label>
            <input
              id="edit-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="w-full rounded-lg field px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-topic"
                className="field-label"
              >
                Topic
              </label>
              <select
                id="edit-topic"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full rounded-lg field px-3 py-2 text-sm"
              >
                {sortedTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-status"
                className="field-label"
              >
                Status
              </label>
              <select
                id="edit-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ArtifactStatus)}
                className="w-full rounded-lg field px-3 py-2 text-sm"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="edit-deadline"
                className="text-xs font-medium text-fg-muted"
              >
                Deadline
              </label>
              {deadlineInput && (
                <button
                  type="button"
                  onClick={() => setDeadlineInput('')}
                  className="text-[11px] font-medium text-fg-subtle hover:text-fg"
                >
                  Clear deadline
                </button>
              )}
            </div>
            <input
              id="edit-deadline"
              type="datetime-local"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              className="w-full rounded-lg field px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg notice-danger px-3 py-2 text-xs"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg btn-secondary bg-surface px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg btn-primary px-4 py-2 text-sm"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
