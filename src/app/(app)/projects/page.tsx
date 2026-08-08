import Link from "next/link";
import { FolderKanban, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { prisma } from "@/lib/prisma";
import { computeProjectScores } from "@/lib/scoring";
import { ProjectsList, type ProjectRow } from "./projects-list";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  // Pull everything needed to compute scores per project in one round-trip.
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      keywords: true,
      aiResults: true,
      contentItems: true,
      tasks: true,
      _count: {
        select: { keywords: true, aiResults: true, contentItems: true, tasks: true, competitorRows: true }
      }
    }
  });

  const rows: ProjectRow[] = projects.map((p) => {
    const scores = computeProjectScores({
      keywords: p.keywords,
      aiChecks: p.aiResults,
      content: p.contentItems,
      tasks: p.tasks,
      hasGbp: !!p.gbpUrl
    });
    return {
      id: p.id,
      businessName: p.businessName,
      domain: p.domain,
      country: p.country,
      state: p.state,
      city: p.city,
      industry: p.industry,
      status: p.status,
      brandColor: p.brandColor,
      updatedAt: p.updatedAt.toISOString(),
      counts: {
        keywords: p._count.keywords,
        aiResults: p._count.aiResults,
        content: p._count.contentItems,
        tasks: p._count.tasks,
        competitors: p._count.competitorRows
      },
      scores: {
        overall: scores.overall,
        organic: scores.organic,
        aeo: scores.aeo
      }
    };
  });

  return (
    <>
      <PageHeader
        title="Projects"
        description={`${rows.length} ${rows.length === 1 ? "project" : "projects"} in this agency. Search, filter, and dive in.`}
        icon={FolderKanban}
        actions={
          <Button asChild className="gap-2">
            <Link href="/projects/new"><Plus className="h-4 w-4" /> New project</Link>
          </Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Add a website to start tracking keywords, AI visibility, content, competitors, and tasks."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      ) : (
        <ProjectsList rows={rows} />
      )}
    </>
  );
}
