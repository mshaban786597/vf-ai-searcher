# Valiant AI Search Optimizer

AI-native search visibility command center for agencies and local businesses. Track and improve presence across Google Organic, Google Maps, ChatGPT, Perplexity, Gemini, Claude, and AI Overviews — with real CRUD, scoring, activity logs, and an export-ready monthly report builder.

Built with **Next.js 15 (App Router) · TypeScript · Tailwind · shadcn-style UI · Prisma (Postgres) · Supabase-ready with full RLS**.

---

## Database

The canonical schema is in [supabase/migrations/20260517000000_init.sql](supabase/migrations/20260517000000_init.sql).
14 tables (`users`, `agencies`, `projects`, `competitors`, `keywords`, `ai_visibility_tests`, `ai_visibility_results`, `content_items`, `content_briefs`, `tasks`, `reports`, `report_sections`, `integrations`, `activity_logs`) with:

- `id` (UUID), `created_at`, `updated_at` on every row
- proper foreign keys: `agency_id`, `project_id`, `user_id`, `test_id`, `content_item_id`, `report_id`
- JSONB for flexible payloads (services, gaps, FAQs, cited URLs, score snapshots, brief outlines, integration credentials, activity log changes)
- CHECK constraints on every status / intent / priority / platform / sentiment field
- 30+ indexes for common access paths + unique indexes (`keywords (project_id, keyword, location)`, `reports (project_id, month)`)
- `updated_at` triggers on all mutable tables
- `auth.users → public.users` trigger to auto-provision profile rows on Supabase signup
- **Row Level Security on every user-owned table**, with `user_agency_ids()` and `user_project_ids()` helper functions

### Quick start: local Postgres via Docker

```bash
docker compose up -d                # starts Postgres on :54322
pnpm install
pnpm db:push                        # provisions all 14 tables
pnpm db:seed                        # seeds agency + 2 demo projects with real data
pnpm dev                            # http://localhost:3000
```

### Quick start: Supabase

1. Create a Supabase project.
2. Run `supabase/migrations/20260517000000_init.sql` in the SQL Editor (this creates the tables, indexes, RLS policies, and triggers).
3. Populate `.env`:
   ```
   DATABASE_URL="postgresql://postgres:[password]@db.[ref].supabase.co:5432/postgres?schema=public"
   NEXT_PUBLIC_SUPABASE_URL="https://[ref].supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="..."
   SUPABASE_SERVICE_ROLE_KEY="..."
   ```
4. `pnpm db:seed` (optional, just for demo data).
5. `pnpm dev`.

When `NEXT_PUBLIC_SUPABASE_URL` is set the app uses Supabase auth for identity. Otherwise it provisions a single local user + agency on first request (`DEFAULT_USER_EMAIL` / `DEFAULT_AGENCY_NAME`).

## TypeScript types

[src/types/database.ts](src/types/database.ts) exports a hand-written `Database` type that matches the Postgres schema exactly (snake_case, `JSONB → typed arrays`). Use it with `supabase-js`:

```ts
import { getSupabaseServer } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const sb = await getSupabaseServer();
const { data, error } = await sb!.from("ai_visibility_results").select("*");
//                                                     ^? AIVisibilityResultRow[]
```

Server-side mutations go through Prisma (which respects the same FK + constraint topology and bypasses RLS as the connection owner).

## Server actions (all real)

| File | Tables touched |
|------|----------------|
| [src/app/actions/projects.ts](src/app/actions/projects.ts) | `projects` + `activity_logs` |
| [src/app/actions/keywords.ts](src/app/actions/keywords.ts) | `keywords` (tracks `previous_rank` automatically) + `activity_logs` |
| [src/app/actions/competitors.ts](src/app/actions/competitors.ts) | `competitors` + `activity_logs` |
| [src/app/actions/tasks.ts](src/app/actions/tasks.ts) | `tasks` (Kanban moves logged as `status_changed`) + `activity_logs` |
| [src/app/actions/ai-tests.ts](src/app/actions/ai-tests.ts) | `ai_visibility_tests` + `ai_visibility_results` (each run bumps `tests.last_run_at`) + `activity_logs` |
| [src/app/actions/content.ts](src/app/actions/content.ts) | `content_items` + `content_briefs` (auto-versioned on every save) + `activity_logs` |
| [src/app/actions/reports.ts](src/app/actions/reports.ts) | `reports` + `report_sections` (replaced atomically per save) + `activity_logs` |
| [src/app/actions/settings.ts](src/app/actions/settings.ts) | `agencies` (profile + brand colors + free-form `settings.jsonb`) + `integrations` (toggle sync) + `activity_logs` |
| [src/app/actions/integrations.ts](src/app/actions/integrations.ts) | `integrations` + `activity_logs` |

Every mutation calls `getIdentity()` ([src/lib/identity.ts](src/lib/identity.ts)) to resolve `{ userId, agencyId }` and writes an `activity_logs` row via `logActivity()` ([src/lib/activity.ts](src/lib/activity.ts)).

## Row Level Security

Policies in [supabase/migrations/20260517000000_init.sql](supabase/migrations/20260517000000_init.sql):

- **Agencies**: members or the owner can read; only the owner can write or delete.
- **Users**: read self + same-agency teammates; can update only self.
- **Projects**: any member of the owning agency can RW.
- **All project-scoped child tables** (`competitors`, `keywords`, `ai_visibility_tests`, `ai_visibility_results`, `content_items`, `content_briefs`, `reports`, `report_sections`): RW gated by `project_id IN (select user_project_ids())`. The policies are created in a `do $$ … $$` block to keep the SQL DRY.
- **Tasks**: RW by project membership OR (when `project_id IS NULL`) agency membership.
- **Integrations**: agency-scoped RW.
- **Activity logs**: read-only for members of the agency/project. Inserts are restricted to the service-role connection (server actions).

## Architecture

```
src/
  app/
    (app)/
      dashboard/         · scores, activity feed (live from activity_logs), opportunities, recent tasks, AI platform snapshot
      projects/          · list, [id], new — agency-scoped
      keywords/          · filter, opportunity score, full CRUD
      ai-visibility/     · tabs: Tests (definitions) + Results (every run). Click platform pill to log run.
      content/           · pipeline + per-item versioned brief (auto-bumped on save)
      competitors/       · gap analysis grid
      tasks/             · Kanban (project- or agency-scoped)
      reports/           · auto-fill from live data → report_sections rows → print/PDF
      settings/          · agency profile, brand, API keys, team, integration toggles (write back to integrations table)
    actions/             · 9 server-action files (above)
  components/
    ui/                  · shadcn-style primitives
    shell/               · sidebar, top-bar (cookie-backed project switcher), page header, empty state
    score/               · gauge + score card
  lib/
    prisma.ts            · Prisma client singleton
    supabase/{server,client}.ts · Supabase clients (null-safe when env not set)
    identity.ts          · getIdentity() — bridges Supabase auth ↔ local fallback identity
    activity.ts          · logActivity() — every mutation writes here
    scoring.ts           · 7-score formulas + opportunity score
    active-project-server.ts · cookie-backed active project
  types/
    database.ts          · canonical TS types matching Postgres schema (Supabase-compatible)
supabase/
  migrations/20260517000000_init.sql · canonical schema + RLS
prisma/
  schema.prisma          · Postgres provider
  seed.ts                · agency + user + 2 projects + 7 keywords + 3 tests + 6 results + 4 items+briefs + 3 competitors + 8 tasks
docker-compose.yml       · Postgres 16 on :54322 for local dev
.env                     · DATABASE_URL + Supabase envs + bootstrap identity envs
```

## Scoring formulas

[src/lib/scoring.ts](src/lib/scoring.ts):

- **Organic** — weighted ranking distribution (any rank / top 10 / top 3)
- **Local** — GBP presence + completed Local SEO tasks + local-intent keyword count
- **AEO** — brand-mention rate across all `ai_visibility_results`
- **GEO** — platform coverage × brand-mention rate (5 platforms tracked)
- **Technical** — ratio of completed Technical SEO + Schema tasks
- **Content** — published vs. planned ratio + average AI potential
- **Overall** — mean of the six

**Opportunity per keyword**: `volume·0.25 + (100−difficulty)·0.20 + rankBoost·0.20 + priorityWeight·0.15 + aiPotential·0.20`.

## License

Private build. All rights reserved by the project owner.
