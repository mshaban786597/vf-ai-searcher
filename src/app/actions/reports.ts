"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";
import { buildMonthlyReportData } from "@/lib/report-data";

const SECTION_TYPES = [
  "executive_summary", "score_snapshot", "keyword_performance",
  "content_progress", "ai_visibility", "completed_work", "next_month_roadmap"
] as const;

const reportSchema = z.object({
  projectId: z.string().uuid(),
  month: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(["draft", "ready", "exported"]).default("draft")
});

/**
 * Create a new auto-populated report. Runs the report-data engine for the
 * project + month and writes the report + 7 section rows in one transaction.
 */
export async function createReportAutoPopulated(input: { projectId: string; month: string; title?: string }) {
  const { userId, agencyId } = await getIdentity();
  const built = await buildMonthlyReportData(input.projectId, input.month);

  const report = await prisma.$transaction(async (tx) => {
    const existing = await tx.report.findUnique({
      where: { projectId_month: { projectId: input.projectId, month: input.month } }
    });
    if (existing) throw new Error(`A report for ${built.meta.monthLabel} already exists. Open it from the list.`);

    const created = await tx.report.create({
      data: {
        projectId: input.projectId,
        agencyId,
        month: input.month,
        title: input.title?.trim() || `${built.meta.projectName} · ${built.meta.monthLabel}`,
        status: "draft",
        scoreSnapshot: built.scores as any
      }
    });

    const sectionsToCreate = SECTION_TYPES.map((t, i) => ({
      reportId: created.id,
      sectionType: t,
      body: built.sections[t].body,
      data: built.sections[t].data as any,
      position: i
    }));
    await tx.reportSection.createMany({ data: sectionsToCreate });

    return created;
  });

  await logActivity({
    agencyId, projectId: input.projectId, userId,
    entityType: "report", entityId: report.id, action: "created",
    changes: { month: built.meta.month, autoPopulated: true }
  });

  revalidatePath("/reports");
  revalidatePath(`/reports/${report.id}`);
  return report;
}

/**
 * Regenerate every section from live project data (preserves report id +
 * title + status but replaces all section rows + scoreSnapshot).
 */
export async function regenerateReport(reportId: string) {
  const { userId, agencyId } = await getIdentity();
  const existing = await prisma.report.findUniqueOrThrow({ where: { id: reportId } });
  const built = await buildMonthlyReportData(existing.projectId, existing.month);

  await prisma.$transaction(async (tx) => {
    await tx.report.update({
      where: { id: reportId },
      data: { scoreSnapshot: built.scores as any }
    });
    await tx.reportSection.deleteMany({ where: { reportId } });
    await tx.reportSection.createMany({
      data: SECTION_TYPES.map((t, i) => ({
        reportId,
        sectionType: t,
        body: built.sections[t].body,
        data: built.sections[t].data as any,
        position: i
      }))
    });
  });

  await logActivity({
    agencyId, projectId: existing.projectId, userId,
    entityType: "report", entityId: reportId, action: "updated",
    changes: { regenerated: true }
  });
  revalidatePath(`/reports/${reportId}`);
  revalidatePath("/reports");
}

/** Update top-level report fields (title, status, month). Does not touch sections. */
export async function updateReportMeta(reportId: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = reportSchema.parse({
    projectId: formData.get("projectId"),
    month: formData.get("month"),
    title: formData.get("title"),
    status: (formData.get("status") as string) || "draft"
  });
  await prisma.report.update({
    where: { id: reportId },
    data: { title: data.title, month: data.month, status: data.status }
  });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "report", entityId: reportId, action: "updated",
    changes: { title: data.title, status: data.status }
  });
  revalidatePath("/reports");
  revalidatePath(`/reports/${reportId}`);
}

/** Save just the body (narrative) of one section — without touching its data JSONB. */
export async function updateSectionBody(sectionId: string, body: string) {
  const { userId, agencyId } = await getIdentity();
  const section = await prisma.reportSection.findUniqueOrThrow({
    where: { id: sectionId },
    include: { report: { select: { projectId: true } } }
  });
  await prisma.reportSection.update({
    where: { id: sectionId },
    data: { body: body.trim() || null }
  });
  await logActivity({
    agencyId, projectId: section.report.projectId, userId,
    entityType: "report_section", entityId: sectionId, action: "updated",
    changes: { sectionType: section.sectionType }
  });
  revalidatePath(`/reports/${section.reportId}`);
}

export async function markReportExported(id: string, url?: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.report.update({
    where: { id },
    data: { status: "exported", exportedAt: new Date(), exportedUrl: url ?? null }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "report", entityId: id, action: "exported",
    changes: { url: url ?? null }
  });
  revalidatePath(`/reports/${id}`);
  revalidatePath("/reports");
}

export async function deleteReport(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.report.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "report", entityId: id, action: "deleted"
  });
  revalidatePath("/reports");
}
