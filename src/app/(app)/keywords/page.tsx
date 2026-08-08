import Link from "next/link";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { getIdentity } from "@/lib/identity";
import { opportunityScore } from "@/lib/utils";
import { KeywordsClient, type KeywordRow, type ProjectOption } from "./keywords-client";

export const dynamic = "force-dynamic";

export default async function KeywordsPage() {
  const [{ agencyId }, activeId] = await Promise.all([getIdentity(), getActiveProjectId()]);

  // Load all of the agency's projects (for the project filter + Add form).
  const projects = await prisma.project.findMany({
    where: { agencyId },
    orderBy: { businessName: "asc" },
    select: { id: true, businessName: true, domain: true, brandColor: true }
  });

  if (projects.length === 0) {
    return (
      <>
        <PageHeader title="Keyword Research" description="Track keywords, intent, ranking, and opportunity." icon={Search} />
        <EmptyState
          icon={Search}
          title="Create a project first"
          description="Keywords are scoped to a project. Add a project to start tracking keywords."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      </>
    );
  }

  // Pull every keyword for every project the user can see. Filtering happens
  // client-side so the project filter is instant.
  const keywords = await prisma.keyword.findMany({
    where: { project: { agencyId } },
    orderBy: { updatedAt: "desc" }
  });

  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const rows: KeywordRow[] = keywords.map((k) => {
    const p = projectMap.get(k.projectId);
    return {
      id: k.id,
      projectId: k.projectId,
      projectName: p?.businessName ?? "—",
      projectColor: p?.brandColor ?? "#6366f1",
      keyword: k.keyword,
      intent: k.intent,
      location: k.location,
      searchVolume: k.searchVolume,
      difficulty: k.difficulty,
      cpc: Number(k.cpc),
      priority: k.priority,
      currentRank: k.currentRank,
      previousRank: k.previousRank,
      targetUrl: k.targetUrl,
      aiPotential: k.aiPotential,
      contentStatus: k.contentStatus,
      notes: k.notes,
      updatedAt: k.updatedAt.toISOString(),
      opportunity: opportunityScore({
        intent: k.intent,
        searchVolume: k.searchVolume,
        difficulty: k.difficulty,
        currentRank: k.currentRank,
        aiPotential: k.aiPotential,
        targetUrl: k.targetUrl,
        contentStatus: k.contentStatus
      })
    };
  });

  const projectOptions: ProjectOption[] = projects.map((p) => ({
    id: p.id, name: p.businessName, color: p.brandColor
  }));

  return (
    <>
      <PageHeader
        title="Keyword Research"
        description={`${rows.length} keywords across ${projects.length} project${projects.length > 1 ? "s" : ""}. Filter, score, prioritize, and act.`}
        icon={Search}
      />
      <Card>
        <CardContent className="p-0">
          <KeywordsClient
            keywords={rows}
            projects={projectOptions}
            defaultProjectId={activeId}
          />
        </CardContent>
      </Card>
    </>
  );
}
