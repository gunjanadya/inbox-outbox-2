-- Keep the AI's best-guess topic for low-confidence items, so items in
-- Uncategorized can show "Suggested: <topic>" with a one-tap confirm.

alter table public.artifacts
  add column if not exists suggested_topic_id uuid
    references public.topics(id) on delete set null;

create index if not exists artifacts_suggested_topic_id_idx
  on public.artifacts (suggested_topic_id);

-- Extend the ownership checks to the new column.
drop policy if exists artifacts_insert_own on public.artifacts;
create policy artifacts_insert_own on public.artifacts
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      topic_id is null
      or exists (
        select 1 from public.topics t
        where t.id = topic_id
          and t.user_id = (select auth.uid())
      )
    )
    and (
      suggested_topic_id is null
      or exists (
        select 1 from public.topics t
        where t.id = suggested_topic_id
          and t.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists artifacts_update_own on public.artifacts;
create policy artifacts_update_own on public.artifacts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      topic_id is null
      or exists (
        select 1 from public.topics t
        where t.id = topic_id
          and t.user_id = (select auth.uid())
      )
    )
    and (
      suggested_topic_id is null
      or exists (
        select 1 from public.topics t
        where t.id = suggested_topic_id
          and t.user_id = (select auth.uid())
      )
    )
  );
