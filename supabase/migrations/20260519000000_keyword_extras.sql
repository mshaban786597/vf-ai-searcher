-- Keyword extras for the detail page: free-form notes, SERP notes, and a
-- map of competitor domain -> current rank. competitor_ranks is JSONB so
-- it can grow without further migrations.
alter table public.keywords
  add column if not exists notes            text,
  add column if not exists serp_notes       text,
  add column if not exists competitor_ranks jsonb not null default '{}'::jsonb;

create index if not exists keywords_serp_notes_idx
  on public.keywords ((serp_notes is not null));
