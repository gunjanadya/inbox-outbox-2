-- Text-only notes: an item may now be saved without a URL. Such items have
-- url and normalized_url null and keep their text in `note`; the AI infers a
-- title (stored in page_title) the same way it reads a page.
alter table public.artifacts alter column url drop not null;
alter table public.artifacts alter column normalized_url drop not null;

alter table public.artifacts drop constraint if exists artifacts_url_not_blank;
alter table public.artifacts
  add constraint artifacts_url_not_blank
  check (url is null or char_length(btrim(url)) > 0);

-- Every item needs a URL or some text.
alter table public.artifacts
  add constraint artifacts_url_or_note
  check (url is not null or char_length(btrim(coalesce(note, ''))) > 0);
