import { CheckCircle2, Clock, Folder } from 'lucide-react';
import { isWithinNextThreeCalendarDays } from '../lib/dates';
import type { Artifact, Topic } from '../types';
import { ArtifactCard } from './ArtifactCard';

interface InboxOverviewProps {
  artifacts: Artifact[];
  topics: Topic[];
  onRetryAi: (artifactId: string) => Promise<void>;
  onEditArtifact: (artifact: Artifact) => void;
  onCompleteArtifact: (artifactId: string) => Promise<void>;
  onConfirmSuggestion: (artifactId: string) => Promise<void>;
  /** Which part of the inbox is showing; owned by App so the bottom bar can go back to the topic list. */
  selected: InboxSelection;
  onSelect: (selection: InboxSelection) => void;
}

export type InboxSelection =
  | { kind: 'overview' }
  | { kind: 'time_sensitive' }
  | { kind: 'topic'; topicId: string };

export function InboxOverview({
  artifacts,
  topics,
  onRetryAi,
  onEditArtifact,
  onCompleteArtifact,
  onConfirmSuggestion,
  selected,
  onSelect: setSelected,
}: InboxOverviewProps) {

  const activeArtifacts = artifacts.filter((a) => a.status === 'active');
  const timeSensitiveArtifacts = activeArtifacts
    .filter((a) => isWithinNextThreeCalendarDays(a.deadline))
    .sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const db = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return da - db;
    });

  const sortedTopics = [...topics].sort((a, b) => {
    if (a.is_system !== b.is_system) return a.is_system ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  if (selected.kind === 'overview') {
    return (
      <main className="space-y-4">
        {timeSensitiveArtifacts.length === 0 ? (
          <div className="flex w-full items-center justify-between rounded-2xl border border-success-line bg-success-soft/70 p-4 text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-success-strong text-success-fg">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-fg">
                  Nothing Time-Sensitive Pending
                </p>
                <p className="text-xs text-fg-subtle">
                  Due within the next 3 calendar days
                </p>
              </div>
            </div>
            <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-success-fg shadow-xs">
              0
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSelected({ kind: 'time_sensitive' })}
            className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
              timeSensitiveArtifacts.length > 5
                ? 'border-danger-line bg-danger-soft/70 hover:bg-danger-soft'
                : 'border-warning-line bg-warning-soft/70 hover:bg-warning-soft'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  timeSensitiveArtifacts.length > 5
                    ? 'bg-danger-strong text-danger-fg'
                    : 'bg-warning-strong text-warning-fg'
                }`}
              >
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-fg">
                  Time-Sensitive
                </p>
                <p className="text-xs text-fg-subtle">
                  Due within the next 3 calendar days
                </p>
              </div>
            </div>
            <span
              className={`rounded-full bg-surface px-2.5 py-1 text-xs font-semibold shadow-xs ${
                timeSensitiveArtifacts.length > 5
                  ? 'text-danger-fg'
                  : 'text-warning-fg'
              }`}
            >
              {timeSensitiveArtifacts.length}
            </span>
          </button>
        )}

        <section className="rounded-2xl card p-4">
          <h2 className="mb-3 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
            Topics
          </h2>
          <div className="divide-y divide-line-soft">
            {sortedTopics.map((topic) => {
              const count = activeArtifacts.filter((a) =>
                topic.is_system
                  ? a.topic_id === topic.id || a.topic_id === null
                  : a.topic_id === topic.id
              ).length;

              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelected({ kind: 'topic', topicId: topic.id })}
                  className="flex w-full items-center justify-between py-3 text-left transition hover:bg-subtle"
                >
                  <div className="flex items-center gap-2.5">
                    <Folder className="h-4 w-4 text-fg-faint" />
                    <span className="text-sm font-medium text-fg">
                      {topic.name}
                    </span>
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-fg-muted">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    );
  }

  const currentTopic =
    selected.kind === 'topic'
      ? topics.find((t) => t.id === selected.topicId) ?? null
      : null;

  const visibleItems =
    selected.kind === 'time_sensitive'
      ? timeSensitiveArtifacts
      : activeArtifacts.filter((a) =>
          currentTopic?.is_system
            ? a.topic_id === currentTopic.id || a.topic_id === null
            : a.topic_id === selected.topicId
        );

  const topicMap = new Map(topics.map((t) => [t.id, t.name]));
  const isUncategorizedView = selected.kind === 'topic' && !!currentTopic?.is_system;

  // Uncategorized: best guesses to confirm first, still-processing next,
  // errors (parse/rate-limit failures, or no guess at all) last.
  function uncategorizedRank(a: Artifact): number {
    if (a.ai_status === 'pending') return 1;
    if (a.ai_status === 'completed' && a.suggested_topic_id && topicMap.has(a.suggested_topic_id)) {
      return 0;
    }
    return 2;
  }

  const orderedItems = isUncategorizedView
    ? [...visibleItems].sort((a, b) => uncategorizedRank(a) - uncategorizedRank(b))
    : visibleItems;

  return (
    <main className="space-y-4">
      <h2 className="text-base font-semibold text-fg">
        {selected.kind === 'time_sensitive'
          ? 'Time-Sensitive (Next 3 Days)'
          : currentTopic?.name ?? 'Topic'}
      </h2>

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-xs text-fg-subtle">
          No active items here yet.
        </div>
      ) : (
        <div className="space-y-3">
          {orderedItems.map((item) => (
            <ArtifactCard
              key={item.id}
              artifact={item}
              topicName={
                selected.kind === 'time_sensitive'
                  ? item.topic_id
                    ? topicMap.get(item.topic_id) ?? 'Uncategorized'
                    : 'Uncategorized'
                  : undefined
              }
              onEdit={onEditArtifact}
              onComplete={onCompleteArtifact}
              onRetryAi={onRetryAi}
              suggestedTopicName={
                isUncategorizedView && item.suggested_topic_id
                  ? topicMap.get(item.suggested_topic_id)
                  : undefined
              }
              onConfirmSuggestion={isUncategorizedView ? onConfirmSuggestion : undefined}
              flagMissingSuggestion={isUncategorizedView}
            />
          ))}
        </div>
      )}
    </main>
  );
}
