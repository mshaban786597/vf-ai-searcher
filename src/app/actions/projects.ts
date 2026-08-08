"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";

const projectSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  domain: z.string().min(1, "Domain is required"),
  country: z.string().default("US"),
  state: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  serviceArea: z.string().optional().nullable(),
  industry: z.string().optional().nullable(),
  mainServices: z.union([z.string(), z.array(z.string())]).optional(),
  competitors: z.union([z.string(), z.array(z.string())]).optional(),
  gbpUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  brandColor: z.string().default("#6366f1"),
  status: z.enum(["active", "paused", "archived"]).default("active")
});

function toArray(input: string | string[] | undefined): string[] {
  if (Array.isArray(input)) return input.map((s) => s.trim()).filter(Boolean);
  if (typeof input === "string" && input.trim()) {
    return input.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function normalizeDomain(d: string): string {
  return d.trim().replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();
}

function parseForm(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const parsed = projectSchema.parse({
    businessName: raw.businessName,
    domain: raw.domain,
    country: (raw.country as string) || "US",
    state: raw.state || null,
    city: raw.city || null,
    serviceArea: raw.serviceArea || null,
    industry: raw.industry || null,
    mainServices: raw.mainServices,
    competitors: raw.competitors,
    gbpUrl: raw.gbpUrl || null,
    notes: raw.notes || null,
    brandColor: (raw.brandColor as string) || "#6366f1",
    status: (raw.status as any) || "active"
  });
  return {
    ...parsed,
    domain: normalizeDomain(parsed.domain),
    mainServices: toArray(parsed.mainServices),
    competitors: toArray(parsed.competitors).map(normalizeDomain).filter(Boolean)
  };
}

export async function createProject(formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  const project = await prisma.project.create({
    data: {
      agencyId,
      ownerId: userId,
      businessName: data.businessName,
      domain: data.domain,
      country: data.country,
      state: data.state ?? null,
      city: data.city ?? null,
      serviceArea: data.serviceArea ?? null,
      industry: data.industry ?? null,
      mainServices: data.mainServices,
      competitors: data.competitors,
      gbpUrl: data.gbpUrl ?? null,
      notes: data.notes ?? null,
      brandColor: data.brandColor,
      status: data.status
    }
  });
  await logActivity({
    agencyId, projectId: project.id, userId,
    entityType: "project", entityId: project.id, action: "created",
    changes: { businessName: data.businessName, domain: data.domain }
  });
  revalidatePath("/projects");
  revalidatePath("/dashboard");
  return project;
}

export async function updateProject(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  await prisma.project.update({
    where: { id },
    data: {
      businessName: data.businessName,
      domain: data.domain,
      country: data.country,
      state: data.state ?? null,
      city: data.city ?? null,
      serviceArea: data.serviceArea ?? null,
      industry: data.industry ?? null,
      mainServices: data.mainServices,
      competitors: data.competitors,
      gbpUrl: data.gbpUrl ?? null,
      notes: data.notes ?? null,
      brandColor: data.brandColor,
      status: data.status
    }
  });
  await logActivity({
    agencyId, projectId: id, userId,
    entityType: "project", entityId: id, action: "updated",
    changes: { businessName: data.businessName, domain: data.domain }
  });
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  revalidatePath("/dashboard");
}

export async function deleteProject(id: string) {
  const { userId, agencyId } = await getIdentity();
  const existing = await prisma.project.findUnique({
    where: { id }, select: { businessName: true, domain: true }
  });
  await prisma.project.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: null, userId,
    entityType: "project", entityId: id, action: "deleted",
    changes: existing ?? {}
  });
  revalidatePath("/projects");
  revalidatePath("/dashboard");
}
