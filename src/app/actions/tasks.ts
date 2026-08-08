"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";

const CATEGORIES = [
  "Technical SEO", "Content", "Local SEO", "AEO", "GEO",
  "Backlinks", "Schema", "GBP", "Conversion", "CRO", "Reporting"
] as const;

const schema = z.object({
  projectId: z.string().uuid().nullable().optional(),
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  dueDate: z.string().optional().nullable(),
  category: z.enum(CATEGORIES).default("Technical SEO"),
  assignedTo: z.string().uuid().nullable().optional(),
  status: z.enum(["backlog", "priority", "in_progress", "review", "completed"]).default("backlog"),
  impactScore: z.coerce.number().int().min(1).max(10).default(5),
  effortScore: z.coerce.number().int().min(1).max(10).default(5)
});

function parseForm(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const parsed = schema.parse({
    projectId: raw.projectId && String(raw.projectId).length > 0 ? raw.projectId : null,
    title: raw.title,
    description: raw.description || null,
    notes: raw.notes || null,
    priority: raw.priority || "medium",
    dueDate: raw.dueDate || null,
    category: raw.category || "Technical SEO",
    assignedTo: raw.assignedTo && String(raw.assignedTo).length > 0 ? raw.assignedTo : null,
    status: raw.status || "backlog",
    impactScore: raw.impactScore || 5,
    effortScore: raw.effortScore || 5
  });
  return {
    projectId: parsed.projectId ?? null,
    title: parsed.title,
    description: parsed.description ?? null,
    notes: parsed.notes ?? null,
    priority: parsed.priority,
    dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
    category: parsed.category,
    assignedTo: parsed.assignedTo ?? null,
    status: parsed.status,
    impactScore: parsed.impactScore,
    effortScore: parsed.effortScore
  };
}

export async function createTask(formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  const row = await prisma.task.create({ data: { ...data, agencyId } });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "task", entityId: row.id, action: "created",
    changes: { title: data.title, category: data.category, status: data.status, impact: data.impactScore, effort: data.effortScore }
  });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return row;
}

export async function updateTask(id: string, formData: FormData) {
  const { userId, agencyId } = await getIdentity();
  const data = parseForm(formData);
  await prisma.task.update({ where: { id }, data: { ...data, agencyId } });
  await logActivity({
    agencyId, projectId: data.projectId, userId,
    entityType: "task", entityId: id, action: "updated",
    changes: { title: data.title, status: data.status }
  });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function moveTask(id: string, status: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.task.update({ where: { id }, data: { status } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "task", entityId: id, action: "status_changed",
    changes: { to: status }
  });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

/** Quick "Mark complete" toggle from a card. */
export async function completeTask(id: string) {
  return moveTask(id, "completed");
}

export async function deleteTask(id: string) {
  const { userId, agencyId } = await getIdentity();
  const row = await prisma.task.delete({ where: { id } });
  await logActivity({
    agencyId, projectId: row.projectId, userId,
    entityType: "task", entityId: id, action: "deleted",
    changes: { title: row.title }
  });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

/** Bulk create — used by the automation panel. */
export async function bulkCreateTasks(
  projectId: string | null,
  tasks: Array<{
    title: string;
    description?: string | null;
    category: string;
    priority: string;
    impactScore?: number;
    effortScore?: number;
  }>
): Promise<number> {
  if (tasks.length === 0) return 0;
  const { userId, agencyId } = await getIdentity();
  await prisma.task.createMany({
    data: tasks.map((t) => ({
      agencyId,
      projectId: projectId,
      title: t.title,
      description: t.description ?? null,
      category: t.category as any,
      priority: t.priority as any,
      status: "backlog" as const,
      impactScore: t.impactScore ?? 7,
      effortScore: t.effortScore ?? 5
    }))
  });
  await logActivity({
    agencyId, projectId, userId,
    entityType: "task", action: "created",
    changes: { bulk: true, count: tasks.length }
  });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return tasks.length;
}
