"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";

export async function updateAgencySettings(formData: FormData) {
  const { userId, agencyId } = await getIdentity();

  const name = (formData.get("agencyName") as string) || "Valiant Agency";
  const contactEmail = (formData.get("contactEmail") as string) || null;
  const website = (formData.get("website") as string) || null;
  const logoUrl = (formData.get("logoUrl") as string) || null;
  const brandPrimary = (formData.get("brandPrimary") as string) || "#6366f1";
  const brandAccent = (formData.get("brandAccent") as string) || "#22d3ee";

  // Free-form blobs from the Settings UI (apiKeys, integrations toggles, members list).
  // The integrations checkbox toggles still flow through Integration rows (below).
  const settings = {
    apiKeys: safeJsonParse(formData.get("apiKeys") as string, {}),
    members: safeJsonParse(formData.get("members") as string, [])
  };

  await prisma.agency.update({
    where: { id: agencyId },
    data: { name, contactEmail, website, logoUrl, brandPrimary, brandAccent, settings }
  });

  await logActivity({
    agencyId, userId, entityType: "agency", entityId: agencyId, action: "updated",
    changes: { name, brandPrimary, brandAccent }
  });

  // Sync integrations toggles into Integration rows.
  const toggles = safeJsonParse(formData.get("integrations") as string, {} as Record<string, boolean>);
  for (const [provider, enabled] of Object.entries(toggles)) {
    const existing = await prisma.integration.findFirst({
      where: { agencyId, provider, projectId: null }
    });
    if (existing) {
      await prisma.integration.update({
        where: { id: existing.id },
        data: { status: enabled ? "connected" : "disconnected" }
      });
    } else if (enabled) {
      await prisma.integration.create({
        data: { agencyId, provider, status: "connected" }
      });
    }
  }

  revalidatePath("/settings");
}

function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
