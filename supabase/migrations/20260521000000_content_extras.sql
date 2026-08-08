-- Content item: workflow fields (priority/assignee/due date) and local context.
alter table public.content_items
  add column if not exists priority         text not null default 'medium'
    check (priority in ('low','medium','high','critical')),
  add column if not exists assigned_to      text,
  add column if not exists due_date         date,
  add column if not exists target_location  text,
  add column if not exists notes            text;

create index if not exists content_items_priority_idx on public.content_items (priority);
create index if not exists content_items_due_date_idx on public.content_items (due_date);

-- Content brief: the full structured brief used by the generator.
alter table public.content_briefs
  add column if not exists seo_title                text,
  add column if not exists meta_description         text,
  add column if not exists h1                       text,
  add column if not exists local_trust_signals      jsonb not null default '[]'::jsonb,
  add column if not exists ai_visibility_questions  jsonb not null default '[]'::jsonb,
  add column if not exists topical_cluster          text,
  add column if not exists conversion_cta           text;
