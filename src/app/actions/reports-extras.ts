"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";

/** Tiny helper used by the toolbar to flip a report's status without
 *  touching its title or month. */
export async function setReportStatus(reportId: string, status: "draft" | "ready" | "exported" = "ready") {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.report.update({
    where: { id: reportId },
    data: { status }
  });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "report", entityId: reportId, action: "status_changed",
    changes: { to: status }
  });
  revalidatePath(`/reports/${reportId}`);
  revalidatePath("/reports");
}
