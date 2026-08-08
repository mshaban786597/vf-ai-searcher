"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";

function toArray(input: unknown): string[] {
  if (Array.isArray(input)) return input.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof input === "string") return input.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  return [];
}
function toLines(input: unknown): string[] {
  if (Array.isArray(input)) return input.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof input === "string") return input.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return [];
}

const schema = z.object({
  projectId: z.string().uuid(),
  domain: z.string().min(1),
  name: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  mainServices: z.string().optional(),
  estimatedAuthority: z.coerce.number().int().min(0).max(100).default(0),
  estimatedTraffic: z.coerce.number().int().min(0).default(0),
  topPages: z.string().optional(),
  keywordGaps: z.string().optional(),
  contentGaps: z.string().optional(),
  localGaps: z.string().optional(),
  aiVisibilityGaps: z.string().optional(),
  weaknesses: z.string().optional(),
  opportunities: z.string().optional(),
  backlinkNotes: z.string().optional().nullable()
});

function parseForm(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const parsed = schema.parse({
    projectId: raw.projectId,
    domain: raw.domain,
    name: raw.name || null,
    location: raw.location || null,
    mainServices: raw.mainServices as string,
    estimatedAuthority: raw.estimatedAuthority || 0,
    estimatedTraffic: raw.estimatedTraffic || 0,
    topPages: raw.topPages as string,
    keywordGaps: raw.keywordGaps as string,
    contentGaps: raw.contentGaps as string,
    localGaps: raw.localGaps as string,
    aiVisibilityGaps: raw.aiVisibilityGaps as string,
    weaknesses: raw.weaknesses as string,
    opportunities: raw.opportunities as string,
    backlinkNotes: raw.backlinkNotes || null
  });
  return {
    projectId: parsed.projectId,
    domain: parsed.domain.replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase(),
    name: parsed.name,
    location: parsed.location,
    mainServices: toArray(parsed.mainServices),
    estimatedAuthority: parsed.estimatedAuthority,
    estimatedTraffic: parsed.estimatedTraffic,
    topPages: toLines(parsed.topPages),
    keywordGaps: toLines(parsed.keywordGaps),
    contentGaps: toLines(parsed.contentGaps),
    localGaps: toLines(parsed.localGaps),
    aiVisibilityGaps: toLines(parsed.aiVisibilityGaps),
    weaknesses: toLines(parsed.weaknesses),
    opportunities: toLines(parsed.opportunities),
    backlinkNotes: parsed.backlinkNotes
  };
}

export async function createCompetitor(formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  const row = await prisma.competitor.create({ data });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "competitor", entityId: row.id, action: "created",
    changes: { domain: data.domain, authority: data.estimatedAuthority }
  });
  revalidatePath("/competitors");
  return row;
}

export async function updateCompetitor(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  await prisma.competitor.update({ where: { id }, data });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "competitor", entityId: id, action: "updated"
  });
  revalidatePath("/competitors");
  revalidatePath(`/competitors/${id}`);
}

export async function deleteCompetitor(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.competitor.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "competitor", entityId: id, action: "deleted"
  });
  revalidatePath("/competitors");
}

const metricsSchema = z.object({
  domainAuthority: z.coerce.number().int().min(0).max(100).optional(),
  indexedContentCount: z.coerce.number().int().min(0).optional(),
  topicalCoverage: z.coerce.number().int().min(0).max(100).optional(),
  localPagesCount: z.coerce.number().int().min(0).optional(),
  reviewsCount: z.coerce.number().int().min(0).optional(),
  aiMentionRate: z.coerce.number().int().min(0).max(100).optional(),
  contentDepthScore: z.coerce.number().int().min(0).max(100).optional(),
  schemaQuality: z.coerce.number().int().min(0).max(100).optional(),
  gbpOptimizationScore: z.coerce.number().int().min(0).max(100).optional()
});

/** Update only the comparison-table metrics snapshot for a competitor. */
export async function updateComparisonMetrics(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const raw = Object.fromEntries(formData);
  const cleaned: Record<string, number | undefined> = {};
  for (const k of [
    "domainAuthority", "indexedContentCount", "topicalCoverage", "localPagesCount",
    "reviewsCount", "aiMentionRate", "contentDepthScore", "schemaQuality", "gbpOptimizationScore"
  ]) {
    const v = raw[k];
    if (v === "" || v == null) continue;
    cleaned[k] = Number(v);
  }
  const data = metricsSchema.parse(cleaned);
  // Strip undefined to keep the JSONB compact
  const payload = Object.fromEntries(Object.entries(data).filter(([, v]) => v != null));
  const row = await prisma.competitor.update({
    where: { id }, data: { comparisonMetrics: payload }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "competitor", entityId: id, action: "updated",
    changes: { field: "comparison_metrics" }
  });
  revalidatePath("/competitors");
  revalidatePath(`/competitors/${id}`);
}

/** Save just the lists used by the detail page (gap editing without re-saving the whole row). */
export async function updateCompetitorLists(id: string, lists: {
  topPages?: string[]; keywordGaps?: string[]; contentGaps?: string[];
  localGaps?: string[]; aiVisibilityGaps?: string[]; weaknesses?: string[]; opportunities?: string[];
  backlinkNotes?: string | null;
}) {
  const { userId, agencyId } = await getIdentity();
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(lists)) {
    if (v !== undefined) data[k] = v;
  }
  const row = await prisma.competitor.update({ where: { id }, data });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "competitor", entityId: id, action: "updated",
    changes: { fields: Object.keys(lists) }
  });
  revalidatePath(`/competitors/${id}`);
  revalidatePath("/competitors");
}
