"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";
import { analyzeAiAnswer, type AnalyzerResult } from "@/lib/ai-analyzer";

const PLATFORM_VALUES = ["chatgpt", "perplexity", "gemini", "claude", "ai_overview"] as const;

// =====================================================================
// AI VISIBILITY TESTS  (the recurring prompt definitions)
// =====================================================================

const testSchema = z.object({
  projectId: z.string().uuid(),
  prompt: z.string().min(1),
  platforms: z.array(z.enum(PLATFORM_VALUES)).min(1).default([...PLATFORM_VALUES]),
  cadence: z.enum(["manual", "daily", "weekly", "monthly"]).default("manual"),
  enabled: z.boolean().default(true),
  tags: z.array(z.string()).default([]),
  targetLocation: z.string().optional().nullable(),
  intent: z.enum(["informational", "commercial", "transactional", "navigational", "local"]).default("commercial"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  notes: z.string().optional().nullable()
});

function parseTestForm(formData: FormData) {
  const platforms = formData.getAll("platforms").map((p) => String(p));
  const tagsRaw = (formData.get("tags") as string) || "";
  return testSchema.parse({
    projectId: formData.get("projectId"),
    prompt: formData.get("prompt"),
    platforms: platforms.length > 0 ? platforms : [...PLATFORM_VALUES],
    cadence: (formData.get("cadence") as string) || "manual",
    enabled: formData.get("enabled") === "on" || formData.get("enabled") === "true",
    tags: tagsRaw ? tagsRaw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean) : [],
    targetLocation: (formData.get("targetLocation") as string) || null,
    intent: (formData.get("intent") as string) || "commercial",
    priority: (formData.get("priority") as string) || "medium",
    notes: (formData.get("notes") as string) || null
  });
}

export async function createAiTest(formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseTestForm(formData);
  const row = await prisma.aIVisibilityTest.create({ data });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "ai_test", entityId: row.id, action: "created",
    changes: { prompt: data.prompt, platforms: data.platforms, priority: data.priority }
  });
  revalidatePath("/ai-visibility");
  revalidatePath("/dashboard");
  return row;
}

export async function updateAiTest(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseTestForm(formData);
  await prisma.aIVisibilityTest.update({ where: { id }, data });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "ai_test", entityId: id, action: "updated",
    changes: { prompt: data.prompt }
  });
  revalidatePath("/ai-visibility");
}

export async function deleteAiTest(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.aIVisibilityTest.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "ai_test", entityId: id, action: "deleted"
  });
  revalidatePath("/ai-visibility");
}

// =====================================================================
// AI VISIBILITY RESULTS  (one row per platform run of a test)
// =====================================================================

const resultSchema = z.object({
  testId: z.string().uuid(),
  platform: z.enum(PLATFORM_VALUES),
  brandMentioned: z.boolean().default(false),
  position: z.union([z.coerce.number().int().min(1).max(50), z.literal("").transform(() => null), z.null()]).nullable().optional(),
  citedUrls: z.array(z.string()).default([]),
  competitorsMentioned: z.array(z.string()).default([]),
  sentiment: z.enum(["positive", "neutral", "negative", "none"]).default("neutral"),
  missingEntities: z.array(z.string()).default([]),
  actions: z.array(z.string()).default([]),
  rawAnswer: z.string().optional().nullable()
});

function toArray(v: FormDataEntryValue | null): string[] {
  if (!v) return [];
  return String(v).split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean);
}

function parseResultForm(formData: FormData) {
  return resultSchema.parse({
    testId: formData.get("testId"),
    platform: formData.get("platform"),
    brandMentioned: formData.get("brandMentioned") === "on" || formData.get("brandMentioned") === "true",
    position: formData.get("position") === "" ? null : formData.get("position"),
    citedUrls: toArray(formData.get("citedUrls")),
    competitorsMentioned: toArray(formData.get("competitorsMentioned")),
    sentiment: (formData.get("sentiment") as string) || "neutral",
    missingEntities: toArray(formData.get("missingEntities")),
    actions: toArray(formData.get("actions")),
    rawAnswer: (formData.get("rawAnswer") as string) || null
  });
}

export async function createAiResult(formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseResultForm(formData);
  const test = await prisma.aIVisibilityTest.findUnique({
    where: { id: data.testId },
    select: { projectId: true }
  });
  if (!test) throw new Error("Test not found");

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.aIVisibilityResult.create({
      data: {
        testId: data.testId, projectId: test.projectId, platform: data.platform,
        brandMentioned: data.brandMentioned,
        position: (data.position as number | null) ?? null,
        citedUrls: data.citedUrls, competitorsMentioned: data.competitorsMentioned,
        sentiment: data.sentiment, missingEntities: data.missingEntities,
        actions: data.actions, rawAnswer: data.rawAnswer ?? null
      }
    });
    await tx.aIVisibilityTest.update({
      where: { id: data.testId },
      data: { lastRunAt: new Date() }
    });
    return created;
  });

  await logActivity({
    agencyId, projectId: test.projectId, userId,
    entityType: "ai_result", entityId: row.id, action: "created",
    changes: { platform: data.platform, brandMentioned: data.brandMentioned }
  });
  revalidatePath("/ai-visibility");
  revalidatePath("/dashboard");
  return row;
}

export async function updateAiResult(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseResultForm(formData);
  const row = await prisma.aIVisibilityResult.update({
    where: { id },
    data: {
      platform: data.platform, brandMentioned: data.brandMentioned,
      position: (data.position as number | null) ?? null,
      citedUrls: data.citedUrls, competitorsMentioned: data.competitorsMentioned,
      sentiment: data.sentiment, missingEntities: data.missingEntities,
      actions: data.actions, rawAnswer: data.rawAnswer ?? null
    }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "ai_result", entityId: id, action: "updated"
  });
  revalidatePath("/ai-visibility");
}

export async function deleteAiResult(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.aIVisibilityResult.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "ai_result", entityId: id, action: "deleted"
  });
  revalidatePath("/ai-visibility");
}

// =====================================================================
// ANALYZER — converts pasted AI answer text into a structured result.
// Project context (brand, domain, competitors, services, city) is loaded
// server-side so the client only ships the prompt+text.
// =====================================================================

export async function analyzeAiAnswerAction(input: {
  testId: string;
  text: string;
  platform?: string;
}): Promise<AnalyzerResult> {
  if (!input.text || input.text.trim().length === 0) {
    throw new Error("Paste an AI answer first.");
  }

  const test = await prisma.aIVisibilityTest.findUnique({
    where: { id: input.testId },
    include: {
      project: {
        include: { competitorRows: { select: { domain: true, name: true } } }
      }
    }
  });
  if (!test) throw new Error("Test not found");

  const project = test.project;
  const services = (project.mainServices as string[]) ?? [];
  const extraCompetitorDomains = (project.competitors as string[]) ?? [];

  const knownCompetitors = [
    ...project.competitorRows.map((c) => ({ domain: c.domain, name: c.name })),
    ...extraCompetitorDomains.map((d) => ({ domain: d, name: null as string | null }))
  ];

  const contextEntities = [
    ...services,
    project.city, project.state, project.serviceArea, project.industry
  ].filter(Boolean) as string[];

  return analyzeAiAnswer({
    text: input.text,
    brandName: project.businessName,
    brandDomain: project.domain,
    knownCompetitors,
    contextEntities,
    platform: input.platform
  });
}
