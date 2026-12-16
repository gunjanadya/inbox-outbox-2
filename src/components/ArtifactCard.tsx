import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { Artifact } from '../types';

interface ArtifactCardProps {
  artifact: Artifact;
  topicName?: string;
  onEdit?: (artifact: Artifact) => void;
  onComplete?: (artifactId: string) => Promise<void>;
  onRetryAi?: (artifactId: string) => Promise<void>;
  showStatusBadge?: boolean;
  /** Name of the AI's suggested topic, when the item has one. */
  suggestedTopicName?: string;
  onConfirmSuggestion?: (artifactId: string) => Promise<void>;
  /** In Uncategorized: flag finished items with no suggestion as an error. */
  flagMissingSuggestion?: boolean;
}

const STATUS_BADGE_STYLES: Record<Artifact['status'], string> = {
  active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  completed: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  expired: 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300',
  redundant: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
};

function Favicon({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-4 w-4 shrink-0 text-slate-400 dark:text-neutral-500" />;
  }

  return (
    <img
      src={src}
      alt=""
      className="h-4 w-4 shrink-0 rounded-xs object-contain"
      onError={() => setFailed(true)}
    />
  );
}

export function ArtifactCard({
  artifact,
  topicName,
  onEdit,
  onComplete,
  onRetryAi,
  showStatusBadge = false,
  suggestedTopicName,
  onConfirmSuggestion,
  flagMissingSuggestion = false,
}: ArtifactCardProps) {
  const [completing, setCompleting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function handleConfirmClick() {
    if (!onConfirmSuggestion || confirming) return;
    setConfirming(true);
    try {
      await onConfirmSuggestion(artifact.id);
    } finally {
      setConfirming(false);
    }
  }

  async function handleCompleteClick() {
    if (!onComplete || completing) return;
    setCompleting(true);
    try {
      await onComplete(artifact.id);
    } finally {
      setCompleting(false);
    }
  }
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <a
            href={artifact.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-slate-900 hover:underline dark:text-neutral-100"
          >
            <Favicon src={artifact.favicon_url} />
            <span className="truncate">{artifact.page_title || artifact.url}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-neutral-500" />
          </a>

          {artifact.action_item && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-neutral-300">
              {artifact.action_item}
            </p>
          )}

          {artifact.note && (
            <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">Note: {artifact.note}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {showStatusBadge && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                STATUS_BADGE_STYLES[artifact.status]
              }`}
            >
              {artifact.status}
            </span>
          )}

          {onRetryAi && artifact.ai_status === 'pending' && (
            <div className="flex items-center gap-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                Organizing...
              </span>
              <button
                type="button"
                onClick={() => void onRetryAi(artifact.id)}
                title="Run AI organization now"
                className="rounded-full border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-200"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          )}

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(artifact)}
              aria-label="Edit"
              title="Edit"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {onRetryAi && artifact.ai_status === 'parse_failed' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            AI unable to parse link
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-100/50 dark:bg-neutral-900 dark:text-red-300 dark:ring-red-800 dark:hover:bg-neutral-800"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {onRetryAi && artifact.ai_status === 'rate_limited' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            Rate limit reached, retry
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md bg-amber-900 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-amber-800 dark:bg-amber-400 dark:text-neutral-950 dark:hover:bg-amber-300"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {onConfirmSuggestion && suggestedTopicName && artifact.ai_status === 'completed' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            <span className="truncate">
              Best guess: <span className="font-semibold">{suggestedTopicName}</span>
            </span>
          </span>
          <button
            type="button"
            disabled={confirming}
            onClick={() => void handleConfirmClick()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-sky-700 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-sky-600 disabled:opacity-60 dark:bg-sky-400 dark:text-neutral-950 dark:hover:bg-sky-300"
          >
            {confirming ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Check className="h-3 w-3" />
            )}
            Confirm
          </button>
        </div>
      )}

      {flagMissingSuggestion && onRetryAi && !suggestedTopicName && artifact.ai_status === 'completed' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            AI couldn't guess a topic
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-100/50 dark:bg-neutral-900 dark:text-red-300 dark:ring-red-800 dark:hover:bg-neutral-800"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-neutral-500">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {artifact.deadline && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
              <Calendar className="h-3 w-3" />
              Due {new Date(artifact.deadline).toLocaleDateString()}
            </span>
          )}
          {topicName && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
              {topicName}
            </span>
          )}
          <span className="min-w-0 truncate">{artifact.url}</span>
        </div>

        {onComplete && (
          <button
            type="button"
            disabled={completing}
            onClick={() => void handleCompleteClick()}
            aria-label="Mark completed"
            title="Mark completed"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300"
          >
            {completing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </article>
  );
}
