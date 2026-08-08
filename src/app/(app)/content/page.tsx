import Link from "next/link";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { ContentBoard, type BoardItem } from "./content-board";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const activeId = await getActiveProjectId();
  if (!activeId) {
    return (
      <>
        <PageHeader title="Content Pipeline" description="Plan, brief, write, edit, publish, and refresh — for SEO, AEO, GEO, and Local SEO." icon={FileText} />
        <EmptyState
          icon={FileText}
          title="Pick a project first"
          description="Content is scoped to a project."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      </>
    );
  }

  const [project, items] = await Promise.all([
    prisma.project.findUnique({ where: { id: activeId } }),
    prisma.contentItem.findMany({
      where: { projectId: activeId },
      orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
      include: { briefs: { orderBy: { version: "desc" }, take: 1, select: { id: true, version: true, schemaType: true } } }
    })
  ]);

  const rows: BoardItem[] = items.map((c) => ({
    id: c.id,
    projectId: c.projectId,
    title: c.title,
    pageType: c.pageType,
    status: c.status,
    primaryKeyword: c.primaryKeyword,
    url: c.url,
    priority: c.priority,
    assignedTo: c.assignedTo,
    dueDate: c.dueDate ? c.dueDate.toISOString() : null,
    targetLocation: c.targetLocation,
    notes: c.notes,
    briefVersion: c.briefs[0]?.version ?? null,
    schemaType: c.briefs[0]?.schemaType ?? null
  }));

  return (
    <>
      <PageHeader
        title="Content Pipeline"
        description={`${rows.length} pages in pipeline for ${project?.businessName}. Drag across columns to move statuses. Click any card to open the brief.`}
        icon={FileText}
      />
      <ContentBoard projectId={activeId} items={rows} />
    </>
  );
}
