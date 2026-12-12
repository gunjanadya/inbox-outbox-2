import { useState } from 'react';
import { ArrowLeft, Clock, Folder } from 'lucide-react';
import { isWithinNextThreeCalendarDays } from '../lib/dates';
import type { Artifact, Topic } from '../types';
import { ArtifactCard } from './ArtifactCard';

interface InboxOverviewProps {
  artifacts: Artifact[];
  topics: Topic[];
  onBackToCapture: () => void;
  onRetryAi: (artifactId: string) => Promise<void>;
  onEditArtifact: (artifact: Artifact) => void;
}

type SelectedView =
  | { kind: 'overview' }
  | { kind: 'time_sensitive' }
  | { kind: 'topic'; topicId: string };

export function InboxOverview({
  artifacts,
  topics,
  onBackToCapture,
  onRetryAi,
  onEditArtifact,
}: InboxOverviewProps) {
  const [selected, setSelected] = useState<SelectedView>({ kind: 'overview' });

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
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToCapture}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to capture
          </button>
          <span className="text-xs text-slate-500">
            {activeArtifacts.length} active item{activeArtifacts.length === 1 ? '' : 's'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSelected({ kind: 'time_sensitive' })}
          className="flex w-full items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-left transition hover:bg-amber-50"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Time-Sensitive</p>
              <p className="text-xs text-slate-600">Due within the next 3 calendar days</p>
            </div>
          </div>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 shadow-xs">
            {timeSensitiveArtifacts.length}
          </span>
        </button>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Topics
          </h2>
          <div className="divide-y divide-slate-100">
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
                  className="flex w-full items-center justify-between py-3 text-left transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5">
                    <Folder className="h-4 w-4 text-slate-400" />
                    <span className="text-sm font-medium text-slate-900">
                      {topic.name}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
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

  return (
    <main className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSelected({ kind: 'overview' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All topics
        </button>
        <button
          type="button"
          onClick={onBackToCapture}
          className="text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          Capture
        </button>
      </div>

      <h2 className="text-base font-semibold text-slate-900">
        {selected.kind === 'time_sensitive'
          ? 'Time-Sensitive (Next 3 Days)'
          : currentTopic?.name ?? 'Topic'}
      </h2>

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No active items here yet.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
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
              onRetryAi={onRetryAi}
            />
          ))}
        </div>
      )}
    </main>
  );
}
