import "server-only";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import type { ProviderId, RunContext } from "./types";

/**
 * Record a successful API call:
 *   - Update integrations.last_synced_at, clear error
 *   - Write an activity_log entry
 * Upserts the integration row if it doesn't exist yet (so even env-only
 * providers get tracked once they're used).
 */
export async function logIntegrationSuccess(
  providerId: ProviderId,
  ctx: RunContext,
  meta: { capability?: string; durationMs?: number } = {}
) {
  try {
    const existing = await prisma.integration.findFirst({
      where: { agencyId: ctx.agencyId, provider: providerId, projectId: null }
    });
    if (existing) {
      await prisma.integration.update({
        where: { id: existing.id },
        data: { status: "connected", lastSyncedAt: new Date(), error: null }
      });
    } else {
      await prisma.integration.create({
        data: {
          agencyId: ctx.agencyId,
          provider: providerId,
          status: "connected",
          lastSyncedAt: new Date(),
          error: null
        }
      });
    }
    if (ctx.userId) {
      await logActivity({
        agencyId: ctx.agencyId,
        projectId: ctx.projectId ?? null,
        userId: ctx.userId,
        entityType: "integration",
        action: "synced",
        changes: { provider: providerId, ...meta }
      });
    }
  } catch (err) {
    console.error(`[integrations.logger] logIntegrationSuccess failed for ${providerId}`, err);
  }
}

/**
 * Record a failed API call. Surfaces the message on integrations.error so
 * the Settings UI can display it. Never throws.
 */
export async function logIntegrationFailure(
  providerId: ProviderId,
  ctx: RunContext,
  err: unknown,
  meta: { capability?: string; status?: number } = {}
) {
  const message = serializeError(err);
  console.error(`[integrations.${providerId}] failure`, { ctx, meta, error: message });
  try {
    const existing = await prisma.integration.findFirst({
      where: { agencyId: ctx.agencyId, provider: providerId, projectId: null }
    });
    if (existing) {
      await prisma.integration.update({
        where: { id: existing.id },
        data: { status: "error", error: message.slice(0, 1000) }
      });
    } else {
      await prisma.integration.create({
        data: {
          agencyId: ctx.agencyId,
          provider: providerId,
          status: "error",
          error: message.slice(0, 1000)
        }
      });
    }
    if (ctx.userId) {
      await logActivity({
        agencyId: ctx.agencyId,
        projectId: ctx.projectId ?? null,
        userId: ctx.userId,
        entityType: "integration",
        action: "synced",
        changes: { provider: providerId, ok: false, error: message, ...meta }
      });
    }
  } catch (logErr) {
    console.error(`[integrations.logger] logIntegrationFailure failed for ${providerId}`, logErr);
  }
}

function serializeError(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  if (typeof err === "string") return err;
  try { return JSON.stringify(err); } catch { return "Unknown error"; }
}
