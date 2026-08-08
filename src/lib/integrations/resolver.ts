import "server-only";
import { prisma } from "@/lib/prisma";
import { PROVIDER_BY_ID } from "./registry";
import type { ProviderId, ResolvedCredentials, RunContext } from "./types";

/**
 * Resolve credentials for a provider in this order:
 *   1. Environment variables (preferred for self-hosted setups)
 *   2. Agency-scoped row in public.integrations
 *   3. Nothing → callers fall back to mock mode.
 *
 * Never throws — returns `{ source: "none", creds: {} }` when nothing matches.
 */
export async function resolveCredentials(
  providerId: ProviderId,
  ctx: RunContext
): Promise<ResolvedCredentials> {
  const def = PROVIDER_BY_ID[providerId];
  if (!def) return { providerId, source: "none", creds: {} };

  // 1. Env vars
  const envCreds: Record<string, string> = {};
  let envCovered = true;
  for (const field of def.credentialFields) {
    const envNames = field.envFallback ?? [];
    let found: string | undefined;
    for (const name of envNames) {
      const v = process.env[name];
      if (v && v.length > 0) { found = v; break; }
    }
    if (found) {
      envCreds[field.name] = found;
    } else if (envNames.length > 0) {
      envCovered = false;
    } else {
      // No env fallback declared — that field can only come from DB.
      envCovered = false;
    }
  }
  if (envCovered && Object.keys(envCreds).length > 0) {
    return { providerId, source: "env", creds: envCreds };
  }

  // 2. DB row (per-agency)
  const row = await prisma.integration.findFirst({
    where: { agencyId: ctx.agencyId, provider: providerId, projectId: null },
    select: { credentials: true, status: true }
  });
  if (row && row.status !== "disconnected") {
    const dbCreds = (row.credentials as Record<string, string>) ?? {};
    // Merge env over DB so partial env overrides still work
    const merged = { ...dbCreds, ...envCreds };
    // We need at least one field present to call it usable
    if (Object.keys(merged).length > 0) {
      return { providerId, source: "db", creds: merged };
    }
  }

  return { providerId, source: "none", creds: {} };
}

/** Lightweight liveness check — does the provider have credentials configured? */
export async function isProviderAvailable(providerId: ProviderId, ctx: RunContext): Promise<boolean> {
  const r = await resolveCredentials(providerId, ctx);
  return r.source !== "none";
}
