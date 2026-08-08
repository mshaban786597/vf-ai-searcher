import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, Search, ExternalLink, Sparkles, MessageSquare, CheckCircle2,
  XCircle, Building2, MapPin, Target, Lightbulb, BarChart3
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { cn, formatDate, formatNumber, scoreColor } from "@/lib/utils";
import { scoreKeywordOpportunity } from "@/lib/scoring";
import { ScoreBreakdown } from "@/components/score/score-breakdown";
import { SerpNotesEditor } from "./serp-notes-editor";
import { CompetitorRanks } from "./competitor-ranks";

export const dynamic = "force-dynamic";

const PLATFORM_LABELS: Record<string, string> = {
  chatgpt: "ChatGPT", perplexity: "Perplexity", gemini: "Gemini",
  claude: "Claude", ai_overview: "AI Overview"
};

export default async function KeywordDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const keyword = await prisma.keyword.findUnique({
    where: { id },
    include: { project: true }
  });
  if (!keyword) notFound();

  const project = keyword.project;
  const cpc = Number(keyword.cpc);

  // Sister keywords from the same project (for context links)
  const siblings = await prisma.keyword.findMany({
    where: { projectId: project.id, id: { not: keyword.id } },
    orderBy: { searchVolume: "desc" },
    take: 6,
    select: { id: true, keyword: true, currentRank: true, searchVolume: true }
  });

  // Related AI tests (prompt mentions any word from the keyword) — same project.
  const tokens = keyword.keyword.toLowerCase().split(/\s+/).filter((t) => t.length >= 4);
  const aiTests = await prisma.aIVisibilityTest.findMany({
    where: {
      projectId: project.id,
      OR: tokens.map((t) => ({ prompt: { contains: t, mode: "insensitive" as const } }))
    },
    include: { results: { orderBy: { checkedAt: "desc" } } },
    take: 10
  });

  // Project-level competitor rows (for the editable competitor-rank section)
  const projectCompetitors = await prisma.competitor.findMany({
    where: { projectId: project.id },
    select: { id: true, domain: true, name: true, estimatedAuthority: true }
  });

  const opportunityResult = scoreKeywordOpportunity({
    id: keyword.id, keyword: keyword.keyword,
    intent: keyword.intent,
    searchVolume: keyword.searchVolume,
    difficulty: keyword.difficulty,
    currentRank: keyword.currentRank,
    previousRank: keyword.previousRank,
    aiPotential: keyword.aiPotential,
    targetUrl: keyword.targetUrl,
    contentStatus: keyword.contentStatus
  });

  const competitorRanks = (keyword.competitorRanks as Record<string, number>) ?? {};

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 gap-1 text-muted-foreground">
        <Link href="/keywords"><ArrowLeft className="h-4 w-4" /> All keywords</Link>
      </Button>

      <PageHeader
        title={keyword.keyword}
        description={keyword.notes ?? `Keyword in ${project.businessName}`}
        icon={Search}
        actions={
          <>
            <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-2.5 py-1 text-xs hover:bg-secondary">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: project.brandColor }} />
              {project.businessName}
            </Link>
            <Badge variant="muted" className="capitalize">{keyword.intent}</Badge>
            <Badge
              variant={keyword.priority === "critical" ? "destructive" : keyword.priority === "high" ? "warning" : keyword.priority === "medium" ? "info" : "muted"}
              className="capitalize"
            >{keyword.priority} priority</Badge>
            {keyword.location && <Badge variant="outline"><MapPin className="mr-1 h-3 w-3" /> {keyword.location}</Badge>}
          </>
        }
      />

      {/* TOP ROW: overview metrics + opportunity score */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 mb-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><BarChart3 className="h-4 w-4 text-brand-300" /> Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MetricBlock label="Volume"          value={formatNumber(keyword.searchVolume)} hint="searches / mo" />
              <MetricBlock label="Difficulty"      value={keyword.difficulty.toString()}      hint="0-100" tone={keyword.difficulty <= 30 ? "good" : keyword.difficulty <= 60 ? "warn" : "bad"} />
              <MetricBlock label="CPC"             value={`$${cpc.toFixed(2)}`}               hint="paid cost" />
              <MetricBlock
                label="Current rank"
                value={keyword.currentRank == null ? "—" : `#${keyword.currentRank}`}
                hint={keyword.previousRank != null && keyword.currentRank != null
                  ? `was #${keyword.previousRank}`
                  : keyword.currentRank == null ? "not ranking" : "tracked"}
                tone={
                  keyword.currentRank == null ? undefined :
                  keyword.currentRank <= 3   ? "good" :
                  keyword.currentRank <= 20  ? "warn" : "bad"
                }
              />
              <MetricBlock label="AI potential"   value={`${keyword.aiPotential}/100`}        hint="answer-engine fit" />
              <MetricBlock label="Content status" value={keyword.contentStatus}              hint="page state" />
              <MetricBlock label="Target URL"     value={keyword.targetUrl ? "exists" : "—"} hint={keyword.targetUrl ?? "not assigned"} tone={keyword.targetUrl ? "good" : "warn"} />
              <MetricBlock label="Updated"        value={formatDate(keyword.updatedAt)}      hint="last edit" />
            </div>
            {keyword.targetUrl && (
              <div className="mt-3 flex items-center gap-2 rounded-md border border-border/60 bg-secondary/30 p-2.5 text-xs">
                <Target className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                <span className="text-muted-foreground">Target page:</span>
                <a href={keyword.targetUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-300 hover:underline truncate">
                  {keyword.targetUrl} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Opportunity score panel */}
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/20 blur-2xl" />
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-amber-300" /> Opportunity score</span>
              <ScoreBreakdown result={opportunityResult} />
            </CardTitle>
            <CardDescription className="text-xs">Intent · Difficulty · Volume · Striking-distance rank · AI potential · Page readiness. Click the info icon for the full weighted breakdown.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className={cn("text-5xl font-semibold tabular-nums leading-none", scoreColor(opportunityResult.score))}>{opportunityResult.score}<span className="text-base text-muted-foreground">/100</span></p>
            <Progress value={opportunityResult.score} className="mt-3 h-2" />
            <RecommendedAction k={keyword} />
          </CardContent>
        </Card>
      </div>

      {/* MIDDLE ROW: SERP notes + AI visibility questions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 mb-6">
        {/* SERP notes (inline editor) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">SERP notes</CardTitle>
            <CardDescription className="text-xs">What the top results look like, what intent Google rewards, what you'll need to beat.</CardDescription>
          </CardHeader>
          <CardContent>
            <SerpNotesEditor id={keyword.id} initial={keyword.serpNotes ?? ""} />
          </CardContent>
        </Card>

        {/* AI visibility questions */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm">AI visibility questions</CardTitle>
                <CardDescription className="text-xs">AI tests in this project whose prompt mentions this keyword.</CardDescription>
              </div>
              <Button asChild size="sm" variant="outline"><Link href="/ai-visibility">New AI test</Link></Button>
            </div>
          </CardHeader>
          <CardContent>
            {aiTests.length === 0 ? (
              <p className="rounded-md border border-dashed border-border/60 px-3 py-6 text-center text-xs text-muted-foreground">
                No AI tests reference this keyword yet. Create a prompt test to track answer-engine visibility.
              </p>
            ) : (
              <div className="space-y-2.5">
                {aiTests.map((t) => {
                  const hits = t.results.filter((r) => r.brandMentioned).length;
                  const platforms = (t.platforms as string[]) ?? [];
                  return (
                    <div key={t.id} className="rounded-lg border border-border/40 bg-secondary/20 p-3">
                      <p className="flex items-start gap-1.5 text-xs font-medium leading-snug">
                        <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-brand-300" />
                        {t.prompt}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <Badge variant="muted" className="text-[10px]">{hits}/{t.results.length} brand hits</Badge>
                        {platforms.map((p) => {
                          const last = t.results.find((r) => r.platform === p);
                          return (
                            <span key={p} className={cn(
                              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5",
                              last
                                ? last.brandMentioned
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                                : "border-border bg-secondary/40"
                            )}>
                              {last
                                ? (last.brandMentioned ? <CheckCircle2 className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />)
                                : null}
                              {PLATFORM_LABELS[p] ?? p}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* BOTTOM ROW: Competitors ranking + sibling keywords */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 mb-6">
        {/* Competitors ranking — editable */}
        <div className="lg:col-span-2">
          <CompetitorRanks
            id={keyword.id}
            initial={competitorRanks}
            knownCompetitors={projectCompetitors.map((c) => ({
              domain: c.domain, name: c.name, authority: c.estimatedAuthority
            }))}
          />
        </div>

        {/* Sibling keywords */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><Building2 className="h-4 w-4 text-cyan-300" /> Other keywords in {project.businessName}</CardTitle>
            <CardDescription className="text-xs">Quick context — sorted by volume.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {siblings.length === 0 ? (
              <p className="text-xs text-muted-foreground">No other keywords yet.</p>
            ) : (
              siblings.map((s) => (
                <Link
                  key={s.id}
                  href={`/keywords/${s.id}`}
                  className="flex items-center gap-2 rounded-md border border-border/40 bg-secondary/20 px-2.5 py-2 text-xs transition-colors hover:bg-secondary/40"
                >
                  <span className="flex-1 truncate">{s.keyword}</span>
                  <span className="text-muted-foreground tabular-nums">{formatNumber(s.searchVolume)}</span>
                  {s.currentRank != null && (
                    <Badge variant={s.currentRank <= 10 ? "success" : "muted"} className="text-[10px] tabular-nums">#{s.currentRank}</Badge>
                  )}
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------

function MetricBlock({
  label, value, hint, tone
}: {
  label: string; value: string; hint?: string; tone?: "good" | "warn" | "bad";
}) {
  const toneCls = tone === "good" ? "text-emerald-300" : tone === "warn" ? "text-amber-300" : tone === "bad" ? "text-rose-300" : "";
  return (
    <div className="rounded-lg border border-border/40 bg-secondary/30 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-lg font-semibold tabular-nums leading-none", toneCls)}>{value}</p>
      {hint && <p className="mt-1 truncate text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function RecommendedAction({ k }: {
  k: {
    currentRank: number | null;
    contentStatus: string;
    targetUrl: string | null;
    aiPotential: number;
    difficulty: number;
    searchVolume: number;
  };
}) {
  const action = computeAction(k);
  return (
    <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
      <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
        <Lightbulb className="h-3 w-3" /> Recommended action
      </p>
      <p className="text-sm font-medium leading-snug text-amber-100">{action.headline}</p>
      <p className="mt-1 text-xs text-amber-100/80">{action.detail}</p>
    </div>
  );
}

function computeAction(k: {
  currentRank: number | null;
  contentStatus: string;
  targetUrl: string | null;
  aiPotential: number;
  difficulty: number;
  searchVolume: number;
}): { headline: string; detail: string } {
  const r = k.currentRank;
  const hasPage = !!k.targetUrl || k.contentStatus === "published" || k.contentStatus === "draft";

  if (r != null && r <= 3) {
    return {
      headline: "Maintain — schedule a quarterly refresh.",
      detail: "Already winning. Add a freshness signal every 90 days, monitor cannibalization, and watch for AI Overview displacement."
    };
  }
  if (r != null && r <= 10) {
    return {
      headline: "Push from page 1 into the top 3.",
      detail: "Refresh the target page with a sharp passage answer above the fold, add 4-6 entity-rich subsections, FAQ schema, and 3 internal links from your highest-authority pages."
    };
  }
  if (r != null && r <= 20) {
    return {
      headline: "Striking distance — major refresh.",
      detail: "Rebuild the outline against the current top-5 SERPs, add new entities and statistics, expand to ~1,800 words, internal-link from 5 newer pages, and resubmit to Search Console."
    };
  }
  if (r != null && r <= 50) {
    return {
      headline: "Diagnose intent mismatch, then rebuild.",
      detail: "Check whether the page matches what currently ranks. If intent shifted, rewrite the page; if not, ship a new asset (guide / comparison / landing) better suited to the SERP."
    };
  }
  // Rank >50 or null
  if (!hasPage) {
    return {
      headline: "Create a new page — no asset exists.",
      detail: `Brief a new page from the top-5 SERPs. Target ~${k.searchVolume > 2000 ? 2000 : 1500} words, ${k.aiPotential >= 70 ? "lead with a one-paragraph answer and add FAQPage schema for AI citation, " : ""}cover the People-Also-Ask, internal-link from 3 hub pages.`
    };
  }
  return {
    headline: "Audit — page exists but isn't ranking.",
    detail: "Likely indexing, intent, or authority issue. Run a Search Console URL inspection, audit duplicate-content risk, check internal link equity, then plan a rewrite if needed."
  };
}
