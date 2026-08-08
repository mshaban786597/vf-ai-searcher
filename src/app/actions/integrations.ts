"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";
import {
  PROVIDER_BY_ID, resolveCredentials,
  DataForSEO, PageSpeed, GSC, GBP, LLM, Ubersuggest
} from "@/lib/integrations";
import type { ProviderId, ProviderStatus } from "@/lib/integrations/types";

const PROVIDER_IDS = ["dataforseo", "pagespeed", "gsc", "gbp", "openai", "anthropic", "perplexity", "gemini", "deepseek", "ubersuggest"] as const;

const upsertSchema = z.object({
  provider: z.enum(PROVIDER_IDS),
  projectId: z.string().uuid().nullable().optional(),
  status: z.enum(["connected", "disconnected", "error", "pending"]).default("connected"),
  credentials: z.record(z.string(), z.string()).default({}),
  config: z.record(z.string(), z.unknown()).optional()
});

/** Per-provider save from the Settings UI. Keys never leave the server. */
export async function upsertIntegration(input: z.input<typeof upsertSchema>) {
  const { userId, agencyId } = await getIdentity();
  const data = upsertSchema.parse(input);

  // Drop empty strings so a half-filled form doesn't wipe a real value.
  const cleanedCreds: Record<string, string> = {};
  for (const [k, v] of Object.entries(data.credentials)) {
    if (v && v.length > 0) cleanedCreds[k] = v;
  }

  const existing = await prisma.integration.findFirst({
    where: { agencyId, provider: data.provider, projectId: data.projectId ?? null }
  });

  const row = existing
    ? await prisma.integration.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          // Merge: keep any keys not provided in this submit
          credentials: { ...((existing.credentials as Record<string, string>) ?? {}), ...cleanedCreds },
          config: (data.config ?? existing.config) as any
        }
      })
    : await prisma.integration.create({
        data: {
          agencyId,
          projectId: data.projectId ?? null,
          provider: data.provider,
          status: data.status,
          credentials: cleanedCreds as any,
          config: (data.config ?? {}) as any
        }
      });

  await logActivity({
    agencyId, projectId: data.projectId ?? null, userId,
    entityType: "integration", entityId: row.id,
    action: existing ? "updated" : "created",
    changes: { provider: data.provider, status: data.status, hasCreds: Object.keys(cleanedCreds).length > 0 }
  });
  revalidatePath("/settings");
  return row;
}

export async function deleteIntegration(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.integration.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "integration", entityId: id, action: "deleted",
    changes: { provider: row.provider }
  });
  revalidatePath("/settings");
}

// =====================================================================
// Run + Test helpers
// =====================================================================

export interface IntegrationTestReport {
  provider: ProviderId;
  ok: boolean;
  mocked: boolean;
  source: "env" | "db" | "none";
  message: string;
  sampleSnippet?: string;
  durationMs: number;
}

/** Hit a known-safe endpoint per provider to confirm credentials work. */
export async function testIntegration(provider: ProviderId, projectDomainHint?: string): Promise<IntegrationTestReport> {
  const ctx = await getIdentity();
  const def = PROVIDER_BY_ID[provider];
  if (!def) return { provider, ok: false, mocked: false, source: "none", message: "Unknown provider.", durationMs: 0 };

  const t0 = Date.now();
  try {
    switch (provider) {
      case "dataforseo": {
        const r = await DataForSEO.getKeywordVolume({ agencyId: ctx.agencyId, userId: ctx.userId }, { keywords: ["seo"] });
        return summarize(r, `Volume sample: "seo" → ${r.data[0]?.searchVolume ?? "?"}/mo`);
      }
      case "ubersuggest": {
        const r = await Ubersuggest.getKeywordIdeas({ agencyId: ctx.agencyId, userId: ctx.userId }, { keyword: "seo" });
        return summarize(r, `Ideas for "seo": ${r.data.length} keywords`);
      }
      case "pagespeed": {
        if (!projectDomainHint) return { provider, ok: false, mocked: false, source: "none", message: "Add a project with a real domain first, then test again.", durationMs: Date.now() - t0 };
        const r = await PageSpeed.analyzePageSpeed({ agencyId: ctx.agencyId, userId: ctx.userId }, { url: `https://${projectDomainHint}/`, strategy: "mobile" });
        return summarize(r, `Performance: ${r.data.performance}, LCP: ${r.data.lcp.value}s, CLS: ${r.data.cls.value}`);
      }
      case "gsc": {
        if (!projectDomainHint) return { provider, ok: false, mocked: false, source: "none", message: "Add a project with a real domain first, then test again.", durationMs: Date.now() - t0 };
        const today = new Date().toISOString().slice(0, 10);
        const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
        const r = await GSC.getSearchAnalyticsSummary({ agencyId: ctx.agencyId, userId: ctx.userId }, {
          siteUrl: `sc-domain:${projectDomainHint}`, startDate: monthAgo, endDate: today
        });
        return summarize(r, `Clicks: ${r.data.clicks}, Impressions: ${r.data.impressions}, CTR: ${r.data.ctr}%`);
      }
      case "gbp": {
        const r = await GBP.getGBPInsights({ agencyId: ctx.agencyId, userId: ctx.userId }, { locationId: "test-location", identifier: projectDomainHint });
        return summarize(r, `Reviews: ${r.data.reviews.count}, Calls/mo: ${r.data.callsThisMonth}`);
      }
      case "openai":
      case "anthropic":
      case "perplexity":
      case "gemini":
      case "deepseek": {
        const r = await LLM.chatComplete(provider, { agencyId: ctx.agencyId, userId: ctx.userId }, {
          prompt: "Reply with the word PONG and nothing else.", maxTokens: 8, temperature: 0
        });
        return summarize(r, `Response: "${r.data.text.slice(0, 60)}"`);
      }
    }
  } catch (err: any) {
    return {
      provider, ok: false, mocked: false, source: "none",
      message: err?.message ?? String(err),
      durationMs: Date.now() - t0
    };
  }
}

function summarize<T>(r: { ok: boolean; mocked: boolean; source: "env" | "db" | "none"; data: T; error?: { message: string }; durationMs: number }, sample: string): IntegrationTestReport {
  if (r.mocked && r.source === "none") {
    return {
      provider: (r as any).provider, ok: false, mocked: true, source: "none",
      message: "No credentials configured — no data available. Add an API key to see real results.",
      sampleSnippet: sample, durationMs: r.durationMs
    };
  }
  if (!r.ok && r.error) {
    return {
      provider: (r as any).provider, ok: false, mocked: r.mocked, source: r.source,
      message: r.error.message, sampleSnippet: sample, durationMs: r.durationMs
    };
  }
  return {
    provider: (r as any).provider, ok: true, mocked: false, source: r.source,
    message: "OK", sampleSnippet: sample, durationMs: r.durationMs
  };
}

/** Snapshot of every provider's current connection state (server-only). */
export async function getProviderStatuses(): Promise<ProviderStatus[]> {
  const { agencyId } = await getIdentity();
  const rows = await prisma.integration.findMany({ where: { agencyId, projectId: null } });
  const byProvider = new Map(rows.map((r) => [r.provider, r]));

  const out: ProviderStatus[] = [];
  for (const id of PROVIDER_IDS) {
    const row = byProvider.get(id);
    const resolved = await resolveCredentials(id, { agencyId });
    out.push({
      provider: id,
      available: resolved.source !== "none",
      source: resolved.source,
      lastSyncedAt: row?.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
      status: (row?.status as ProviderStatus["status"]) ?? (resolved.source === "env" ? "connected" : "disconnected"),
      error: row?.error ?? null
    });
  }
  return out;
}
