"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";
import { Ubersuggest } from "@/lib/integrations";

export interface KeywordIdea {
  keyword: string;
  searchVolume: number;
  cpc: number;
  competition: number;
}

/**
 * Fetch keyword ideas from Ubersuggest using the agency's saved credentials.
 * Honest result: empty array + message when no API token is configured.
 */
export async function fetchUbersuggestIdeas(seed: string): Promise<{ ideas: KeywordIdea[]; message?: string }> {
  const ctx = await getIdentity();
  const r = await Ubersuggest.getKeywordIdeas(ctx, { keyword: seed.trim().slice(0, 100) });
  if (r.mocked || !r.ok) {
    return { ideas: [], message: "Ubersuggest not connected — add your API token in Settings → Integrations → Ubersuggest." };
  }
  return {
    ideas: r.data.map((d) => ({
      keyword: d.keyword,
      searchVolume: d.searchVolume,
      cpc: d.cpc,
      competition: d.competition
    }))
  };
}

const kwSchema = z.object({
  projectId: z.string().uuid(),
  keyword: z.string().min(1),
  intent: z.enum(["informational", "commercial", "transactional", "navigational", "local"]).default("informational"),
  location: z.string().optional().nullable(),
  searchVolume: z.coerce.number().int().min(0).default(0),
  difficulty: z.coerce.number().int().min(0).max(100).default(0),
  cpc: z.coerce.number().min(0).default(0),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  currentRank: z
    .union([z.coerce.number().int().min(1).max(100), z.literal("").transform(() => null), z.null()])
    .nullable()
    .optional(),
  targetUrl: z.string().optional().nullable(),
  aiPotential: z.coerce.number().int().min(0).max(100).default(50),
  contentStatus: z.enum(["none", "planned", "brief", "draft", "published"]).default("none"),
  notes: z.string().optional().nullable()
});

function parseForm(formData: FormData) {
  const raw = Object.fromEntries(formData);
  return kwSchema.parse({
    projectId: raw.projectId,
    keyword: raw.keyword,
    intent: raw.intent || "informational",
    location: raw.location || null,
    searchVolume: raw.searchVolume || 0,
    difficulty: raw.difficulty || 0,
    cpc: raw.cpc || 0,
    priority: raw.priority || "medium",
    currentRank: raw.currentRank === "" ? null : raw.currentRank,
    targetUrl: raw.targetUrl || null,
    aiPotential: raw.aiPotential || 50,
    contentStatus: raw.contentStatus || "none",
    notes: raw.notes || null
  });
}

export async function createKeyword(formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  const row = await prisma.keyword.create({ data });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "keyword", entityId: row.id, action: "created",
    changes: { keyword: data.keyword, intent: data.intent, priority: data.priority }
  });
  revalidatePath("/keywords");
  revalidatePath("/dashboard");
  return row;
}

export async function updateKeyword(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  const previous = await prisma.keyword.findUnique({
    where: { id }, select: { currentRank: true }
  });
  const updated = await prisma.keyword.update({
    where: { id },
    data: {
      ...data,
      // Track rank movement automatically on every edit.
      previousRank: previous?.currentRank ?? undefined
    }
  });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "keyword", entityId: updated.id, action: "updated",
    changes: {
      keyword: data.keyword,
      currentRank: data.currentRank,
      previousRank: previous?.currentRank ?? null
    }
  });
  revalidatePath("/keywords");
  revalidatePath(`/keywords/${id}`);
  revalidatePath("/dashboard");
  return updated;
}

export async function deleteKeyword(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.keyword.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "keyword", entityId: id, action: "deleted",
    changes: { keyword: row.keyword }
  });
  revalidatePath("/keywords");
  revalidatePath("/dashboard");
}

/** Bulk delete by ID list. Returns the deleted count. */
export async function deleteKeywords(ids: string[]) {
  if (ids.length === 0) return 0;
  const { userId, agencyId } = await getIdentity();
  const rows = await prisma.keyword.findMany({
    where: { id: { in: ids } },
    select: { id: true, projectId: true, keyword: true }
  });
  const result = await prisma.keyword.deleteMany({ where: { id: { in: ids } } });
  for (const r of rows) {
    await logActivity({
      agencyId, projectId: r.projectId, userId,
      entityType: "keyword", entityId: r.id, action: "deleted",
      changes: { keyword: r.keyword, bulk: true }
    });
  }
  revalidatePath("/keywords");
  revalidatePath("/dashboard");
  return result.count;
}

/** Inline SERP notes save (used by the keyword detail page). */
export async function setSerpNotes(id: string, serpNotes: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.keyword.update({
    where: { id },
    data: { serpNotes: serpNotes.trim() || null }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "keyword", entityId: id, action: "updated",
    changes: { field: "serpNotes" }
  });
  revalidatePath(`/keywords/${id}`);
}

/** Replace the competitor → rank map. Strings coerced to numbers. */
export async function setCompetitorRanks(id: string, ranks: Record<string, number | string>) {
  const cleaned: Record<string, number> = {};
  for (const [domain, rank] of Object.entries(ranks)) {
    const d = String(domain).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
    const r = Number(rank);
    if (!d) continue;
    if (Number.isFinite(r) && r >= 1 && r <= 100) cleaned[d] = Math.round(r);
  }
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.keyword.update({
    where: { id },
    data: { competitorRanks: cleaned }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "keyword", entityId: id, action: "updated",
    changes: { field: "competitorRanks", count: Object.keys(cleaned).length }
  });
  revalidatePath(`/keywords/${id}`);
}
