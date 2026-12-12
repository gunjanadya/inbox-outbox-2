import { useState, type FormEvent } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface OnboardingTopicsScreenProps {
  userId: string;
  onComplete: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function OnboardingTopicsScreen({
  userId,
  onComplete,
  onSignOut,
}: OnboardingTopicsScreenProps) {
  const [topicInput, setTopicInput] = useState('');
  const [topics, setTopics] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addTopic() {
    setError(null);
    const trimmed = topicInput.trim();
    if (!trimmed) return;

    if (trimmed.toLowerCase() === 'uncategorized') {
      setError('"Uncategorized" is already included automatically as your fallback topic.');
      return;
    }

    const alreadyExists = topics.some(
      (t) => t.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      setError(`"${trimmed}" is already in your list.`);
      return;
    }

    setTopics((prev) => [...prev, trimmed]);
    setTopicInput('');
  }

  function handleAddSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    addTopic();
  }

  function removeTopic(name: string) {
    setTopics((prev) => prev.filter((t) => t !== name));
  }

  async function handleFinish() {
    setError(null);

    // Include any uncommitted text currently typed in the input box.
    const pending = topicInput.trim();
    const finalTopics = [...topics];
    if (
      pending &&
      pending.toLowerCase() !== 'uncategorized' &&
      !finalTopics.some((t) => t.toLowerCase() === pending.toLowerCase())
    ) {
      finalTopics.push(pending);
    }

    if (finalTopics.length === 0) {
      setError('Add at least one topic so AI knows how to sort your links.');
      return;
    }

    setSaving(true);
    try {
      const { data: existingTopics, error: fetchTopicsError } = await supabase
        .from('topics')
        .select('name')
        .eq('user_id', userId);

      if (fetchTopicsError) throw fetchTopicsError;

      const existingLower = new Set(
        (existingTopics ?? []).map((t) => t.name.trim().toLowerCase())
      );

      const rows = finalTopics
        .filter((name) => !existingLower.has(name.toLowerCase()))
        .map((name) => ({
          user_id: userId,
          name,
          is_system: false,
        }));

      if (rows.length > 0) {
        const { error: insertError } = await supabase.from('topics').insert(rows);
        if (insertError) throw insertError;
      }

      const { error: profileError } = await supabase
        .from('user_profiles')
        .update({ onboarding_completed: true })
        .eq('user_id', userId);

      if (profileError) throw profileError;

      await onComplete();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save your topics. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-black">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-neutral-100">Set up your topics</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-neutral-400">
              Add the topics you want your captured links sorted into (for example: Jobs,
              Events, Apartments, Crafts). You can edit these later anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="shrink-0 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            Sign out
          </button>
        </div>

        <form onSubmit={handleAddSubmit} className="flex gap-2">
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="Enter a topic name..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-neutral-400"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        <div className="mt-4 min-h-14 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 dark:border-neutral-700 dark:bg-neutral-800/50">
          {topics.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-neutral-500">
              No custom topics added yet. Type a topic above and press Add.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {topics.map((topic) => (
                <span
                  key={topic}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
                >
                  {topic}
                  <button
                    type="button"
                    onClick={() => removeTopic(topic)}
                    aria-label={`Remove ${topic}`}
                    className="rounded-full p-0.5 hover:bg-slate-700 dark:hover:bg-neutral-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-neutral-400">
          An <span className="font-medium text-slate-700 dark:text-neutral-200">Uncategorized</span> topic is
          always included automatically for low-confidence items.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleFinish()}
          disabled={saving}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Save topics &amp; continue
        </button>
      </div>
    </div>
  );
}
