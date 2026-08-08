import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

/**
 * Server-side Supabase client (Server Components + Server Actions + Route Handlers).
 * Returns null when Supabase env vars aren't configured — server actions
 * then fall back to direct Prisma writes against the configured Postgres DB.
 */
export async function getSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  const store = await cookies();
  return createServerClient<Database>(url, anon, {
    cookies: {
      getAll() {
        return store.getAll();
      },
      setAll(toSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        try {
          for (const { name, value, options } of toSet) {
            store.set(name, value, options);
          }
        } catch {
          /* Server Component context — Next.js disallows mutation. Auth refresh
             happens in route handlers / middleware which can mutate cookies. */
        }
      }
    }
  });
}

/**
 * Service-role client for trusted server actions (bypasses RLS).
 * Use sparingly — prefer the user-scoped client above for read paths.
 */
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, { auth: { persistSession: false } });
}
