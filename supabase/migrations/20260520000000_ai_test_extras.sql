-- Extend AI visibility tests with targeting, intent, priority, and notes
-- so each question carries the same context the keyword tracker does.
alter table public.ai_visibility_tests
  add column if not exists target_location text,
  add column if not exists intent          text not null default 'commercial'
    check (intent in ('informational','commercial','transactional','navigational','local')),
  add column if not exists priority        text not null default 'medium'
    check (priority in ('low','medium','high','critical')),
  add column if not exists notes           text;

create index if not exists ai_tests_priority_idx on public.ai_visibility_tests (priority);
create index if not exists ai_tests_intent_idx   on public.ai_visibility_tests (intent);
