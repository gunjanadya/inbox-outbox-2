import type { Artifact, Topic } from '../types';
import { ArtifactCard } from './ArtifactCard';

interface SearchResultsProps {
  query: string;
  artifacts: Artifact[];
  topics: Topic[];
  onEditArtifact: (artifact: Artifact) => void;
  onCompleteArtifact: (artifactId: string) => Promise<void>;
  onRetryAi: (artifactId: string) => Promise<void>;
}

/** Every word of the query must appear somewhere in the item (any order, any case). */
function matches(haystack: string, words: string[]): boolean {
  return words.every((w) => haystack.includes(w));
}

export function SearchResults({
  query,
  artifacts,
  topics,
  onEditArtifact,
  onCompleteArtifact,
  onRetryAi,
}: SearchResultsProps) {
  const topicMap = new Map(topics.map((t) => [t.id, t.name]));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);

  const results = artifacts
    .filter((a) => {
      const topicName = a.topic_id ? topicMap.get(a.topic_id) ?? '' : 'Uncategorized';
      const haystack = [a.page_title, a.action_item, a.note, a.url, topicName]
        .filter(Boolean)
        .join('\n')
        .toLowerCase();
      return matches(haystack, words);
    })
    // Active items first, then newest first.
    .sort((a, b) => {
      const aActive = a.status === 'active' ? 0 : 1;
      const bActive = b.status === 'active' ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return new Date(b.captured_at).getTime() - new Date(a.captured_at).getTime();
    });

  return (
    <main className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">Search</h2>
        <span className="text-xs text-slate-500 dark:text-neutral-400">
          {results.length} result{results.length === 1 ? '' : 's'}
        </span>
      </div>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
          No items match &ldquo;{query.trim()}&rdquo;.
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((item) => {
            const active = item.status === 'active';
            return (
              <ArtifactCard
                key={item.id}
                artifact={item}
                topicName={item.topic_id ? topicMap.get(item.topic_id) ?? 'Uncategorized' : 'Uncategorized'}
                showStatusBadge={!active}
                onEdit={active ? onEditArtifact : undefined}
                onComplete={active ? onCompleteArtifact : undefined}
                onRetryAi={active ? onRetryAi : undefined}
              />
            );
          })}
        </div>
      )}
    </main>
  );
}
