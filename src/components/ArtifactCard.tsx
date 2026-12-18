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
  RotateCcw,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import type { Artifact } from '../types';
import { artifactTitle } from '../lib/artifact';

interface ArtifactCardProps {
  artifact: Artifact;
  topicName?: string;
  onEdit?: (artifact: Artifact) => void;
  onComplete?: (artifactId: string) => Promise<void>;
  onRetryAi?: (artifactId: string) => Promise<void>;
  showStatusBadge?: boolean;
  /** Archived items: replaces the status tag with a Make Active button (status moves to the footer). */
  onMakeActive?: (artifact: Artifact) => void;
  /** Name of the AI's suggested topic, when the item has one. */
  suggestedTopicName?: string;
  onConfirmSuggestion?: (artifactId: string) => Promise<void>;
  /** In Uncategorized: flag finished items with no suggestion as an error. */
  flagMissingSuggestion?: boolean;
}

const STATUS_BADGE_STYLES: Record<Artifact['status'], string> = {
  active: 'bg-success-soft text-success-fg',
  completed: 'bg-success-soft text-success-fg',
  expired: 'bg-muted text-fg-muted',
  redundant: 'bg-warning-soft text-warning-fg',
};

function Favicon({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-4 w-4 shrink-0 text-fg-faint" />;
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
  onMakeActive,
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
    <article className="rounded-2xl card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {artifact.url ? (
            <a
              href={artifact.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 text-sm font-medium text-fg hover:underline"
            >
              <Favicon src={artifact.favicon_url} />
              <span className="truncate">{artifactTitle(artifact)}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-fg-faint" />
            </a>
          ) : (
            // Text-only note: no page to open.
            <div className="flex items-center gap-2 text-sm font-medium text-fg">
              <StickyNote className="h-4 w-4 shrink-0 text-fg-faint" />
              <span className="truncate">{artifactTitle(artifact)}</span>
            </div>
          )}

          {artifact.action_item && (
            <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
              {artifact.action_item}
            </p>
          )}

          {artifact.note &&
            // A one-line note already used as the title isn't repeated below it.
            artifact.note.trim() !== artifactTitle(artifact) &&
            (artifact.url ? (
              <p className="mt-1 text-xs text-fg-subtle">Note: {artifact.note}</p>
            ) : (
              <p className="mt-1 line-clamp-4 whitespace-pre-line text-xs text-fg-subtle">
                {artifact.note}
              </p>
            ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {showStatusBadge && onMakeActive && (
            <button
              type="button"
              onClick={() => onMakeActive(artifact)}
              className="inline-flex items-center gap-1 rounded-full btn-secondary bg-surface px-2.5 py-0.5 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              Make Active
            </button>
          )}

          {showStatusBadge && !onMakeActive && (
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
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-fg-muted">
                <Loader2 className="h-3 w-3 animate-spin" />
                Organizing...
              </span>
              <button
                type="button"
                onClick={() => void onRetryAi(artifact.id)}
                title="Run AI organization now"
                className="rounded-full border border-line-strong bg-field p-1 text-fg-subtle hover:bg-subtle hover:text-fg"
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
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line-strong bg-field text-fg-muted hover:bg-subtle"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {onRetryAi && artifact.ai_status === 'parse_failed' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg notice-danger px-2.5 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            AI unable to parse note
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md btn-danger px-2 py-0.5 text-[11px]"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {onRetryAi && artifact.ai_status === 'rate_limited' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg notice-warning px-2.5 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-warning-icon" />
            Rate limit reached, retry
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md btn-warning px-2 py-0.5 text-[11px]"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {onConfirmSuggestion && suggestedTopicName && artifact.ai_status === 'completed' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg notice-info px-2.5 py-1.5 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-info-icon" />
            <span className="truncate">
              Best guess: <span className="font-semibold">{suggestedTopicName}</span>
            </span>
          </span>
          <button
            type="button"
            disabled={confirming}
            onClick={() => void handleConfirmClick()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md btn-info px-2 py-0.5 text-[11px]"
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
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg notice-warning px-2.5 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-warning-icon" />
            AI couldn't guess a topic
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md btn-warning px-2 py-0.5 text-[11px]"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-fg-faint">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {artifact.deadline && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium text-fg-muted">
              <Calendar className="h-3 w-3" />
              Due {new Date(artifact.deadline).toLocaleDateString()}
            </span>
          )}
          {topicName && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 font-medium text-fg-muted">
              {topicName}
            </span>
          )}
          {showStatusBadge && onMakeActive && (
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 font-medium capitalize ${
                STATUS_BADGE_STYLES[artifact.status]
              }`}
            >
              {artifact.status}
            </span>
          )}
          {artifact.url && <span className="min-w-0 truncate">{artifact.url}</span>}
        </div>

        {onComplete && (
          <button
            type="button"
            disabled={completing}
            onClick={() => void handleCompleteClick()}
            aria-label="Mark completed"
            title="Mark completed"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-field text-fg-muted transition hover:border-success-line hover:bg-success-soft hover:text-success-fg disabled:opacity-50"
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
