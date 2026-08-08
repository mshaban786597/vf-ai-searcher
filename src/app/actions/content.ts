"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";
import { generateBrief, type GeneratedBrief, type PageType } from "@/lib/content-brief-generator";

const itemSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().min(1),
  pageType: z.enum(["homepage", "service", "city", "county", "blog", "faq", "comparison"]).default("blog"),
  status: z.enum(["idea", "brief", "writing", "editing", "published", "refresh"]).default("idea"),
  primaryKeyword: z.string().optional().nullable(),
  url: z.string().optional().nullable(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  assignedTo: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  targetLocation: z.string().optional().nullable(),
  notes: z.string().optional().nullable()
});

const briefSchema = z.object({
  secondaryKeywords: z.array(z.string()).default([]),
  entities: z.array(z.string()).default([]),
  faqs: z.array(z.string()).default([]),
  internalLinks: z.array(z.string()).default([]),
  outline: z.array(z.string()).default([]),
  schemaType: z.string().optional().nullable(),
  targetWords: z.coerce.number().int().min(100).default(1200),
  eeatNotes: z.string().optional().nullable(),
  aiAngle: z.string().optional().nullable(),
  serpIntent: z.string().optional().nullable(),
  seoTitle: z.string().optional().nullable(),
  metaDescription: z.string().optional().nullable(),
  h1: z.string().optional().nullable(),
  localTrustSignals: z.array(z.string()).default([]),
  aiVisibilityQuestions: z.array(z.string()).default([]),
  topicalCluster: z.string().optional().nullable(),
  conversionCta: z.string().optional().nullable()
});

function toArray(v: FormDataEntryValue | null): string[] {
  if (!v) return [];
  return String(v).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}
function toCommaArray(v: FormDataEntryValue | null): string[] {
  if (!v) return [];
  return String(v).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

function parseItemForm(formData: FormData) {
  return itemSchema.parse({
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    pageType: (formData.get("pageType") as string) || "blog",
    status: (formData.get("status") as string) || "idea",
    primaryKeyword: (formData.get("primaryKeyword") as string) || null,
    url: (formData.get("url") as string) || null,
    priority: (formData.get("priority") as string) || "medium",
    assignedTo: (formData.get("assignedTo") as string) || null,
    dueDate: (formData.get("dueDate") as string) || null,
    targetLocation: (formData.get("targetLocation") as string) || null,
    notes: (formData.get("notes") as string) || null
  });
}

function parseBriefForm(formData: FormData) {
  return briefSchema.parse({
    secondaryKeywords: toCommaArray(formData.get("secondaryKeywords")),
    entities: toCommaArray(formData.get("entities")),
    faqs: toArray(formData.get("faqs")),
    internalLinks: toCommaArray(formData.get("internalLinks")),
    outline: toArray(formData.get("outline")),
    schemaType: (formData.get("schemaType") as string) || null,
    targetWords: (formData.get("targetWords") as string) || 1200,
    eeatNotes: (formData.get("eeatNotes") as string) || null,
    aiAngle: (formData.get("aiAngle") as string) || null,
    serpIntent: (formData.get("serpIntent") as string) || null,
    seoTitle: (formData.get("seoTitle") as string) || null,
    metaDescription: (formData.get("metaDescription") as string) || null,
    h1: (formData.get("h1") as string) || null,
    localTrustSignals: toArray(formData.get("localTrustSignals")),
    aiVisibilityQuestions: toArray(formData.get("aiVisibilityQuestions")),
    topicalCluster: (formData.get("topicalCluster") as string) || null,
    conversionCta: (formData.get("conversionCta") as string) || null
  });
}

function itemDbPayload(item: z.infer<typeof itemSchema>) {
  return {
    projectId: item.projectId,
    title: item.title,
    pageType: item.pageType,
    status: item.status,
    primaryKeyword: item.primaryKeyword ?? null,
    url: item.url ?? null,
    priority: item.priority,
    assignedTo: item.assignedTo ?? null,
    dueDate: item.dueDate ? new Date(item.dueDate) : null,
    targetLocation: item.targetLocation ?? null,
    notes: item.notes ?? null
  };
}

/**
 * Create-or-update a content item, optionally with an attached brief.
 * - briefSubmitted: false → just save the item (used by the Kanban Add dialog)
 * - briefSubmitted: true  → save the item AND bump a new brief version
 */
export async function upsertContent(formData: FormData, idMaybe?: string) {
  const { userId, agencyId } = await getIdentity();
  const item = parseItemForm(formData);
  const briefSubmitted = formData.get("brief") === "true";
  const brief = briefSubmitted ? parseBriefForm(formData) : null;

  const result = await prisma.$transaction(async (tx) => {
    const upsertedItem = idMaybe
      ? await tx.contentItem.update({ where: { id: idMaybe }, data: itemDbPayload(item) })
      : await tx.contentItem.create({ data: itemDbPayload(item) });

    let newBrief = null as { id: string; version: number } | null;
    if (brief) {
      const last = await tx.contentBrief.findFirst({
        where: { contentItemId: upsertedItem.id },
        orderBy: { version: "desc" },
        select: { version: true }
      });
      const created = await tx.contentBrief.create({
        data: {
          contentItemId: upsertedItem.id,
          projectId: item.projectId,
          version: (last?.version ?? 0) + 1,
          ...brief
        }
      });
      newBrief = { id: created.id, version: created.version };
    }
    return { item: upsertedItem, brief: newBrief, action: idMaybe ? ("updated" as const) : ("created" as const) };
  });

  await logActivity({
    agencyId, projectId: item.projectId, userId,
    entityType: "content_item", entityId: result.item.id, action: result.action,
    changes: {
      title: item.title, status: item.status, priority: item.priority,
      ...(result.brief && { briefVersion: result.brief.version })
    }
  });

  revalidatePath("/content");
  revalidatePath(`/content/${result.item.id}`);
  return result.item;
}

/** Save just the brief for an existing content item — bumps the version. */
export async function saveBrief(itemId: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const brief = parseBriefForm(formData);

  const item = await prisma.contentItem.findUnique({
    where: { id: itemId },
    select: { projectId: true, title: true }
  });
  if (!item) throw new Error("Content item not found");

  const created = await prisma.$transaction(async (tx) => {
    const last = await tx.contentBrief.findFirst({
      where: { contentItemId: itemId }, orderBy: { version: "desc" }, select: { version: true }
    });
    return tx.contentBrief.create({
      data: { contentItemId: itemId, projectId: item.projectId, version: (last?.version ?? 0) + 1, ...brief }
    });
  });

  await logActivity({
    agencyId, projectId: item.projectId, userId,
    entityType: "content_brief", entityId: created.id, action: "created",
    changes: { contentItemId: itemId, version: created.version, title: item.title }
  });

  revalidatePath(`/content/${itemId}`);
  revalidatePath("/content");
  return created;
}

/** Status quick-change (used by the Kanban arrows + "Mark as published" buttons). */
export async function moveContent(id: string, status: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.contentItem.update({
    where: { id },
    data: {
      status,
      ...(status === "published" ? { publishedAt: new Date() } : {})
    }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "content_item", entityId: id, action: "status_changed",
    changes: { to: status }
  });
  revalidatePath("/content");
  revalidatePath(`/content/${id}`);
}

export async function deleteContent(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.contentItem.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "content_item", entityId: id, action: "deleted",
    changes: { title: row.title }
  });
  revalidatePath("/content");
}

/**
 * Generate a structured brief from project + item context.
 * Returns the brief without saving — the UI can review then call saveBrief.
 */
export async function generateBriefAction(itemId: string): Promise<GeneratedBrief> {
  const item = await prisma.contentItem.findUnique({
    where: { id: itemId },
    include: { project: true }
  });
  if (!item) throw new Error("Content item not found");

  const project = item.project;
  return generateBrief({
    businessName: project.businessName,
    domain: project.domain,
    industry: project.industry,
    city: project.city,
    state: project.state,
    country: project.country,
    serviceArea: project.serviceArea,
    mainServices: (project.mainServices as string[]) ?? [],
    competitors: (project.competitors as string[]) ?? [],
    pageTitle: item.title,
    pageType: item.pageType as PageType,
    primaryKeyword: item.primaryKeyword,
    targetUrl: item.url,
    targetLocation: item.targetLocation
  });
}
