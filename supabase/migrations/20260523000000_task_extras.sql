-- Tasks: agency-grade extras.
--   impact_score / effort_score  → drives the impact-vs-effort badge + sort
--   notes                        → free-form context (beyond description)
-- Plus extend the category CHECK to include CRO and Reporting; Conversion
-- stays in the constraint so existing data is preserved.

alter table public.tasks
  add column if not exists impact_score int not null default 5 check (impact_score between 1 and 10),
  add column if not exists effort_score int not null default 5 check (effort_score between 1 and 10),
  add column if not exists notes        text;

alter table public.tasks
  drop constraint if exists tasks_category_check;
alter table public.tasks
  add constraint tasks_category_check
    check (category in (
      'Technical SEO','Content','Local SEO','AEO','GEO',
      'Backlinks','Schema','GBP','Conversion','CRO','Reporting'
    ));

create index if not exists tasks_impact_idx on public.tasks (impact_score desc);
