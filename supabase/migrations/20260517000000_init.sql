-- =====================================================================
-- Valiant AI Search Optimizer — canonical Supabase schema
-- 14 tables · JSONB for flexible payloads · RLS on every user-owned table
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- 1. agencies (created before users so users.agency_id FK resolves)
-- =====================================================================
create table if not exists public.agencies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text unique,
  contact_email text,
  website       text,
  logo_url      text,
  brand_primary text default '#6366f1',
  brand_accent  text default '#22d3ee',
  owner_id      uuid,                       -- FK added after users created
  settings      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists agencies_owner_idx on public.agencies (owner_id);
create trigger agencies_updated before update on public.agencies
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 2. users (1:1 profile row backing auth.users)
-- =====================================================================
create table if not exists public.users (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null unique,
  full_name  text,
  avatar_url text,
  role       text not null default 'member'
              check (role in ('owner','admin','member','viewer')),
  agency_id  uuid references public.agencies(id) on delete set null,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_agency_idx on public.users (agency_id);
create trigger users_updated before update on public.users
  for each row execute function public.set_updated_at();

-- Now back-fill the FK from agencies → users.
alter table public.agencies
  add constraint agencies_owner_fk
  foreign key (owner_id) references public.users(id) on delete set null;

-- Auto-provision a public.users row on signup
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- =====================================================================
-- 3. projects
-- =====================================================================
create table if not exists public.projects (
  id             uuid primary key default gen_random_uuid(),
  agency_id      uuid not null references public.agencies(id) on delete cascade,
  owner_id       uuid not null references public.users(id) on delete restrict,
  business_name  text not null,
  domain         text not null,
  country        text not null default 'US',
  city           text,
  service_area   text,
  industry       text,
  main_services  jsonb not null default '[]'::jsonb,
  competitors    jsonb not null default '[]'::jsonb,
  gbp_url        text,
  notes          text,
  brand_color    text not null default '#6366f1',
  status         text not null default 'active'
                  check (status in ('active','paused','archived')),
  metadata       jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists projects_agency_idx on public.projects (agency_id);
create index if not exists projects_owner_idx  on public.projects (owner_id);
create index if not exists projects_domain_idx on public.projects (domain);
create index if not exists projects_status_idx on public.projects (status);
create trigger projects_updated before update on public.projects
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 4. competitors
-- =====================================================================
create table if not exists public.competitors (
  id                  uuid primary key default gen_random_uuid(),
  project_id          uuid not null references public.projects(id) on delete cascade,
  domain              text not null,
  name                text,
  estimated_authority int not null default 0 check (estimated_authority between 0 and 100),
  top_pages           jsonb not null default '[]'::jsonb,
  keyword_gaps        jsonb not null default '[]'::jsonb,
  content_gaps        jsonb not null default '[]'::jsonb,
  local_gaps          jsonb not null default '[]'::jsonb,
  ai_visibility_gaps  jsonb not null default '[]'::jsonb,
  backlink_notes      text,
  metadata            jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists competitors_project_idx on public.competitors (project_id);
create index if not exists competitors_domain_idx  on public.competitors (domain);
create trigger competitors_updated before update on public.competitors
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 5. keywords
-- =====================================================================
create table if not exists public.keywords (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects(id) on delete cascade,
  keyword        text not null,
  intent         text not null default 'informational'
                  check (intent in ('informational','commercial','transactional','navigational','local')),
  location       text,
  search_volume  int not null default 0,
  difficulty     int not null default 0 check (difficulty between 0 and 100),
  cpc            numeric(10,2) not null default 0,
  priority       text not null default 'medium'
                  check (priority in ('low','medium','high','critical')),
  current_rank   int check (current_rank is null or current_rank between 1 and 100),
  previous_rank  int check (previous_rank is null or previous_rank between 1 and 100),
  target_url     text,
  ai_potential   int not null default 50 check (ai_potential between 0 and 100),
  content_status text not null default 'none'
                  check (content_status in ('none','planned','brief','draft','published')),
  metadata       jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists keywords_project_idx  on public.keywords (project_id);
create index if not exists keywords_priority_idx on public.keywords (priority);
create index if not exists keywords_intent_idx   on public.keywords (intent);
create index if not exists keywords_rank_idx     on public.keywords (current_rank);
create unique index if not exists keywords_unique_per_project
  on public.keywords (project_id, lower(keyword), coalesce(location, ''));
create trigger keywords_updated before update on public.keywords
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 6. ai_visibility_tests  (the recurring prompt definition)
-- =====================================================================
create table if not exists public.ai_visibility_tests (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects(id) on delete cascade,
  prompt       text not null,
  platforms    jsonb not null default '["chatgpt","perplexity","gemini","claude","ai_overview"]'::jsonb,
  cadence      text not null default 'manual'
                check (cadence in ('manual','daily','weekly','monthly')),
  enabled      boolean not null default true,
  tags         jsonb not null default '[]'::jsonb,
  last_run_at  timestamptz,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists ai_tests_project_idx on public.ai_visibility_tests (project_id);
create index if not exists ai_tests_enabled_idx on public.ai_visibility_tests (enabled);
create trigger ai_tests_updated before update on public.ai_visibility_tests
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 7. ai_visibility_results  (one row per platform run)
-- =====================================================================
create table if not exists public.ai_visibility_results (
  id                    uuid primary key default gen_random_uuid(),
  test_id               uuid not null references public.ai_visibility_tests(id) on delete cascade,
  project_id            uuid not null references public.projects(id) on delete cascade,
  platform              text not null
                          check (platform in ('chatgpt','perplexity','gemini','claude','ai_overview')),
  brand_mentioned       boolean not null default false,
  position              int check (position is null or position between 1 and 50),
  cited_urls            jsonb not null default '[]'::jsonb,
  competitors_mentioned jsonb not null default '[]'::jsonb,
  sentiment             text not null default 'neutral'
                          check (sentiment in ('positive','neutral','negative','none')),
  missing_entities      jsonb not null default '[]'::jsonb,
  actions               jsonb not null default '[]'::jsonb,
  raw_answer            text,
  checked_at            timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists ai_results_test_idx       on public.ai_visibility_results (test_id);
create index if not exists ai_results_project_idx    on public.ai_visibility_results (project_id);
create index if not exists ai_results_platform_idx   on public.ai_visibility_results (platform);
create index if not exists ai_results_checked_at_idx on public.ai_visibility_results (checked_at desc);
create trigger ai_results_updated before update on public.ai_visibility_results
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 8. content_items  (the page / asset)
-- =====================================================================
create table if not exists public.content_items (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  title           text not null,
  page_type       text not null default 'blog'
                    check (page_type in ('homepage','service','city','county','blog','faq','comparison')),
  status          text not null default 'idea'
                    check (status in ('idea','brief','writing','editing','published','refresh')),
  primary_keyword text,
  url             text,
  published_at    timestamptz,
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists content_items_project_idx on public.content_items (project_id);
create index if not exists content_items_status_idx  on public.content_items (status);
create index if not exists content_items_type_idx    on public.content_items (page_type);
create trigger content_items_updated before update on public.content_items
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 9. content_briefs  (versioned brief tied to a content_item)
-- =====================================================================
create table if not exists public.content_briefs (
  id                 uuid primary key default gen_random_uuid(),
  content_item_id    uuid not null references public.content_items(id) on delete cascade,
  project_id         uuid not null references public.projects(id) on delete cascade,
  version            int not null default 1,
  secondary_keywords jsonb not null default '[]'::jsonb,
  entities           jsonb not null default '[]'::jsonb,
  faqs               jsonb not null default '[]'::jsonb,
  internal_links     jsonb not null default '[]'::jsonb,
  outline            jsonb not null default '[]'::jsonb,
  schema_type        text,
  target_words       int not null default 1200,
  eeat_notes         text,
  ai_angle           text,
  serp_intent        text,
  metadata           jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create unique index if not exists content_briefs_item_version
  on public.content_briefs (content_item_id, version);
create index if not exists content_briefs_project_idx on public.content_briefs (project_id);
create trigger content_briefs_updated before update on public.content_briefs
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 10. tasks
-- =====================================================================
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references public.projects(id) on delete set null,
  agency_id   uuid not null references public.agencies(id) on delete cascade,
  title       text not null,
  description text,
  priority    text not null default 'medium'
                check (priority in ('low','medium','high','critical')),
  due_date    date,
  category    text not null default 'Technical SEO'
                check (category in ('Technical SEO','Content','Local SEO','AEO','GEO','Backlinks','Schema','GBP','Conversion')),
  assigned_to uuid references public.users(id) on delete set null,
  status      text not null default 'backlog'
                check (status in ('backlog','priority','in_progress','review','completed')),
  position    int not null default 0,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists tasks_project_idx  on public.tasks (project_id);
create index if not exists tasks_agency_idx   on public.tasks (agency_id);
create index if not exists tasks_status_idx   on public.tasks (status);
create index if not exists tasks_assigned_idx on public.tasks (assigned_to);
create index if not exists tasks_due_idx      on public.tasks (due_date);
create trigger tasks_updated before update on public.tasks
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 11. reports
-- =====================================================================
create table if not exists public.reports (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  agency_id       uuid not null references public.agencies(id) on delete cascade,
  month           text not null,                  -- '2026-05'
  title           text not null,
  status          text not null default 'draft'
                   check (status in ('draft','ready','exported')),
  score_snapshot  jsonb not null default '{}'::jsonb,
  exported_at     timestamptz,
  exported_url    text,
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index if not exists reports_unique_project_month on public.reports (project_id, month);
create index if not exists reports_status_idx on public.reports (status);
create trigger reports_updated before update on public.reports
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 12. report_sections
-- =====================================================================
create table if not exists public.report_sections (
  id           uuid primary key default gen_random_uuid(),
  report_id    uuid not null references public.reports(id) on delete cascade,
  section_type text not null
                check (section_type in (
                  'score_overview','keyword_wins','completed_tasks',
                  'traffic_notes','ai_progress','local_progress',
                  'next_month','custom'
                )),
  title        text,
  body         text,
  data         jsonb not null default '{}'::jsonb,
  position     int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists report_sections_report_idx on public.report_sections (report_id, position);
create trigger report_sections_updated before update on public.report_sections
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 13. integrations
-- =====================================================================
create table if not exists public.integrations (
  id             uuid primary key default gen_random_uuid(),
  agency_id      uuid not null references public.agencies(id) on delete cascade,
  project_id     uuid references public.projects(id) on delete cascade,
  provider       text not null
                  check (provider in (
                    'gsc','ga4','gbp','psi','dataforseo','moz',
                    'openai','anthropic','perplexity','gemini','supabase'
                  )),
  status         text not null default 'disconnected'
                  check (status in ('connected','disconnected','error','pending')),
  credentials    jsonb not null default '{}'::jsonb,  -- store encrypted in production
  config         jsonb not null default '{}'::jsonb,
  last_synced_at timestamptz,
  error          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create unique index if not exists integrations_agency_provider
  on public.integrations (agency_id, coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid), provider);
create index if not exists integrations_project_idx on public.integrations (project_id);
create trigger integrations_updated before update on public.integrations
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 14. activity_logs (audit trail; append-only)
-- =====================================================================
create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  agency_id   uuid references public.agencies(id) on delete cascade,
  project_id  uuid references public.projects(id) on delete cascade,
  user_id     uuid references public.users(id) on delete set null,
  entity_type text not null,
  entity_id   uuid,
  action      text not null
               check (action in ('created','updated','deleted','status_changed','moved','exported','synced')),
  changes     jsonb not null default '{}'::jsonb,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists activity_logs_agency_idx     on public.activity_logs (agency_id, created_at desc);
create index if not exists activity_logs_project_idx    on public.activity_logs (project_id, created_at desc);
create index if not exists activity_logs_entity_idx     on public.activity_logs (entity_type, entity_id);

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================

-- Helper: agencies the current user belongs to
create or replace function public.user_agency_ids()
returns setof uuid
language sql stable security definer
as $$
  select agency_id from public.users where id = auth.uid() and agency_id is not null
  union
  select id from public.agencies where owner_id = auth.uid();
$$;

alter table public.agencies            enable row level security;
alter table public.users               enable row level security;
alter table public.projects            enable row level security;
alter table public.competitors         enable row level security;
alter table public.keywords            enable row level security;
alter table public.ai_visibility_tests enable row level security;
alter table public.ai_visibility_results enable row level security;
alter table public.content_items       enable row level security;
alter table public.content_briefs      enable row level security;
alter table public.tasks               enable row level security;
alter table public.reports             enable row level security;
alter table public.report_sections     enable row level security;
alter table public.integrations        enable row level security;
alter table public.activity_logs       enable row level security;

-- AGENCIES: members or owner can read; owner can write
create policy "agencies_read"   on public.agencies for select
  using (id in (select public.user_agency_ids()));
create policy "agencies_insert" on public.agencies for insert
  with check (owner_id = auth.uid());
create policy "agencies_update" on public.agencies for update
  using (owner_id = auth.uid());
create policy "agencies_delete" on public.agencies for delete
  using (owner_id = auth.uid());

-- USERS: self + same-agency teammates can read; self can update
create policy "users_read_self_or_agency" on public.users for select
  using (id = auth.uid() or agency_id in (select public.user_agency_ids()));
create policy "users_update_self" on public.users for update using (id = auth.uid());

-- PROJECTS: any agency member can read/write
create policy "projects_rw" on public.projects for all
  using (agency_id in (select public.user_agency_ids()))
  with check (agency_id in (select public.user_agency_ids()));

-- Helper: projects the user can access
create or replace function public.user_project_ids()
returns setof uuid
language sql stable security definer
as $$
  select id from public.projects where agency_id in (select public.user_agency_ids());
$$;

-- Child tables (project-scoped): same policy template
do $$
declare t text;
begin
  foreach t in array array[
    'competitors','keywords','ai_visibility_tests','ai_visibility_results',
    'content_items','content_briefs','reports','report_sections'
  ]
  loop
    execute format($f$
      create policy "%1$s_rw" on public.%1$I for all
        using (project_id in (select public.user_project_ids()))
        with check (project_id in (select public.user_project_ids()));
    $f$, t);
  end loop;
end$$;

-- TASKS: project_id may be null → fall back to agency check
create policy "tasks_rw" on public.tasks for all
  using (
    (project_id is null and agency_id in (select public.user_agency_ids()))
    or project_id in (select public.user_project_ids())
  )
  with check (
    (project_id is null and agency_id in (select public.user_agency_ids()))
    or project_id in (select public.user_project_ids())
  );

-- INTEGRATIONS: agency-scoped
create policy "integrations_rw" on public.integrations for all
  using (agency_id in (select public.user_agency_ids()))
  with check (agency_id in (select public.user_agency_ids()));

-- ACTIVITY LOGS: read-only for members; inserts via service role only (server actions)
create policy "activity_logs_read" on public.activity_logs for select
  using (
    agency_id in (select public.user_agency_ids())
    or project_id in (select public.user_project_ids())
  );
-- No INSERT/UPDATE/DELETE policies — only the service role bypasses RLS to write.

-- =====================================================================
-- DONE
-- =====================================================================
