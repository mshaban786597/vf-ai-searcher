import { KanbanSquare } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { getIdentity } from "@/lib/identity";
import { TaskBoard, type TaskRow } from "./task-board";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const [activeId, { agencyId }] = await Promise.all([getActiveProjectId(), getIdentity()]);

  const [tasks, projects, project] = await Promise.all([
    prisma.task.findMany({
      where: { agencyId },
      orderBy: [{ priority: "desc" }, { updatedAt: "desc" }]
    }),
    prisma.project.findMany({
      where: { agencyId },
      orderBy: { businessName: "asc" },
      select: { id: true, businessName: true, brandColor: true }
    }),
    activeId ? prisma.project.findUnique({ where: { id: activeId }, select: { id: true, businessName: true } }) : null
  ]);

  const rows: TaskRow[] = tasks.map((t) => ({
    id: t.id,
    projectId: t.projectId,
    projectName: projects.find((p) => p.id === t.projectId)?.businessName ?? null,
    projectColor: projects.find((p) => p.id === t.projectId)?.brandColor ?? null,
    title: t.title,
    description: t.description,
    notes: t.notes,
    priority: t.priority,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    category: t.category,
    assignedTo: t.assignedTo,
    status: t.status,
    impactScore: t.impactScore,
    effortScore: t.effortScore,
    updatedAt: t.updatedAt.toISOString()
  }));

  return (
    <>
      <PageHeader
        title="Task Board"
        description={project
          ? `Agency execution board · ${rows.length} tasks · scoped automation for ${project.businessName}.`
          : `Agency execution board · ${rows.length} tasks across all projects.`}
        icon={KanbanSquare}
      />
      <TaskBoard
        tasks={rows}
        projects={projects.map((p) => ({ id: p.id, name: p.businessName, color: p.brandColor }))}
        activeProjectId={activeId}
      />
    </>
  );
}
