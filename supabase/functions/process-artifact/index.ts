import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';
import { fetchPageMetadata, type FetchedPageMetadata } from './html.ts';
import { extractWithTavily, needsRenderedFallback } from './tavily.ts';
import { classifyArtifactWithGemini, geminiFallbackAvailable } from './gemini.ts';
import { classifyArtifact, type TopicOption } from './classifier.ts';
import { resolveDeadlineIso, resolveTopicId } from './rules.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    try {
      const body = await req.json().catch(() => null);
      const artifactId =
        typeof body?.artifact_id === 'string' ? body.artifact_id.trim() : '';
      const timezone =
        typeof body?.timezone === 'string' && body.timezone.trim()
          ? body.timezone.trim()
          : 'UTC';

      if (!artifactId) {
        return Response.json(
          { error: 'artifact_id is required.' },
          { status: 400 }
        );
      }

      const { data: artifact, error: artifactError } = await ctx.supabase
        .from('artifacts')
        .select('*')
        .eq('id', artifactId)
        .single();

      if (artifactError || !artifact) {
        return Response.json(
          { error: artifactError?.message ?? 'Artifact not found.' },
          { status: 404 }
        );
      }

      const { data: topicsData, error: topicsError } = await ctx.supabase
        .from('topics')
        .select('id, name, description, is_system')
        .order('is_system', { ascending: true })
        .order('name', { ascending: true });

      if (topicsError) {
        return Response.json({ error: topicsError.message }, { status: 500 });
      }

      const topics = (topicsData ?? []) as TopicOption[];
      const uncategorized = topics.find((t) => t.is_system) ?? null;

      // Mark pending while reprocessing (for retries).
      await ctx.supabase
        .from('artifacts')
        .update({ ai_status: 'pending', ai_error: null, suggested_topic_id: null })
        .eq('id', artifact.id);

      // Text-only notes have no page to read; the AI works from the note alone.
      const metadata: FetchedPageMetadata = artifact.url
        ? await fetchPageMetadata(artifact.url)
        : { fetchOk: false, finalUrl: '', pageTitle: '', faviconUrl: '', metaDescription: '', jsonLdSnippets: '', bodyText: '' };

      // JavaScript-built or script-only pages come back nearly empty; have
      // Tavily render them so Claude sees the actual content.
      if (artifact.url && needsRenderedFallback(metadata)) {
        const rendered = await extractWithTavily(metadata.finalUrl || artifact.url);
        if (rendered) {
          metadata.bodyText = rendered;
          metadata.fetchOk = true;
        }
      }

      const classifyParams = {
        url: artifact.url,
        note: artifact.note,
        capturedAtIso: artifact.captured_at,
        timezone,
        topics,
        metadata,
      };
      let aiResult = await classifyArtifact(classifyParams);

      // Claude hit a rate limit, is overloaded or is out of credits: try Gemini before giving up.
      if (aiResult.status === 'rate_limited' && geminiFallbackAvailable()) {
        console.warn('Claude unavailable; falling back to Gemini.', { artifactId: artifact.id, reason: aiResult.message });
        aiResult = await classifyArtifactWithGemini(classifyParams);
      }

      if (aiResult.status === 'rate_limited') {
        const { data: updated, error: updateError } = await ctx.supabase
          .from('artifacts')
          .update({
            page_title: artifact.page_title || metadata.pageTitle || null,
            favicon_url: artifact.favicon_url || metadata.faviconUrl || null,
            ai_status: 'rate_limited',
            ai_error: 'Rate limit reached, retry',
          })
          .eq('id', artifact.id)
          .select('*')
          .single();

        if (updateError) {
          return Response.json({ error: updateError.message }, { status: 500 });
        }
        return Response.json({ artifact: updated });
      }

      if (aiResult.status === 'parse_failed') {
        console.error('process-artifact parse_failed:', {
          artifactId: artifact.id,
          url: artifact.url,
          reason: aiResult.message,
        });
        const { data: updated, error: updateError } = await ctx.supabase
          .from('artifacts')
          .update({
            page_title: artifact.page_title || metadata.pageTitle || null,
            favicon_url: artifact.favicon_url || metadata.faviconUrl || null,
            topic_id: artifact.topic_id ?? uncategorized?.id ?? null,
            ai_status: 'parse_failed',
            ai_confidence: 'low',
            ai_error: 'AI unable to parse note',
          })
          .eq('id', artifact.id)
          .select('*')
          .single();

        if (updateError) {
          return Response.json({ error: updateError.message }, { status: 500 });
        }
        return Response.json({ artifact: updated, diagnostic: aiResult.message });
      }

      const { topicId, suggestedTopicId, confidence } = resolveTopicId(
        aiResult.data,
        topics
      );
      const deadlineIso = resolveDeadlineIso(
        aiResult.data,
        artifact.captured_at,
        timezone
      );

      const { data: updated, error: updateError } = await ctx.supabase
        .from('artifacts')
        .update({
          // A page's own title wins; the AI's title covers text-only notes and untitled pages.
          page_title: metadata.pageTitle || aiResult.data.title?.trim() || artifact.page_title || null,
          favicon_url: metadata.faviconUrl || artifact.favicon_url || null,
          action_item: aiResult.data.action_item.trim(),
          topic_id: topicId,
          suggested_topic_id: suggestedTopicId,
          deadline: deadlineIso,
          ai_status: 'completed',
          ai_confidence: confidence,
          ai_error: null,
        })
        .eq('id', artifact.id)
        .select('*')
        .single();

      if (updateError) {
        return Response.json({ error: updateError.message }, { status: 500 });
      }

      return Response.json({ artifact: updated });
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Unexpected error' },
        { status: 500 }
      );
    }
  }),
};
