import { useState, type FormEvent } from 'react';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Topic } from '../types';

interface TopicManagerProps {
  userId: string;
  topics: Topic[];
  onTopicsChanged: () => Promise<void>;
}

export function TopicManager({
  userId,
  topics,
  onTopicsChanged,
}: TopicManagerProps) {
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sortedTopics = [...topics].sort((a, b) => {
    if (a.is_system !== b.is_system) return a.is_system ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  function isDuplicateName(name: string, excludeId?: string): boolean {
    const lower = name.trim().toLowerCase();
    return topics.some(
      (t) => t.id !== excludeId && t.name.trim().toLowerCase() === lower
    );
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = newName.trim();
    if (!trimmedName) {
      setError('Topic name cannot be blank.');
      return;
    }

    if (trimmedName.toLowerCase() === 'uncategorized' || isDuplicateName(trimmedName)) {
      setError(`A topic named "${trimmedName}" already exists.`);
      return;
    }

    setCreating(true);
    try {
      const { error: insertError } = await supabase.from('topics').insert({
        user_id: userId,
        name: trimmedName,
        description: newDescription.trim() || null,
        is_system: false,
      });

      if (insertError) throw insertError;
      setNewName('');
      setNewDescription('');
      await onTopicsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create topic.');
    } finally {
      setCreating(false);
    }
  }

  function startEditing(topic: Topic) {
    setError(null);
    setConfirmDeleteId(null);
    setEditingId(topic.id);
    setEditName(topic.name);
    setEditDescription(topic.description ?? '');
  }

  async function handleSaveEdit(topicId: string) {
    setError(null);
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setError('Topic name cannot be blank.');
      return;
    }
    if (
      trimmedName.toLowerCase() === 'uncategorized' ||
      isDuplicateName(trimmedName, topicId)
    ) {
      setError(`A topic named "${trimmedName}" already exists.`);
      return;
    }

    setSavingId(topicId);
    try {
      const { error: updateError } = await supabase
        .from('topics')
        .update({
          name: trimmedName,
          description: editDescription.trim() || null,
        })
        .eq('id', topicId);

      if (updateError) throw updateError;
      setEditingId(null);
      await onTopicsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update topic.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(topicId: string) {
    setError(null);
    setDeletingId(topicId);
    try {
      const { error: rpcError } = await supabase.rpc(
        'delete_topic_and_reassign',
        { target_topic_id: topicId }
      );
      if (rpcError) throw rpcError;
      setConfirmDeleteId(null);
      await onTopicsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete topic.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="space-y-4">
      <section className="rounded-2xl card p-5">
        <h2 className="text-base font-semibold text-fg">Manage topics</h2>
        <p className="mt-1 text-xs text-fg-subtle">
          Add optional descriptions to help AI sort links more accurately. Deleting a
          topic moves its items to Uncategorized.
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New topic name (e.g. Apartments)"
            className="w-full rounded-lg field px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Optional description (e.g. Rental listings & housing search)"
            className="w-full rounded-lg field px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg btn-primary px-3.5 py-2 text-xs"
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Add topic
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg notice-danger px-3 py-2 text-xs"
          >
            {error}
          </div>
        )}

        <div className="mt-5 divide-y divide-line-soft border-t border-line-soft">
          {sortedTopics.map((topic) => {
            const isEditing = editingId === topic.id;
            const isConfirmingDelete = confirmDeleteId === topic.id;

            return (
              <div key={topic.id} className="py-3">
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg field px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Optional description for AI sorting..."
                      className="w-full rounded-lg field px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={savingId === topic.id}
                        onClick={() => void handleSaveEdit(topic.id)}
                        className="inline-flex items-center gap-1 rounded-lg btn-primary px-3 py-1.5 text-xs"
                      >
                        {savingId === topic.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg btn-secondary px-3 py-1.5 text-xs"
                      >
                        <X className="h-3 w-3" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-fg">
                          {topic.name}
                        </p>
                        {topic.is_system && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-fg-subtle">
                            System default
                          </span>
                        )}
                      </div>
                      {topic.description && (
                        <p className="mt-0.5 text-xs text-fg-subtle">
                          {topic.description}
                        </p>
                      )}
                    </div>

                    {!topic.is_system && (
                      <div className="flex shrink-0 items-center gap-1">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === topic.id}
                              onClick={() => void handleDelete(topic.id)}
                              className="rounded-lg bg-danger-solid px-2.5 py-1 text-xs font-medium text-on-tone hover:bg-danger-solid-hover disabled:opacity-60"
                            >
                              {deletingId === topic.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-line-strong px-2 py-1 text-xs text-fg-muted hover:bg-subtle"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditing(topic)}
                              aria-label={`Edit ${topic.name}`}
                              className="rounded-lg p-1.5 text-fg-faint hover:bg-muted hover:text-fg-muted"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(topic.id)}
                              aria-label={`Delete ${topic.name}`}
                              className="rounded-lg p-1.5 text-fg-faint hover:bg-danger-soft hover:text-danger-icon"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
