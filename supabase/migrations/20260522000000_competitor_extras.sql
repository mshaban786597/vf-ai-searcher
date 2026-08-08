-- Competitor intelligence — extended fields for detail pages and comparison.
alter table public.competitors
  add column if not exists location           text,
  add column if not exists main_services      jsonb not null default '[]'::jsonb,
  add column if not exists estimated_traffic  int not null default 0,
  add column if not exists weaknesses         jsonb not null default '[]'::jsonb,
  add column if not exists opportunities      jsonb not null default '[]'::jsonb,
  -- Snapshot of comparison-table metrics. Shape:
  -- {
  --   domainAuthority, indexedContentCount, topicalCoverage,
  --   localPagesCount, reviewsCount, aiMentionRate,
  --   contentDepthScore, schemaQuality, gbpOptimizationScore
  -- } — all optional integers 0–100 (or counts).
  add column if not exists comparison_metrics jsonb not null default '{}'::jsonb;

create index if not exists competitors_location_idx on public.competitors (location);
create index if not exists competitors_traffic_idx  on public.competitors (estimated_traffic desc);
