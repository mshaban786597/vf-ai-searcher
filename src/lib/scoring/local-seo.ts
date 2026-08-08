// =====================================================================
// Local SEO Score
// ---------------------------------------------------------------------
// GBP linked                     25%
// Local content (city/county)    20%
// Local intent keyword perf      20%
// Reviews signal                 15%
// NAP / citations (proxy)        10%
// Service area defined           10%
// =====================================================================

import type { ContentInput, KwInput, ProjectInput, ScoreResult, TaskInput, CompetitorInput } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

export function scoreLocalSEO(input: {
  project: Pick<ProjectInput, "gbpUrl" | "serviceArea" | "city">;
  keywords: KwInput[];
  content: ContentInput[];
  tasks: TaskInput[];
  competitors?: CompetitorInput[];
}): ScoreResult {
  const { project, keywords, content, tasks, competitors = [] } = input;

  // 1. GBP linked
  const gbpScore = project.gbpUrl ? 100 : 20;

  // 2. Local content coverage (city/county pages)
  const localPages = content.filter((c) => c.pageType === "city" || c.pageType === "county").length;
  const localContentScore = clamp((localPages / 8) * 100);

  // 3. Local intent keyword performance
  const localKw = keywords.filter((k) => k.intent === "local");
  const localKwRanked = localKw.filter((k) => (k.currentRank ?? 999) <= 20).length;
  const localKwScore = localKw.length === 0 ? 30 : clamp((localKwRanked / localKw.length) * 100);

  // 4. Reviews — taken from the highest competitor's review count as a benchmark
  const ourReviews = 0; // self-tracking placeholder — wire from GBP integration later
  const competitorMax = Math.max(0, ...competitors.map((c) => c.comparisonMetrics?.reviewsCount ?? 0));
  const reviewsScore = competitorMax === 0
    ? 50 // unknown — neutral
    : clamp((ourReviews / Math.max(competitorMax, 1)) * 100);

  // 5. NAP / citations (proxy: completed Local SEO tasks)
  const localTasks = tasks.filter((t) => t.category === "Local SEO");
  const localTasksDone = localTasks.filter((t) => t.status === "completed").length;
  const napScore = localTasks.length === 0 ? 40 : clamp((localTasksDone / localTasks.length) * 100);

  // 6. Service area defined
  const areaCount = project.serviceArea ? project.serviceArea.split(/[,\n]/).filter((s) => s.trim()).length : 0;
  const areaScore = clamp(50 + areaCount * 12);

  const components = [
    { key: "gbp_linked", label: "Google Business Profile", weight: 0.25, value: gbpScore,
      evidence: project.gbpUrl ? "GBP URL linked on the project." : "No GBP URL on the project.",
      tip: "Add the GBP URL in Project settings — required for map-pack attribution." },
    { key: "local_content", label: "Local content coverage", weight: 0.20, value: localContentScore,
      evidence: `${localPages} city/county pages published.`,
      tip: "Ship 1 city page per primary service-area city, with LocalBusiness schema + neighborhoods." },
    { key: "local_kw_performance", label: "Local-intent keyword performance", weight: 0.20, value: localKwScore,
      evidence: localKw.length === 0
        ? "No local-intent keywords tracked yet."
        : `${localKwRanked}/${localKw.length} local-intent keywords rank in the top 20.`,
      tip: "Add the top 10 local money keywords to the tracker, then refresh their target pages." },
    { key: "reviews", label: "Review velocity", weight: 0.15, value: reviewsScore,
      evidence: competitorMax === 0
        ? "No competitor review counts captured — neutral score."
        : `Top competitor has ${competitorMax} reviews vs ${ourReviews} tracked here.`,
      tip: "Wire GBP integration or record reviews on the project, then run a 60-day review push." },
    { key: "nap_citations", label: "NAP / citations work", weight: 0.10, value: napScore,
      evidence: localTasks.length === 0
        ? "No Local SEO tasks tracked yet."
        : `${localTasksDone}/${localTasks.length} Local SEO tasks closed.`,
      tip: "Audit NAP across the top 30 citation sites; fix conflicts; build any missing listings." },
    { key: "service_area", label: "Service area defined", weight: 0.10, value: areaScore,
      evidence: areaCount === 0 ? "No service area set on the project." : `Service area covers ${areaCount} location${areaCount > 1 ? "s" : ""}.`,
      tip: "Define service area on the project — drives city-page suggestions + Maps schema." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "local_seo", label: "Local SEO",
    components,
    explanation: project.gbpUrl
      ? `Local foundation looks ${gbpScore + localContentScore > 130 ? "solid" : "thin"} — ${localPages} city/county pages live, ${localKwRanked} local-intent keywords ranking in top 20.`
      : `Local SEO can't compound until GBP is linked. That's the first move.`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain and add the next service-area city."
  });
}
