import "server-only";
import { prisma } from "./prisma";
import type { ActivityAction } from "@/types/database";

export async function logActivity(input: {
  agencyId?: string | null;
  projectId?: string | null;
  userId: string;
  entityType: string;
  entityId?: string | null;
  action: ActivityAction;
  changes?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        agencyId: input.agencyId ?? null,
        projectId: input.projectId ?? null,
        userId: input.userId,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        action: input.action,
        changes: (input.changes ?? {}) as object,
        metadata: (input.metadata ?? {}) as object
      }
    });
  } catch (err) {
    // Activity logs should never block a primary write.
    console.error("[activity.log] failed", err);
  }
}
