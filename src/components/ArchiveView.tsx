import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Artifact, ArtifactStatus, Topic } from '../types';
import { ArtifactCard } from './ArtifactCard';

interface ArchiveViewProps {
  artifacts: Artifact[];
  topics: Topic[];
  onBack: () => void;
}

type ArchiveFilter = 'all' | Exclude<ArtifactStatus, 'active'>;

const FILTERS: Array<{ id: ArchiveFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'completed', label: 'Completed' },
  { id: 'expired', label: 'Expired' },
  { id: 'redundant', label: 'Redundant' },
];

export function ArchiveView({ artifacts, topics, onBack }: ArchiveViewProps) {
  const [filter, setFilter] = useState<ArchiveFilter>('all');

  const inactiveArtifacts = artifacts.filter((a) => a.status !== 'active');
  const filteredArtifacts =
    filter === 'all'
      ? inactiveArtifacts
      : inactiveArtifacts.filter((a) => a.status === filter);

  const topicMap = new Map(topics.map((t) => [t.id, t.name]));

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
        <span className="text-xs text-slate-500 dark:text-neutral-400">
          {inactiveArtifacts.length} archived
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">Archive</h2>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              filter === f.id
                ? 'bg-slate-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredArtifacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
          No archived items{filter === 'all' ? ' yet' : ` with status ${filter}`}.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredArtifacts.map((item) => (
            <ArtifactCard
              key={item.id}
              artifact={item}
              topicName={
                item.topic_id ? topicMap.get(item.topic_id) : 'Uncategorized'
              }
              showStatusBadge
            />
          ))}
        </div>
      )}
    </main>
  );
}
