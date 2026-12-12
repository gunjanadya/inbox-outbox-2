-- Initial schema for Inbox/Outbox 2
-- Follows Supabase RLS, indexing, and function security best practices.

create schema if not exists private;

-- 1. User profiles (tracks onboarding completion & timezone)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  onboarding_completed boolean not null default false,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

create policy user_profiles_select_own on public.user_profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy user_profiles_insert_own on public.user_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy user_profiles_update_own on public.user_profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Topics (per-user categories plus permanent system 'Uncategorized')
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topics_name_not_blank check (char_length(btrim(name)) > 0)
);

create index if not exists topics_user_id_idx on public.topics (user_id);
create unique index if not exists topics_user_name_unique_idx
  on public.topics (user_id, lower(btrim(name)));

alter table public.topics enable row level security;

create policy topics_select_own on public.topics
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy topics_insert_own on public.topics
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy topics_update_own on public.topics
  for update
  to authenticated
  using ((select auth.uid()) = user_id and is_system = false)
  with check ((select auth.uid()) = user_id and is_system = false);

create policy topics_delete_own on public.topics
  for delete
  to authenticated
  using ((select auth.uid()) = user_id and is_system = false);

-- 3. Artifacts (captured URLs and AI-extracted action metadata)
create table if not exists public.artifacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  normalized_url text not null,
  note text,
  page_title text,
  favicon_url text,
  action_item text,
  topic_id uuid references public.topics(id) on delete set null,
  deadline timestamptz,
  status text not null default 'active',
  ai_status text not null default 'pending',
  ai_confidence text,
  ai_error text,
  captured_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint artifacts_url_not_blank check (char_length(btrim(url)) > 0),
  constraint artifacts_status_valid check (status in ('active', 'completed', 'expired', 'redundant')),
  constraint artifacts_ai_status_valid check (ai_status in ('pending', 'completed', 'parse_failed', 'rate_limited')),
  constraint artifacts_ai_confidence_valid check (ai_confidence is null or ai_confidence in ('low', 'medium', 'high'))
);

create index if not exists artifacts_user_id_idx on public.artifacts (user_id);
create index if not exists artifacts_topic_id_idx on public.artifacts (topic_id);
create index if not exists artifacts_user_active_deadline_idx
  on public.artifacts (user_id, deadline)
  where status = 'active';
create index if not exists artifacts_user_active_url_idx
  on public.artifacts (user_id, normalized_url)
  where status = 'active';

alter table public.artifacts enable row level security;

create policy artifacts_select_own on public.artifacts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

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
  );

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
  );

-- 4. Updated-at trigger helper (private schema)
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function private.set_updated_at() from public, anon, authenticated, service_role;

drop trigger if exists user_profiles_set_updated_at on public.user_profiles;
create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function private.set_updated_at();

drop trigger if exists topics_set_updated_at on public.topics;
create trigger topics_set_updated_at
  before update on public.topics
  for each row execute function private.set_updated_at();

drop trigger if exists artifacts_set_updated_at on public.artifacts;
create trigger artifacts_set_updated_at
  before update on public.artifacts
  for each row execute function private.set_updated_at();

-- 5. Auto-provision profile + permanent 'Uncategorized' topic on signup
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.topics (user_id, name, is_system)
  values (new.id, 'Uncategorized', true)
  on conflict (user_id, lower(btrim(name))) do nothing;

  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated, service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 6. Client-callable idempotent setup RPC (ensures profile & Uncategorized exist)
create or replace function public.ensure_user_setup(user_timezone text default 'UTC')
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  safe_tz text := coalesce(nullif(btrim(user_timezone), ''), 'UTC');
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.user_profiles (user_id, timezone)
  values (uid, safe_tz)
  on conflict (user_id) do update
    set timezone = excluded.timezone
    where public.user_profiles.timezone is distinct from excluded.timezone;

  insert into public.topics (user_id, name, is_system)
  values (uid, 'Uncategorized', true)
  on conflict (user_id, lower(btrim(name))) do nothing;
end;
$$;

-- 7. Auto-expire RPC: marks active artifacts past their deadline as 'expired' (no AI)
create or replace function public.expire_artifacts()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  expired_count integer := 0;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.artifacts
  set status = 'expired',
      updated_at = now()
  where user_id = uid
    and status = 'active'
    and deadline is not null
    and deadline < now();

  get diagnostics expired_count = row_count;
  return expired_count;
end;
$$;

-- 8. Safe topic deletion RPC: moves items to Uncategorized, then deletes non-system topic
create or replace function public.delete_topic_and_reassign(target_topic_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  uncategorized_id uuid;
  target_is_system boolean;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  select is_system into target_is_system
  from public.topics
  where id = target_topic_id
    and user_id = uid;

  if target_is_system is null then
    raise exception 'Topic not found';
  end if;

  if target_is_system then
    raise exception 'Cannot delete system Uncategorized topic';
  end if;

  select id into uncategorized_id
  from public.topics
  where user_id = uid
    and is_system = true
  limit 1;

  if uncategorized_id is null then
    insert into public.topics (user_id, name, is_system)
    values (uid, 'Uncategorized', true)
    returning id into uncategorized_id;
  end if;

  update public.artifacts
  set topic_id = uncategorized_id,
      updated_at = now()
  where user_id = uid
    and topic_id = target_topic_id;

  delete from public.topics
  where id = target_topic_id
    and user_id = uid
    and is_system = false;
end;
$$;

-- 9. Explicit table & RPC grants for authenticated role
grant select, insert, update on public.user_profiles to authenticated;
grant select, insert, update, delete on public.topics to authenticated;
grant select, insert, update on public.artifacts to authenticated;

revoke execute on function public.ensure_user_setup(text) from public, anon;
grant execute on function public.ensure_user_setup(text) to authenticated;

revoke execute on function public.expire_artifacts() from public, anon;
grant execute on function public.expire_artifacts() to authenticated;

revoke execute on function public.delete_topic_and_reassign(uuid) from public, anon;
grant execute on function public.delete_topic_and_reassign(uuid) to authenticated;
