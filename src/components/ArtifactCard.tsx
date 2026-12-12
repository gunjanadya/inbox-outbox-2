import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import type { Artifact } from '../types';

interface ArtifactCardProps {
  artifact: Artifact;
  topicName?: string;
  onEdit?: (artifact: Artifact) => void;
  onRetryAi?: (artifactId: string) => Promise<void>;
  showStatusBadge?: boolean;
}

const STATUS_BADGE_STYLES: Record<Artifact['status'], string> = {
  active: 'bg-emerald-50 text-emerald-700',
  completed: 'bg-emerald-50 text-emerald-800',
  expired: 'bg-slate-100 text-slate-600',
  redundant: 'bg-amber-50 text-amber-800',
};

function Favicon({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-4 w-4 shrink-0 text-slate-400" />;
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
  onRetryAi,
  showStatusBadge = false,
}: ArtifactCardProps) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <a
            href={artifact.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-slate-900 hover:underline"
          >
            <Favicon src={artifact.favicon_url} />
            <span className="truncate">{artifact.page_title || artifact.url}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </a>

          {artifact.action_item && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {artifact.action_item}
            </p>
          )}

          {artifact.note && (
            <p className="mt-1 text-xs text-slate-500">Note: {artifact.note}</p>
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
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                <Loader2 className="h-3 w-3 animate-spin" />
                Organizing...
              </span>
              <button
                type="button"
                onClick={() => void onRetryAi(artifact.id)}
                title="Run AI organization now"
                className="rounded-full border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          )}

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(artifact)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-3 w-3" />
              Edit
            </button>
          )}
        </div>
      </div>

      {onRetryAi && artifact.ai_status === 'parse_failed' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            AI unable to parse link
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-100/50"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {onRetryAi && artifact.ai_status === 'rate_limited' && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            Rate limit reached, retry
          </span>
          <button
            type="button"
            onClick={() => void onRetryAi(artifact.id)}
            className="inline-flex items-center gap-1 rounded-md bg-amber-900 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-amber-800"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="truncate">{artifact.url}</span>
        <div className="flex shrink-0 items-center gap-1.5">
          {topicName && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
              {topicName}
            </span>
          )}
          {artifact.deadline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              <Calendar className="h-3 w-3" />
              Due {new Date(artifact.deadline).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
