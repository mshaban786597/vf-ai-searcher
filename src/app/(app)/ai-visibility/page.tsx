import Link from "next/link";
import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { AIVisibilityClient, type TestRow, type ResultRow } from "./ai-visibility-client";

export const dynamic = "force-dynamic";

export default async function AIVisibilityPage() {
  const activeId = await getActiveProjectId();
  if (!activeId) {
    return (
      <>
        <PageHeader title="AI Visibility Tracker" description="Track brand mentions across ChatGPT, Perplexity, Gemini, Claude, and Google AI Overview." icon={Sparkles} />
        <EmptyState
          icon={Sparkles}
          title="Pick a project first"
          description="Each AI test belongs to a project."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      </>
    );
  }

  const [project, tests, results] = await Promise.all([
    prisma.project.findUnique({ where: { id: activeId } }),
    prisma.aIVisibilityTest.findMany({
      where: { projectId: activeId },
      orderBy: [{ priority: "desc" }, { updatedAt: "desc" }]
    }),
    prisma.aIVisibilityResult.findMany({
      where: { projectId: activeId },
      orderBy: { checkedAt: "desc" }
    })
  ]);

  const testRows: TestRow[] = tests.map((t) => ({
    id: t.id,
    projectId: t.projectId,
    prompt: t.prompt,
    platforms: (t.platforms as string[]) ?? [],
    cadence: t.cadence,
    enabled: t.enabled,
    tags: (t.tags as string[]) ?? [],
    targetLocation: t.targetLocation,
    intent: t.intent,
    priority: t.priority,
    notes: t.notes,
    lastRunAt: t.lastRunAt ? t.lastRunAt.toISOString() : null,
    resultCount: results.filter((r) => r.testId === t.id).length,
    brandHits: results.filter((r) => r.testId === t.id && r.brandMentioned).length
  }));

  const resultRows: ResultRow[] = results.map((r) => ({
    id: r.id,
    testId: r.testId,
    projectId: r.projectId,
    platform: r.platform,
    brandMentioned: r.brandMentioned,
    position: r.position,
    citedUrls: (r.citedUrls as string[]) ?? [],
    competitorsMentioned: (r.competitorsMentioned as string[]) ?? [],
    sentiment: r.sentiment,
    missingEntities: (r.missingEntities as string[]) ?? [],
    actions: (r.actions as string[]) ?? [],
    rawAnswer: r.rawAnswer,
    checkedAt: r.checkedAt.toISOString()
  }));

  return (
    <>
      <PageHeader
        title="AI Visibility Tracker"
        description={`${testRows.length} questions tracked across 5 AI surfaces for ${project?.businessName}. Capture answers, analyze them, watch your citation rate climb.`}
        icon={Sparkles}
      />
      <AIVisibilityClient
        projectId={activeId}
        projectName={project?.businessName ?? ""}
        projectDomain={project?.domain ?? ""}
        tests={testRows}
        results={resultRows}
      />
    </>
  );
}
