import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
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
  onBack: () => void;
  onTopicsChanged: () => Promise<void>;
}

export function TopicManager({
  userId,
  topics,
  onBack,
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
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to capture
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">Manage topics</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
          Add optional descriptions to help AI sort links more accurately. Deleting a
          topic moves its items to Uncategorized.
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New topic name (e.g. Apartments)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-neutral-400"
          />
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Optional description (e.g. Rental listings & housing search)"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-neutral-400"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white"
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
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100 dark:divide-neutral-800 dark:border-neutral-800">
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:focus:border-neutral-400"
                    />
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Optional description for AI sorting..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-neutral-400"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={savingId === topic.id}
                        onClick={() => void handleSaveEdit(topic.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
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
                        <p className="text-sm font-medium text-slate-900 dark:text-neutral-100">
                          {topic.name}
                        </p>
                        {topic.is_system && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-neutral-800 dark:text-neutral-400">
                            System default
                          </span>
                        )}
                      </div>
                      {topic.description && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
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
                              className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                            >
                              {deletingId === topic.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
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
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(topic.id)}
                              aria-label={`Delete ${topic.name}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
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
