-- Add target state to projects (separate from country + city).
alter table public.projects
  add column if not exists state text;

create index if not exists projects_state_idx on public.projects (state);
