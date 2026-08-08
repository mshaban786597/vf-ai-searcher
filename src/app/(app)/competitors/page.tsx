import Link from "next/link";
import { Swords } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { CompetitorsTabs, type CompetitorRowUI, type ComparisonProjectMetrics } from "./competitors-tabs";

export const dynamic = "force-dynamic";

export default async function CompetitorsPage() {
  const activeId = await getActiveProjectId();
  if (!activeId) {
    return (
      <>
        <PageHeader title="Competitor Intelligence" description="Track competitor authority, keyword/content/local/AI gaps, and turn signals into tasks." icon={Swords} />
        <EmptyState
          icon={Swords}
          title="Pick a project first"
          description="Competitors are scoped per project."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      </>
    );
  }

  // Pull project + every signal we need to compute our own comparison metrics
  const [project, competitors, contentItems, briefs, keywords, aiResults] = await Promise.all([
    prisma.project.findUnique({ where: { id: activeId } }),
    prisma.competitor.findMany({ where: { projectId: activeId }, orderBy: { estimatedAuthority: "desc" } }),
    prisma.contentItem.findMany({ where: { projectId: activeId }, select: { id: true, status: true, pageType: true } }),
    prisma.contentBrief.findMany({ where: { projectId: activeId }, select: { schemaType: true, targetWords: true } }),
    prisma.keyword.findMany({ where: { projectId: activeId }, select: { intent: true } }),
    prisma.aIVisibilityResult.findMany({ where: { projectId: activeId }, select: { brandMentioned: true } })
  ]);

  if (!project) return null;

  // Map competitors to a UI-safe shape (JSON columns coerced to typed arrays).
  const rows: CompetitorRowUI[] = competitors.map((c) => ({
    id: c.id,
    projectId: c.projectId,
    domain: c.domain,
    name: c.name,
    location: c.location,
    mainServices: (c.mainServices as string[]) ?? [],
    estimatedAuthority: c.estimatedAuthority,
    estimatedTraffic: c.estimatedTraffic,
    topPages: (c.topPages as string[]) ?? [],
    keywordGaps: (c.keywordGaps as string[]) ?? [],
    contentGaps: (c.contentGaps as string[]) ?? [],
    localGaps: (c.localGaps as string[]) ?? [],
    aiVisibilityGaps: (c.aiVisibilityGaps as string[]) ?? [],
    weaknesses: (c.weaknesses as string[]) ?? [],
    opportunities: (c.opportunities as string[]) ?? [],
    comparisonMetrics: (c.comparisonMetrics as Record<string, number>) ?? {},
    backlinkNotes: c.backlinkNotes,
    updatedAt: c.updatedAt.toISOString()
  }));

  // -----------------------------------------------------------------
  // Compute live metrics for the OWN project — used by the Comparison
  // table's "Our brand" row. Competitor metrics are user-entered.
  // -----------------------------------------------------------------
  const published    = contentItems.filter((c) => c.status === "published").length;
  const localPages   = contentItems.filter((c) => c.pageType === "city" || c.pageType === "county").length;
  const intents      = new Set(keywords.map((k) => k.intent));
  // Topical coverage = % of the 5 intent types we cover.
  const topicalCoverage = Math.round((intents.size / 5) * 100);
  const aiTotal      = aiResults.length;
  const aiHits       = aiResults.filter((r) => r.brandMentioned).length;
  const aiMentionRate = aiTotal ? Math.round((aiHits / aiTotal) * 100) : 0;
  const avgWords     = briefs.length ? Math.round(briefs.reduce((s, b) => s + b.targetWords, 0) / briefs.length) : 0;
  const contentDepthScore = Math.min(100, Math.round((avgWords / 2000) * 100));
  const briefsWithSchema = briefs.filter((b) => !!b.schemaType).length;
  const schemaQuality = briefs.length ? Math.round((briefsWithSchema / briefs.length) * 100) : 0;
  const gbpOptimizationScore = project.gbpUrl ? 80 : 30;

  const ownMetrics: ComparisonProjectMetrics = {
    label: project.businessName,
    domain: project.domain,
    brandColor: project.brandColor,
    indexedContentCount: published,
    localPagesCount: localPages,
    topicalCoverage,
    aiMentionRate,
    contentDepthScore,
    schemaQuality,
    gbpOptimizationScore,
    // Not auto-tracked — left null so the table shows a "—" + edit hint.
    domainAuthority: null,
    reviewsCount: null
  };

  return (
    <>
      <PageHeader
        title="Competitor Intelligence"
        description={`${rows.length} competitor${rows.length === 1 ? "" : "s"} tracked for ${project.businessName}. Compare metrics, surface gaps, generate tasks.`}
        icon={Swords}
      />
      <CompetitorsTabs
        projectId={activeId}
        ownMetrics={ownMetrics}
        competitors={rows}
      />
    </>
  );
}
