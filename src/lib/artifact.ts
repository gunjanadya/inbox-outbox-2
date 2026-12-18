import type { Artifact } from '../types';

/**
 * The title shown for an item: the page or AI-written title, else the link,
 * else the first line of a text-only note.
 */
export function artifactTitle(artifact: Pick<Artifact, 'page_title' | 'url' | 'note'>): string {
  const firstLine = artifact.note?.split('\n').find((l) => l.trim())?.trim();
  const fromNote = firstLine && firstLine.length > 80 ? `${firstLine.slice(0, 79)}…` : firstLine;
  return artifact.page_title || artifact.url || fromNote || 'Untitled note';
}
