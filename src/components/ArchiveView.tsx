import { useState } from 'react';
import type { Artifact, ArtifactStatus, Topic } from '../types';
import { ArtifactCard } from './ArtifactCard';

interface ArchiveViewProps {
  artifacts: Artifact[];
  topics: Topic[];
  onMakeActive: (artifact: Artifact) => void;
}

type ArchiveFilter = 'all' | Exclude<ArtifactStatus, 'active'>;

const FILTERS: Array<{ id: ArchiveFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'completed', label: 'Completed' },
  { id: 'expired', label: 'Expired' },
  { id: 'redundant', label: 'Redundant' },
];

export function ArchiveView({ artifacts, topics, onMakeActive }: ArchiveViewProps) {
  const [filter, setFilter] = useState<ArchiveFilter>('all');

  const inactiveArtifacts = artifacts.filter((a) => a.status !== 'active');
  const filteredArtifacts =
    filter === 'all'
      ? inactiveArtifacts
      : inactiveArtifacts.filter((a) => a.status === filter);

  const topicMap = new Map(topics.map((t) => [t.id, t.name]));

  return (
    <main className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-fg">Archive</h2>
        <span className="text-xs text-fg-subtle">
          {inactiveArtifacts.length} archived
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              filter === f.id
                ? 'bg-accent text-on-accent'
                : 'border border-line-strong bg-surface text-fg-muted hover:bg-subtle'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredArtifacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-xs text-fg-subtle">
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
              onMakeActive={onMakeActive}
            />
          ))}
        </div>
      )}
    </main>
  );
}
