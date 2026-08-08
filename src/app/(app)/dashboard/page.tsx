import Link from "next/link";
import {
  LayoutDashboard, Sparkles, Search, MapPin, Wrench, FileText, Bot, Plus,
  ArrowUpRight, Target, Globe, AlertTriangle, ListChecks, ChevronRight,
  Layers, BookOpen, CheckCircle2, XCircle, MinusCircle, Quote, Clock, Activity, Lightbulb
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScoreCard } from "@/components/score/score-card";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import {
  computeProjectScores,
  scoreSEOHealth, scoreAIVisibility, scoreLocalSEO, scoreAEOReadiness,
  scoreGEOAuthority, scoreContentCoverage
} from "@/lib/scoring";
import { buildOpportunities, type Opportunity } from "@/lib/opportunities";
import { cn, formatDate, formatNumber } from "@/lib/utils";
// IMPORTANT: data + helpers come from the plain config module (not the
// "use client" component file). When a Server Component imports values
// from a "use client" module the bundler replaces them with client-ref
// proxies, and `.find()` / `.map()` throw at runtime.
import { DateRangeSelector } from "./date-range";
import { findRange, rangeStart, type RangeId } from "./date-range-config";
import { OnboardingBanner } from "@/components/shell/onboarding-banner";

export const dynamic = "force-dynamic";

const PLATFORMS = [
  { id: "chatgpt",     label: "ChatGPT",     color: "#10a37f" },
  { id: "perplexity",  label: "Perplexity",  color: "#20808d" },
  { id: "gemini",      label: "Gemini",      color: "#4285f4" },
  { id: "claude",      label: "Claude",      color: "#cc785c" },
  { id: "ai_overview", label: "AI Overview", color: "#a855f7" }
];

export default async function DashboardPage({
  searchParams
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const sp = await searchParams;
  // findRange() is bullet-proof against bundler swaps: it always
  // operates on an array (or empty array) and defaults to "30d".
  const rangeId = findRange(sp.range).id as RangeId;
  const since = rangeStart(rangeId);

  const activeId = await getActiveProjectId();

  if (!activeId) {
    return (
      <>
        <PageHeader title="Command Center" description="Your AI search visibility at a glance." icon={LayoutDashboard} />
        <EmptyState
          icon={Globe}
          title="Create your first project"
          description="Add a website to unlock scores, keyword tracking, AI visibility, content pipeline, and tasks."
          action={<Button asChild className="mt-2"><Link href="/projects/new"><Plus className="h-4 w-4" /> New project</Link></Button>}
        />
      </>
    );
  }

  const project = await prisma.project.findUnique({ where: { id: activeId } });
  if (!project) return null;

  const sinceFilter = since ? { gte: since } : undefined;

  const [keywords, aiTests, aiResults, content, tasks, competitors] = await Promise.all([
    prisma.keyword.findMany({ where: { projectId: activeId } }),
    prisma.aIVisibilityTest.findMany({ where: { projectId: activeId } }),
    prisma.aIVisibilityResult.findMany({
      where: { projectId: activeId, ...(sinceFilter && { checkedAt: sinceFilter }) },
      orderBy: { checkedAt: "desc" }
    }),
    prisma.contentItem.findMany({ where: { projectId: activeId } }),
    prisma.task.findMany({ where: { projectId: activeId } }),
    prisma.competitor.findMany({ where: { projectId: activeId } })
  ]);

  // -----------------------------------------------------------------
  // SCORES (legacy 6-number shape + new rich breakdowns)
  // -----------------------------------------------------------------
  const [briefs, aiTestsAll] = await Promise.all([
    prisma.contentBrief.findMany({ where: { projectId: activeId } }),
    prisma.aIVisibilityTest.findMany({ where: { projectId: activeId } })
  ]);

  // computeProjectScores kept here so anything later that wants the legacy
  // shape (e.g. report regeneration) can still call it cheaply.
  void computeProjectScores({
    keywords, aiChecks: aiResults, content, tasks, hasGbp: !!project.gbpUrl
  });

  // Reshape rows into the typed inputs the new scorers expect.
  const richKeywords = keywords.map((k) => ({
    id: k.id, keyword: k.keyword, intent: k.intent, searchVolume: k.searchVolume,
    difficulty: k.difficulty, currentRank: k.currentRank, previousRank: k.previousRank,
    priority: k.priority, aiPotential: k.aiPotential, targetUrl: k.targetUrl,
    contentStatus: k.contentStatus
  }));
  const richContent = content.map((c) => ({
    id: c.id, title: c.title, pageType: c.pageType, status: c.status, primaryKeyword: c.primaryKeyword
  }));
  const richTasks = tasks.map((t) => ({
    id: t.id, category: t.category, status: t.status, priority: t.priority,
    dueDate: t.dueDate, impactScore: t.impactScore, effortScore: t.effortScore, updatedAt: t.updatedAt
  }));
  const richBriefs = briefs.map((b) => ({
    contentItemId: b.contentItemId, schemaType: b.schemaType,
    targetWords: b.targetWords, aiAngle: b.aiAngle, eeatNotes: b.eeatNotes
  }));
  const richAIResults = aiResults.map((r) => ({
    id: r.id, testId: r.testId, platform: r.platform, brandMentioned: r.brandMentioned,
    citedUrls: (r.citedUrls as string[]) ?? [],
    competitorsMentioned: (r.competitorsMentioned as string[]) ?? [],
    missingEntities: (r.missingEntities as string[]) ?? [],
    checkedAt: r.checkedAt
  }));
  const richAITests = aiTestsAll.map((t) => ({
    id: t.id, platforms: (t.platforms as string[]) ?? [], enabled: t.enabled
  }));

  const seoHealthBd       = scoreSEOHealth({ keywords: richKeywords, content: richContent, tasks: richTasks });
  const aiVisibilityBd    = scoreAIVisibility({ project: { domain: project.domain }, aiResults: richAIResults });
  const localSEOBd        = scoreLocalSEO({ project, keywords: richKeywords, content: richContent, tasks: richTasks });
  const aeoReadinessBd    = scoreAEOReadiness({ content: richContent, briefs: richBriefs, aiTests: richAITests, aiResults: richAIResults });
  const geoAuthorityBd    = scoreGEOAuthority({ project: { domain: project.domain }, aiResults: richAIResults, tasks: richTasks });
  const contentCoverageBd = scoreContentCoverage({ content: richContent, briefs: richBriefs, keywords: richKeywords });

  // -----------------------------------------------------------------
  // OPPORTUNITIES
  // -----------------------------------------------------------------
  const opportunities = buildOpportunities({
    domain: project.domain,
    keywords: keywords.map((k) => ({
      id: k.id, keyword: k.keyword, intent: k.intent, searchVolume: k.searchVolume,
      difficulty: k.difficulty, currentRank: k.currentRank, priority: k.priority,
      contentStatus: k.contentStatus, aiPotential: k.aiPotential
    })),
    aiTests: aiTests.map((t) => ({ id: t.id, prompt: t.prompt, platforms: (t.platforms as string[]) ?? [] })),
    aiResults: aiResults.map((r) => ({
      id: r.id,
      // surface testId so the engine can correlate runs to tests
      ...({ testId: r.testId } as any),
      platform: r.platform, brandMentioned: r.brandMentioned,
      competitorsMentioned: (r.competitorsMentioned as string[]) ?? [],
      citedUrls: (r.citedUrls as string[]) ?? [],
      missingEntities: (r.missingEntities as string[]) ?? []
    })),
    content: content.map((c) => ({
      id: c.id, title: c.title, pageType: c.pageType, status: c.status,
      primaryKeyword: c.primaryKeyword
    })),
    competitors: competitors.map((c) => ({
      id: c.id, domain: c.domain, estimatedAuthority: c.estimatedAuthority,
      aiVisibilityGaps: (c.aiVisibilityGaps as string[]) ?? []
    })),
    hasGbp: !!project.gbpUrl
  });

  // -----------------------------------------------------------------
  // AI PLATFORM VISIBILITY
  // -----------------------------------------------------------------
  const cleanDomain = project.domain.replace(/^https?:\/\//, "").replace(/\/$/, "").replace(/^www\./, "");
  const aiCards = PLATFORMS.map((p) => {
    const runs = aiResults.filter((r) => r.platform === p.id);
    const hits = runs.filter((r) => r.brandMentioned).length;
    const pct = runs.length ? Math.round((hits / runs.length) * 100) : 0;
    const competitorMentions = runs.flatMap((r) => (r.competitorsMentioned as string[]) ?? []);
    const competitorCount = competitorMentions.length;
    const uniqueCompetitors = new Set(competitorMentions).size;
    const sourcePresent = runs.some((r) =>
      ((r.citedUrls as string[]) ?? []).some((u) => {
        const host = u.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
        return host === cleanDomain || host.endsWith("." + cleanDomain);
      })
    );
    const gapsCount = runs.reduce(
      (s, r) => s + ((r.missingEntities as string[])?.length ?? 0) + ((r.actions as string[])?.length ?? 0),
      0
    );
    const status: "strong" | "mixed" | "weak" | "untested" =
      runs.length === 0 ? "untested" : pct >= 60 ? "strong" : pct >= 25 ? "mixed" : "weak";

    return {
      ...p, runs: runs.length, hits, pct, competitorCount, uniqueCompetitors,
      sourcePresent, gapsCount, status
    };
  });

  // -----------------------------------------------------------------
  // KEYWORD MOVEMENT
  // -----------------------------------------------------------------
  const totalKw = keywords.length || 1;
  const top3      = keywords.filter((k) => k.currentRank != null && k.currentRank <= 3).length;
  const top10     = keywords.filter((k) => k.currentRank != null && k.currentRank > 3  && k.currentRank <= 10).length;
  const top20     = keywords.filter((k) => k.currentRank != null && k.currentRank > 10 && k.currentRank <= 20).length;
  const beyond20  = keywords.filter((k) => k.currentRank != null && k.currentRank > 20).length;
  const unranked  = keywords.filter((k) => k.currentRank == null).length;

  const movement = keywords
    .map((k) => ({
      keyword: k.keyword,
      rank: k.currentRank,
      change: k.previousRank != null && k.currentRank != null ? k.previousRank - k.currentRank : null,
      volume: k.searchVolume,
      intent: k.intent,
      priority: k.priority
    }))
    .sort((a, b) => {
      // up movers first, then biggest volumes
      const ca = a.change ?? 0;
      const cb = b.change ?? 0;
      if (cb !== ca) return cb - ca;
      return b.volume - a.volume;
    })
    .slice(0, 8);

  // -----------------------------------------------------------------
  // TASK SNAPSHOT
  // -----------------------------------------------------------------
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const priorityTasks = tasks.filter((t) => (t.priority === "high" || t.priority === "critical") && t.status !== "completed").slice(0, 5);
  const overdueTasks = tasks.filter((t) => t.dueDate != null && t.dueDate < now && t.status !== "completed");
  const completedThisMonth = tasks.filter((t) => t.status === "completed" && t.updatedAt >= monthStart);

  // -----------------------------------------------------------------
  // CONTENT PIPELINE SNAPSHOT
  // -----------------------------------------------------------------
  const inWriting = content.filter((c) => c.status === "writing" || c.status === "editing").length;
  const published = content.filter((c) => c.status === "published").length;
  const needsRefresh = content.filter((c) => c.status === "refresh").length;

  // "Missing topical clusters" — keywords grouped by primary intent that lack any matching content item
  const contentKeywords = new Set(
    content.map((c) => (c.primaryKeyword ?? "").toLowerCase()).filter(Boolean)
  );
  const missingClusters = groupMissing(
    keywords
      .filter((k) => !contentKeywords.has(k.keyword.toLowerCase()))
      .filter((k) => k.searchVolume >= 200)
  );

  return (
    <div className="space-y-6">
      {/* ============ 1. TOP HEADER ============ */}
      <PageHeader
        title="Command Center"
        description={`AI search visibility, opportunity, and execution for ${project.businessName}.`}
        icon={LayoutDashboard}
        actions={
          <>
            <DateRangeSelector value={rangeId} />
            <Button asChild variant="outline" size="sm"><Link href={`/projects/${project.id}`}>Project hub</Link></Button>
            <Button asChild size="sm" className="gap-2"><Link href="/projects/new"><Plus className="h-4 w-4" /> New project</Link></Button>
          </>
        }
      />

      {/* ============ ONBOARDING (auto-hides once every step is done) ============ */}
      <OnboardingBanner
        hasProject={true}
        hasKeyword={keywords.length > 0}
        hasAITest={aiTests.length > 0}
        hasContent={content.length > 0}
        hasTask={tasks.length > 0}
      />

      {/* ============ 2. SCORE CARDS ============ */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <ScoreCard label="AI Visibility"    value={aiVisibilityBd.score}    icon={Sparkles} accent="brand"   hint="composite"      breakdown={aiVisibilityBd} />
        <ScoreCard label="SEO Health"       value={seoHealthBd.score}       icon={Search}   accent="cyan"    hint="organic"        breakdown={seoHealthBd} />
        <ScoreCard label="Local SEO"        value={localSEOBd.score}        icon={MapPin}   accent="emerald" hint="map pack"       breakdown={localSEOBd} />
        <ScoreCard label="AEO Readiness"    value={aeoReadinessBd.score}    icon={Bot}      accent="violet"  hint="answer engines" breakdown={aeoReadinessBd} />
        <ScoreCard label="GEO Authority"    value={geoAuthorityBd.score}    icon={Wrench}   accent="amber"   hint="generative"     breakdown={geoAuthorityBd} />
        <ScoreCard label="Content Coverage" value={contentCoverageBd.score} icon={FileText} accent="rose"    hint="topical"        breakdown={contentCoverageBd} />
      </div>

      {/* ============ 3. MAIN INSIGHT PANEL ============ */}
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl" />
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-300" /> What needs attention now
              </CardTitle>
              <CardDescription>The 5 highest-impact moves across keywords, AI surfaces, content, local, and competitor gaps.</CardDescription>
            </div>
            <Badge variant="warning" className="gap-1"><Target className="h-3 w-3" /> Top 5 prioritized</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {opportunities.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No opportunities yet — add keywords or AI tests to populate.</p>
          ) : (
            <div className="space-y-3">
              {opportunities.map((o, i) => <OpportunityRow key={o.id} index={i + 1} op={o} />)}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ============ 4. AI PLATFORM VISIBILITY ============ */}
      <section>
        <SectionHeading
          icon={Sparkles}
          title="AI Platform Visibility"
          description="Brand citations across the five AI surfaces your customers actually use."
          rightSlot={<Button asChild size="sm" variant="outline"><Link href="/ai-visibility">Open tracker</Link></Button>}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {aiCards.map((c) => <AIPlatformCard key={c.id} card={c} />)}
        </div>
      </section>

      {/* ============ 5. KEYWORD MOVEMENT ============ */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* distribution */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Search className="h-4 w-4 text-brand-300" /> Ranking Distribution</CardTitle>
            <CardDescription>{keywords.length} tracked · {((1 - unranked / totalKw) * 100).toFixed(0)}% ranking somewhere</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <DistributionBar label="Top 3"      count={top3}     total={totalKw} colorFrom="from-emerald-500" colorTo="to-emerald-400" />
            <DistributionBar label="Top 10"     count={top10}    total={totalKw} colorFrom="from-cyan-500"    colorTo="to-cyan-400" />
            <DistributionBar label="Top 20"     count={top20}    total={totalKw} colorFrom="from-amber-500"   colorTo="to-amber-400" />
            <DistributionBar label="Beyond 20"  count={beyond20} total={totalKw} colorFrom="from-orange-500"  colorTo="to-orange-400" />
            <DistributionBar label="Not ranking" count={unranked} total={totalKw} colorFrom="from-rose-500"    colorTo="to-rose-400" />
          </CardContent>
        </Card>

        {/* movement table */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4 text-cyan-300" /> Keyword Movement</CardTitle>
                <CardDescription>Top movers and largest opportunities.</CardDescription>
              </div>
              <Button asChild size="sm" variant="outline"><Link href="/keywords">All keywords</Link></Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Keyword</th>
                    <th className="px-4 py-2.5 text-left font-medium">Intent</th>
                    <th className="px-4 py-2.5 text-right font-medium">Volume</th>
                    <th className="px-4 py-2.5 text-center font-medium">Rank</th>
                    <th className="px-4 py-2.5 text-center font-medium">Δ</th>
                  </tr>
                </thead>
                <tbody>
                  {movement.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">No keywords tracked yet.</td></tr>
                  )}
                  {movement.map((m, i) => (
                    <tr key={i} className="border-b border-border/40 transition-colors hover:bg-secondary/30">
                      <td className="px-4 py-2.5 font-medium">{m.keyword}</td>
                      <td className="px-4 py-2.5"><Badge variant="muted" className="capitalize text-[10px]">{m.intent}</Badge></td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(m.volume)}</td>
                      <td className="px-4 py-2.5 text-center">
                        {m.rank == null ? (
                          <Badge variant="muted" className="text-[10px]">—</Badge>
                        ) : (
                          <Badge
                            variant={m.rank <= 3 ? "success" : m.rank <= 10 ? "info" : m.rank <= 20 ? "warning" : "destructive"}
                            className="text-[10px] tabular-nums"
                          >#{m.rank}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {m.change == null ? (
                          <span className="text-[10px] text-muted-foreground">new</span>
                        ) : m.change > 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">▲ {m.change}</span>
                        ) : m.change < 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-300">▼ {Math.abs(m.change)}</span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* ============ 6 + 7. TASK SNAPSHOT + CONTENT PIPELINE ============ */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Task snapshot */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-emerald-300" /> Task Snapshot</CardTitle>
                <CardDescription>Priority queue, overdue, completed this month.</CardDescription>
              </div>
              <Button asChild size="sm" variant="outline"><Link href="/tasks">Open board</Link></Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <StatPill label="Priority" value={priorityTasks.length} tone="info" />
              <StatPill label="Overdue"  value={overdueTasks.length}  tone={overdueTasks.length > 0 ? "danger" : "muted"} />
              <StatPill label="Done this month" value={completedThisMonth.length} tone="success" />
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Priority queue</p>
              {priorityTasks.length === 0 ? (
                <p className="rounded-md border border-dashed border-border/60 px-3 py-4 text-center text-xs text-muted-foreground">No high-priority tasks open. Excellent.</p>
              ) : (
                priorityTasks.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 rounded-md border border-border/40 bg-secondary/20 p-2.5">
                    <span className={cn("h-2 w-2 rounded-full", t.priority === "critical" ? "bg-rose-400" : "bg-amber-400")} />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-medium">{t.title}</p>
                      <p className="text-[10px] text-muted-foreground">{t.category} · {t.status.replace("_", " ")}</p>
                    </div>
                    {t.dueDate && <span className="text-[10px] text-muted-foreground">{formatDate(t.dueDate)}</span>}
                  </div>
                ))
              )}
            </div>
            {overdueTasks.length > 0 && (
              <div className="rounded-md border border-rose-500/30 bg-rose-500/5 p-3">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                  <AlertTriangle className="h-3.5 w-3.5" /> {overdueTasks.length} overdue
                </p>
                <ul className="space-y-1 text-xs text-rose-200/80">
                  {overdueTasks.slice(0, 3).map((t) => (
                    <li key={t.id} className="flex items-center justify-between">
                      <span className="truncate">{t.title}</span>
                      {t.dueDate && <span className="ml-2 shrink-0 text-[10px] opacity-80">{formatDate(t.dueDate)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Content pipeline */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-rose-300" /> Content Pipeline Snapshot</CardTitle>
                <CardDescription>Writing / published / refresh + topical-cluster gaps.</CardDescription>
              </div>
              <Button asChild size="sm" variant="outline"><Link href="/content">Open pipeline</Link></Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <StatPill label="In writing"    value={inWriting}    tone="info" />
              <StatPill label="Published"     value={published}     tone="success" />
              <StatPill label="Needs refresh" value={needsRefresh}  tone={needsRefresh > 0 ? "warning" : "muted"} />
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Missing topical clusters</p>
              {missingClusters.length === 0 ? (
                <p className="rounded-md border border-dashed border-border/60 px-3 py-4 text-center text-xs text-muted-foreground">Every tracked keyword has a matching page. Beautiful coverage.</p>
              ) : (
                <ul className="space-y-1.5">
                  {missingClusters.map((g, i) => (
                    <li key={i} className="flex items-center justify-between rounded-md border border-border/40 bg-secondary/20 px-3 py-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-xs font-medium">
                          <Layers className="h-3 w-3 text-rose-300" />
                          <span className="capitalize">{g.intent}</span>
                          <span className="text-muted-foreground">cluster</span>
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                          {g.examples.slice(0, 3).join(" · ")}
                          {g.count > 3 && <span> · +{g.count - 3} more</span>}
                        </p>
                      </div>
                      <Badge variant="warning" className="ml-2 shrink-0 text-[10px]">{formatNumber(g.totalVolume)}/mo</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <p className="text-center text-[10px] text-muted-foreground">
        Range: {findRange(rangeId).label} ·{" "}
        {formatNumber(keywords.length)} keywords · {formatNumber(aiResults.length)} AI runs ·{" "}
        {formatNumber(content.length)} content items · {formatNumber(tasks.length)} tasks
      </p>
    </div>
  );
}

// =====================================================================
// Inline section helpers
// =====================================================================

function SectionHeading({
  icon: Icon, title, description, rightSlot
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          <Icon className="h-3.5 w-3.5" /> {title}
        </h2>
        {description && <p className="mt-1 text-xs text-muted-foreground/80">{description}</p>}
      </div>
      {rightSlot}
    </div>
  );
}

function OpportunityRow({ index, op }: { index: number; op: Opportunity }) {
  const priorityStyle: Record<string, string> = {
    critical: "border-rose-500/40 bg-rose-500/10 text-rose-200",
    high:     "border-amber-500/40 bg-amber-500/10 text-amber-200",
    medium:   "border-cyan-500/40 bg-cyan-500/10 text-cyan-200",
    low:      "border-border bg-secondary text-muted-foreground"
  };
  const impactStyle: Record<string, string> = {
    severe: "text-rose-300",
    high:   "text-amber-300",
    medium: "text-cyan-300",
    low:    "text-muted-foreground"
  };
  const typeIcon: Record<string, React.ComponentType<{ className?: string }>> = {
    "Quick Win":     Target,
    "AI Visibility": Sparkles,
    "Content":       FileText,
    "Local":         MapPin,
    "Technical":     Wrench,
    "Refresh":       Activity
  };
  const Icon = typeIcon[op.type] ?? Target;

  return (
    <div className="group grid gap-3 rounded-xl border border-border/60 bg-gradient-to-br from-secondary/30 to-transparent p-4 transition-all hover:border-brand-500/40 hover:from-secondary/50 sm:grid-cols-[auto_1fr_auto]">
      <div className="flex items-start gap-3 sm:contents">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500/20 to-accent/20 text-sm font-semibold text-brand-200 ring-1 ring-brand-500/20">
          {index}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1 text-[10px]">
              <Icon className="h-3 w-3" /> {op.type}
            </Badge>
            <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize", priorityStyle[op.priority])}>
              {op.priority} priority
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium capitalize", impactStyle[op.impact])}>
              {op.impact} impact
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold leading-snug">{op.title}</p>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
            <Quote className="mt-0.5 h-3 w-3 shrink-0 opacity-50" />
            <span><span className="font-medium text-foreground/80">Why:</span> {op.reason}</span>
          </p>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs">
            <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-brand-300" />
            <span><span className="font-medium text-foreground/90">Do this:</span> {op.action}</span>
          </p>
        </div>
        <div className="sm:flex sm:items-start">
          <Button size="icon" variant="ghost" className="opacity-0 transition-opacity group-hover:opacity-100" aria-label="Expand">
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

type AICard = {
  id: string; label: string; color: string;
  runs: number; hits: number; pct: number;
  competitorCount: number; uniqueCompetitors: number;
  sourcePresent: boolean; gapsCount: number;
  status: "strong" | "mixed" | "weak" | "untested";
};

function AIPlatformCard({ card }: { card: AICard }) {
  const statusMeta: Record<AICard["status"], { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }> = {
    strong:   { label: "Strong",     cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200", icon: CheckCircle2 },
    mixed:    { label: "Mixed",      cls: "border-amber-500/30 bg-amber-500/10 text-amber-200",      icon: Activity },
    weak:     { label: "Weak",       cls: "border-rose-500/30 bg-rose-500/10 text-rose-200",         icon: XCircle },
    untested: { label: "Untested",   cls: "border-border bg-secondary text-muted-foreground",         icon: Clock }
  };
  const StatusIcon = statusMeta[card.status].icon;

  return (
    <Card className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5"
        style={{ background: card.color, boxShadow: `0 0 12px ${card.color}88` }}
      />
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <span className="h-2 w-2 rounded-full" style={{ background: card.color, boxShadow: `0 0 8px ${card.color}` }} />
            {card.label}
          </CardTitle>
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium", statusMeta[card.status].cls)}>
            <StatusIcon className="h-3 w-3" /> {statusMeta[card.status].label}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <p className="text-3xl font-semibold tabular-nums" style={{ color: card.color }}>{card.pct}<span className="text-xs text-muted-foreground">%</span></p>
          <p className="text-[10px] text-muted-foreground">brand mention rate · {card.runs} runs</p>
          <Progress value={card.pct} className="mt-2 h-1" />
        </div>

        <ul className="space-y-1.5 border-t border-border/40 pt-3 text-xs">
          <MetricRow label="Brand mentions" value={`${card.hits}/${card.runs || 0}`} />
          <MetricRow label="Competitor mentions" value={
            <span>
              {card.competitorCount}
              {card.uniqueCompetitors > 0 && <span className="text-muted-foreground"> · {card.uniqueCompetitors} unique</span>}
            </span>
          } />
          <MetricRow label="Source presence" value={
            card.runs === 0 ? (
              <Badge variant="secondary" className="gap-1 text-[10px]"><MinusCircle className="h-3 w-3" /> Untested</Badge>
            ) : card.sourcePresent ? (
              <Badge variant="success" className="gap-1 text-[10px]"><CheckCircle2 className="h-3 w-3" /> Cited</Badge>
            ) : (
              <Badge variant="destructive" className="gap-1 text-[10px]"><XCircle className="h-3 w-3" /> Missing</Badge>
            )
          } />
          <MetricRow label="Optimization gaps" value={
            card.gapsCount > 0
              ? <span className="text-amber-300 tabular-nums">{card.gapsCount}</span>
              : <span className="text-muted-foreground">0</span>
          } />
        </ul>
      </CardContent>
    </Card>
  );
}

function MetricRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </li>
  );
}

function DistributionBar({
  label, count, total, colorFrom, colorTo
}: {
  label: string; count: number; total: number; colorFrom: string; colorTo: string;
}) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          <span className="font-medium">{count}</span>
          <span className="ml-1 text-muted-foreground">· {pct}%</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-700", colorFrom, colorTo)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function StatPill({
  label, value, tone
}: {
  label: string; value: number;
  tone: "info" | "success" | "warning" | "danger" | "muted";
}) {
  const toneCls: Record<string, string> = {
    info:    "border-cyan-500/30 bg-cyan-500/10",
    success: "border-emerald-500/30 bg-emerald-500/10",
    warning: "border-amber-500/30 bg-amber-500/10",
    danger:  "border-rose-500/30 bg-rose-500/10",
    muted:   "border-border bg-secondary/30"
  };
  const valueCls: Record<string, string> = {
    info: "text-cyan-200", success: "text-emerald-200", warning: "text-amber-200", danger: "text-rose-200", muted: "text-muted-foreground"
  };
  return (
    <div className={cn("rounded-lg border px-3 py-2.5", toneCls[tone])}>
      <p className={cn("text-2xl font-semibold tabular-nums leading-none", valueCls[tone])}>{value}</p>
      <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

// "Missing topical clusters" grouper
function groupMissing(
  rows: { intent: string; keyword: string; searchVolume: number }[]
): { intent: string; count: number; examples: string[]; totalVolume: number }[] {
  const map = new Map<string, { count: number; examples: string[]; totalVolume: number }>();
  for (const r of rows) {
    const k = map.get(r.intent) ?? { count: 0, examples: [], totalVolume: 0 };
    k.count += 1;
    k.totalVolume += r.searchVolume;
    if (k.examples.length < 5) k.examples.push(r.keyword);
    map.set(r.intent, k);
  }
  return [...map.entries()]
    .map(([intent, v]) => ({ intent, ...v }))
    .sort((a, b) => b.totalVolume - a.totalVolume)
    .slice(0, 4);
}
