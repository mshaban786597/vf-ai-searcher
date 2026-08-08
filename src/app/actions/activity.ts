"use server";
import { prisma } from "@/lib/prisma";
import { getIdentity } from "@/lib/identity";

export interface ActivityFeedItem {
  id: string;
  entityType: string;
  entityId: string | null;
  action: string;
  createdAt: string;
  changes: Record<string, unknown>;
  projectName: string | null;
  projectColor: string | null;
  userName: string | null;
}

export async function getRecentActivity(limit = 30): Promise<ActivityFeedItem[]> {
  const { agencyId } = await getIdentity();
  const rows = await prisma.activityLog.findMany({
    where: { agencyId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      project: { select: { businessName: true, brandColor: true } },
      user:    { select: { fullName: true, email: true } }
    }
  });
  return rows.map((r) => ({
    id: r.id,
    entityType: r.entityType,
    entityId: r.entityId,
    action: r.action,
    createdAt: r.createdAt.toISOString(),
    changes: (r.changes as Record<string, unknown>) ?? {},
    projectName: r.project?.businessName ?? null,
    projectColor: r.project?.brandColor ?? null,
    userName: r.user?.fullName ?? r.user?.email ?? null
  }));
}
