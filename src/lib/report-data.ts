// =====================================================================
// Monthly Report Data Engine
// ---------------------------------------------------------------------
// Given a project + a YYYY-MM month string, computes every value the
// 7-section premium report needs. Returns one object per section that
// gets persisted to report_sections.data (JSONB), plus a body string
// for narrative sections.
//
// Comparison against the previous month is sourced from the most recent
// prior report's score_snapshot — no separate snapshot table needed.
// =====================================================================

import "server-only";
import { prisma } from "./prisma";
import { computeProjectScores, type Scores } from "./scoring";

export interface MonthlyReportData {
  meta: { projectId: string; projectName: string; domain: string; brandColor: string; month: string; monthLabel: string; agencyName: string };
  scores: Scores;
  previousScores: Scores | null;
  sections: {
    executive_summary:    { data: ExecutiveSummaryData;   body: string };
    score_snapshot:       { data: ScoreSnapshotData;      body: string };
    keyword_performance:  { data: KeywordPerformanceData; body: string };
    content_progress:     { data: ContentProgressData;    body: string };
    ai_visibility:        { data: AIVisibilityData;       body: string };
    completed_work:       { data: CompletedWorkData;      body: string };
    next_month_roadmap:   { data: NextMonthRoadmapData;   body: string };
  };
}

export interface ExecutiveSummaryData {
  overallDelta: number | null;
  organicDelta: number | null;
  aiDelta: number | null;
  localDelta: number | null;
  topWins: string[];
  biggestIssues: string[];
  headlineMetric: { label: string; value: string; delta: number | null };
}

export interface ScoreSnapshotData {
  scores: Scores;
  previousScores: Scores | null;
}

export interface KeywordPerformanceData {
  top3: number;
  top10: number;
  top20: number;
  beyond20: number;
  unranked: number;
  totalTracked: number;
  winners: Array<{ keyword: string; from: number; to: number; delta: number; volume: number }>;
  losers:  Array<{ keyword: string; from: number; to: number; delta: number; volume: number }>;
}

export interface ContentProgressData {
  publishedCount: number;
  updatedCount: number;
  briefsCreatedCount: number;
  needsRefreshCount: number;
  publishedItems: Array<{ id: string; title: string; pageType: string; url: string | null }>;
  refreshItems:   Array<{ id: string; title: string; pageType: string; url: string | null }>;
}

export interface AIVisibilityData {
  brandMentionRate: number;     // %
  competitorMentionRate: number;// avg competitor mentions per run × 100, capped
  sourceCitationRate: number;   // %
  totalRuns: number;
  platforms: Array<{ id: string; label: string; color: string; runs: number; hits: number; pct: number }>;
  missingEntities: Array<{ label: string; count: number }>;
  topCompetitorsCited: Array<{ label: string; count: number }>;
}

export interface CompletedWorkData {
  items: Array<{
    id: string;
    title: string;
    category: string;
    priority: string;
    impactScore: number;
    effortScore: number;
    completedAt: string;
  }>;
}

export interface NextMonthRoadmapData {
  priorities: string[];      // top opportunities verbatim
  technical: string[];
  content: string[];
  local: string[];
  ai: string[];
}

const PLATFORM_META: Record<string, { label: string; color: string }> = {
  chatgpt:     { label: "ChatGPT",     color: "#10a37f" },
  perplexity:  { label: "Perplexity",  color: "#20808d" },
  gemini:      { label: "Gemini",      color: "#4285f4" },
  claude:      { label: "Claude",      color: "#cc785c" },
  ai_overview: { label: "AI Overview", color: "#a855f7" }
};

export async function buildMonthlyReportData(projectId: string, month: string): Promise<MonthlyReportData> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: { agency: { select: { name: true } } }
  });

  const { start: monthStart, end: monthEnd, label: monthLabel } = monthBounds(month);

  // Pull everything we need in parallel
  const [keywords, content, briefs, aiResults, tasks, previousReport] = await Promise.all([
    prisma.keyword.findMany({ where: { projectId } }),
    prisma.contentItem.findMany({ where: { projectId } }),
    prisma.contentBrief.findMany({ where: { projectId } }),
    prisma.aIVisibilityResult.findMany({ where: { projectId } }),
    prisma.task.findMany({ where: { projectId } }),
    // Most recent report from any prior month
    prisma.report.findFirst({
      where: { projectId, month: { lt: month } },
      orderBy: { month: "desc" },
      select: { scoreSnapshot: true }
    })
  ]);

  // -------- scores --------
  const scores = computeProjectScores({
    keywords, aiChecks: aiResults, content, tasks,
    hasGbp: !!project.gbpUrl
  });
  const previousScores = (previousReport?.scoreSnapshot as Scores | null) ?? null;
  const delta = (k: keyof Scores) => previousScores ? scores[k] - previousScores[k] : null;

  // -------- keyword performance --------
  const top3      = keywords.filter((k) => k.currentRank != null && k.currentRank <= 3).length;
  const top10     = keywords.filter((k) => k.currentRank != null && k.currentRank > 3 && k.currentRank <= 10).length;
  const top20     = keywords.filter((k) => k.currentRank != null && k.currentRank > 10 && k.currentRank <= 20).length;
  const beyond20  = keywords.filter((k) => k.currentRank != null && k.currentRank > 20).length;
  const unranked  = keywords.filter((k) => k.currentRank == null).length;
  const moves = keywords
    .filter((k) => k.previousRank != null && k.currentRank != null)
    .map((k) => ({
      keyword: k.keyword,
      from: k.previousRank!,
      to: k.currentRank!,
      delta: k.previousRank! - k.currentRank!,
      volume: k.searchVolume
    }));
  const winners = moves.filter((m) => m.delta > 0).sort((a, b) => b.delta - a.delta || b.volume - a.volume).slice(0, 5);
  const losers  = moves.filter((m) => m.delta < 0).sort((a, b) => a.delta - b.delta || b.volume - a.volume).slice(0, 5);

  // -------- content progress (within month) --------
  const publishedInMonth = content.filter((c) => c.publishedAt && c.publishedAt >= monthStart && c.publishedAt <= monthEnd);
  const updatedInMonth   = content.filter((c) => c.updatedAt   >= monthStart && c.updatedAt   <= monthEnd);
  const briefsInMonth    = briefs.filter ((b) => b.createdAt   >= monthStart && b.createdAt   <= monthEnd);
  const refreshNow       = content.filter((c) => c.status === "refresh");

  // -------- AI visibility (within month) --------
  const monthResults = aiResults.filter((r) => r.checkedAt >= monthStart && r.checkedAt <= monthEnd);
  const totalRuns = monthResults.length;
  const brandHits = monthResults.filter((r) => r.brandMentioned).length;
  const cleanDomain = project.domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "").toLowerCase();
  const sourceCitations = monthResults.filter((r) => ((r.citedUrls as string[]) ?? []).some((u) => u.toLowerCase().includes(cleanDomain))).length;
  const competitorMentionsTotal = monthResults.reduce((s, r) => s + (((r.competitorsMentioned as string[]) ?? []).length), 0);
  const brandMentionRate     = totalRuns ? Math.round((brandHits / totalRuns) * 100) : 0;
  const sourceCitationRate   = totalRuns ? Math.round((sourceCitations / totalRuns) * 100) : 0;
  const competitorMentionRate = totalRuns ? Math.min(100, Math.round((competitorMentionsTotal / totalRuns) * 50)) : 0;

  const platforms = Object.entries(PLATFORM_META).map(([id, m]) => {
    const runs = monthResults.filter((r) => r.platform === id);
    const hits = runs.filter((r) => r.brandMentioned).length;
    return { id, label: m.label, color: m.color, runs: runs.length, hits, pct: runs.length ? Math.round((hits / runs.length) * 100) : 0 };
  });

  const missingEntities = topFrequent(monthResults.flatMap((r) => (r.missingEntities as string[]) ?? [])).slice(0, 8);
  const topCompetitorsCited = topFrequent(monthResults.flatMap((r) => (r.competitorsMentioned as string[]) ?? [])).slice(0, 6);

  // -------- completed work (within month) --------
  const completedInMonth = tasks.filter((t) => t.status === "completed" && t.updatedAt >= monthStart && t.updatedAt <= monthEnd);
  const completedItems = completedInMonth.map((t) => ({
    id: t.id, title: t.title, category: t.category, priority: t.priority,
    impactScore: t.impactScore, effortScore: t.effortScore,
    completedAt: t.updatedAt.toISOString()
  }));

  // -------- next month roadmap --------
  // High-priority + striking-distance opportunities, bucketed.
  const openTasks = tasks.filter((t) => t.status !== "completed");
  const byCat = (cats: string[], maxN = 4) =>
    openTasks
      .filter((t) => cats.includes(t.category))
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, maxN)
      .map((t) => t.title);

  const roadmap: NextMonthRoadmapData = {
    priorities: openTasks
      .filter((t) => t.priority === "critical" || t.priority === "high")
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, 5).map((t) => t.title),
    technical: byCat(["Technical SEO", "Schema"]),
    content:   byCat(["Content", "CRO"]),
    local:     byCat(["Local SEO", "GBP"]),
    ai:        byCat(["AEO", "GEO"])
  };

  // -------- executive summary --------
  const topWins: string[] = [];
  if (winners.length > 0)         topWins.push(`Climbed ${winners.length} keyword${winners.length > 1 ? "s" : ""} — biggest: "${winners[0].keyword}" #${winners[0].from} → #${winners[0].to}.`);
  if (publishedInMonth.length > 0) topWins.push(`Shipped ${publishedInMonth.length} new page${publishedInMonth.length > 1 ? "s" : ""}.`);
  if (briefsInMonth.length > 0)    topWins.push(`Briefed ${briefsInMonth.length} content piece${briefsInMonth.length > 1 ? "s" : ""}.`);
  if (completedInMonth.length > 0) topWins.push(`Completed ${completedInMonth.length} execution task${completedInMonth.length > 1 ? "s" : ""}.`);
  if (brandMentionRate > 0)        topWins.push(`AI visibility: brand cited in ${brandMentionRate}% of ${totalRuns} runs.`);

  const biggestIssues: string[] = [];
  if (losers.length > 0)             biggestIssues.push(`${losers.length} keyword${losers.length > 1 ? "s" : ""} dropped — worst: "${losers[0].keyword}" #${losers[0].from} → #${losers[0].to}.`);
  if (refreshNow.length > 0)         biggestIssues.push(`${refreshNow.length} page${refreshNow.length > 1 ? "s" : ""} flagged for refresh and not yet updated.`);
  if (totalRuns > 0 && brandMentionRate < 30) biggestIssues.push(`AI visibility is weak — brand mentioned in only ${brandMentionRate}% of tracked AI runs.`);
  if (sourceCitationRate === 0 && totalRuns > 0) biggestIssues.push(`Our domain wasn't cited as a source in any AI run this month.`);
  if (topCompetitorsCited[0])        biggestIssues.push(`"${topCompetitorsCited[0].label}" was cited ${topCompetitorsCited[0].count}× in AI answers — out-ranks us on AI surfaces.`);

  const headlineMetric = chooseHeadlineMetric(scores, previousScores, brandMentionRate, totalRuns);

  const exec: ExecutiveSummaryData = {
    overallDelta: delta("overall"),
    organicDelta: delta("organic"),
    aiDelta:      delta("aeo"),
    localDelta:   delta("local"),
    topWins, biggestIssues, headlineMetric
  };

  // Pre-written narrative bodies (the user can rewrite each)
  const sections: MonthlyReportData["sections"] = {
    executive_summary: {
      data: exec,
      body: writeExecutiveBody({ project, exec, monthLabel })
    },
    score_snapshot: {
      data: { scores, previousScores },
      body: writeScoreBody({ scores, previousScores })
    },
    keyword_performance: {
      data: {
        top3, top10, top20, beyond20, unranked,
        totalTracked: keywords.length,
        winners, losers
      },
      body: writeKeywordBody({ top3, top10, top20, winners, losers })
    },
    content_progress: {
      data: {
        publishedCount:     publishedInMonth.length,
        updatedCount:       updatedInMonth.length,
        briefsCreatedCount: briefsInMonth.length,
        needsRefreshCount:  refreshNow.length,
        publishedItems: publishedInMonth.map((c) => ({ id: c.id, title: c.title, pageType: c.pageType, url: c.url })),
        refreshItems:   refreshNow.map((c) => ({ id: c.id, title: c.title, pageType: c.pageType, url: c.url }))
      },
      body: writeContentBody({ publishedCount: publishedInMonth.length, refreshNow: refreshNow.length, briefs: briefsInMonth.length })
    },
    ai_visibility: {
      data: {
        brandMentionRate, competitorMentionRate, sourceCitationRate, totalRuns,
        platforms, missingEntities, topCompetitorsCited
      },
      body: writeAIBody({ brandMentionRate, sourceCitationRate, totalRuns, topMissing: missingEntities[0]?.label, topCompetitor: topCompetitorsCited[0]?.label })
    },
    completed_work: {
      data: { items: completedItems },
      body: completedItems.length === 0
        ? `No tasks were completed in ${monthLabel}.`
        : `Closed ${completedItems.length} tasks this month — focus skewed toward ${topCategoryOf(completedItems)}.`
    },
    next_month_roadmap: {
      data: roadmap,
      body: writeRoadmapBody(roadmap, monthLabel)
    }
  };

  return {
    meta: {
      projectId: project.id, projectName: project.businessName, domain: project.domain,
      brandColor: project.brandColor, month, monthLabel, agencyName: project.agency?.name ?? "Valiant Agency"
    },
    scores, previousScores, sections
  };
}

// =====================================================================
// Narrative writers
// =====================================================================

function writeExecutiveBody({ project, exec, monthLabel }: {
  project: { businessName: string }; exec: ExecutiveSummaryData; monthLabel: string;
}): string {
  const lines = [
    `${project.businessName} · ${monthLabel}`,
    "",
    exec.overallDelta == null
      ? `This is the first monthly report on file — we'll start tracking month-over-month deltas from this baseline.`
      : exec.overallDelta > 0
        ? `Overall AI visibility moved +${exec.overallDelta} points this month — the program is compounding.`
        : exec.overallDelta < 0
          ? `Overall AI visibility slipped ${exec.overallDelta} points this month — see Biggest Issues below.`
          : `Overall AI visibility held flat this month — we need a more aggressive push next cycle.`,
    "",
    exec.headlineMetric ? `Headline: ${exec.headlineMetric.label} is at ${exec.headlineMetric.value}${exec.headlineMetric.delta != null ? ` (${exec.headlineMetric.delta > 0 ? "+" : ""}${exec.headlineMetric.delta} vs last month)` : ""}.` : ""
  ].filter(Boolean);
  return lines.join("\n");
}

function writeScoreBody({ scores, previousScores }: { scores: Scores; previousScores: Scores | null }): string {
  if (!previousScores) return `Baseline scores captured. From the next report onward, every metric is tracked month-over-month.`;
  const biggestGain = (Object.keys(scores) as (keyof Scores)[]).reduce((acc, k) => {
    const d = scores[k] - previousScores[k];
    return d > acc.d ? { k, d } : acc;
  }, { k: "overall" as keyof Scores, d: -Infinity });
  const biggestLoss = (Object.keys(scores) as (keyof Scores)[]).reduce((acc, k) => {
    const d = scores[k] - previousScores[k];
    return d < acc.d ? { k, d } : acc;
  }, { k: "overall" as keyof Scores, d: Infinity });
  if (biggestGain.d <= 0 && biggestLoss.d >= 0) return `All six scores held steady this month.`;
  const parts: string[] = [];
  if (biggestGain.d > 0) parts.push(`Biggest gain: ${labelOf(biggestGain.k)} +${biggestGain.d} pts.`);
  if (biggestLoss.d < 0) parts.push(`Biggest drop: ${labelOf(biggestLoss.k)} ${biggestLoss.d} pts.`);
  return parts.join(" ");
}

function writeKeywordBody({ top3, top10, top20, winners, losers }: { top3: number; top10: number; top20: number; winners: any[]; losers: any[] }) {
  const onPage1 = top3 + top10;
  const parts: string[] = [
    `${onPage1} keyword${onPage1 === 1 ? "" : "s"} now on page 1 (${top3} in the top 3, ${top10} in 4-10), ${top20} more sit in the striking distance band 11-20.`
  ];
  if (winners.length > 0) parts.push(`${winners.length} climbed this month — focus refreshes on the rest of page 2 to feed the funnel.`);
  if (losers.length > 0)  parts.push(`${losers.length} fell — audit those URLs for intent shift or technical regression.`);
  return parts.join(" ");
}

function writeContentBody({ publishedCount, refreshNow, briefs }: { publishedCount: number; refreshNow: number; briefs: number }): string {
  const parts: string[] = [];
  parts.push(publishedCount === 0 ? `No new pages were published this month.` : `${publishedCount} new page${publishedCount === 1 ? "" : "s"} shipped.`);
  if (briefs > 0) parts.push(`${briefs} brief${briefs === 1 ? "" : "s"} were created or versioned — pipeline is healthy.`);
  if (refreshNow > 0) parts.push(`${refreshNow} page${refreshNow === 1 ? "" : "s"} ${refreshNow === 1 ? "is" : "are"} flagged for refresh and should be addressed next month.`);
  return parts.join(" ");
}

function writeAIBody({ brandMentionRate, sourceCitationRate, totalRuns, topMissing, topCompetitor }: {
  brandMentionRate: number; sourceCitationRate: number; totalRuns: number;
  topMissing?: string; topCompetitor?: string;
}): string {
  if (totalRuns === 0) return `No AI visibility runs were logged this month. Log at least one run per tracked prompt to establish a baseline.`;
  const parts = [`Brand is cited in ${brandMentionRate}% of ${totalRuns} tracked AI runs. Our own domain appears as a cited source in ${sourceCitationRate}% of answers.`];
  if (topCompetitor) parts.push(`Biggest competitor on AI surfaces: ${topCompetitor}.`);
  if (topMissing)    parts.push(`Most-missing entity: "${topMissing}" — add it to top pages and to the FAQPage schema.`);
  return parts.join(" ");
}

function writeRoadmapBody(r: NextMonthRoadmapData, monthLabel: string): string {
  const totalPlans = r.priorities.length + r.technical.length + r.content.length + r.local.length + r.ai.length;
  if (totalPlans === 0) return `Backlog is empty — generate suggestions from the Task Board to plan ${monthLabel}+1.`;
  return `${r.priorities.length} critical/high-priority items already queued. Plan covers technical (${r.technical.length}), content (${r.content.length}), local (${r.local.length}), and AI visibility (${r.ai.length}).`;
}

// =====================================================================
// Small helpers
// =====================================================================

function monthBounds(month: string): { start: Date; end: Date; label: string } {
  // month is "YYYY-MM"
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) {
    const now = new Date();
    return monthBounds(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  }
  const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  const end   = new Date(Date.UTC(y, m,     0, 23, 59, 59, 999));
  const label = start.toLocaleString("en-US", { month: "long", year: "numeric" });
  return { start, end, label };
}

function topFrequent(items: string[]): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const it of items) {
    const k = it.trim(); if (!k) continue;
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }));
}

function topCategoryOf(items: Array<{ category: string }>): string {
  if (items.length === 0) return "—";
  const c = new Map<string, number>();
  for (const it of items) c.set(it.category, (c.get(it.category) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function labelOf(k: keyof Scores): string {
  return ({ overall: "Overall", organic: "Organic SEO", local: "Local SEO", aeo: "AEO", geo: "GEO", technical: "Technical", content: "Content" } as Record<string, string>)[k] ?? k;
}

function chooseHeadlineMetric(scores: Scores, previous: Scores | null, brandMentionRate: number, totalRuns: number): ExecutiveSummaryData["headlineMetric"] {
  if (totalRuns > 0) return { label: "AI visibility brand-mention rate", value: `${brandMentionRate}%`, delta: previous ? scores.aeo - previous.aeo : null };
  return { label: "Overall AI Visibility Index", value: `${scores.overall}/100`, delta: previous ? scores.overall - previous.overall : null };
}
