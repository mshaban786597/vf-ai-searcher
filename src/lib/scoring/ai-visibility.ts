// =====================================================================
// AI Visibility Score
// ---------------------------------------------------------------------
// Brand mention rate         35%
// Source citation rate       20%
// Competitor gap control     15%
// Entity completeness        15%
// Platform coverage          15%
// =====================================================================

import type { AIResultInput, ProjectInput, ScoreResult } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

const TRACKED_PLATFORMS = ["chatgpt", "perplexity", "gemini", "claude", "ai_overview"];

export function scoreAIVisibility(input: {
  project: Pick<ProjectInput, "domain">;
  aiResults: AIResultInput[];
}): ScoreResult {
  const { aiResults } = input;
  const total = aiResults.length;
  const cleanDomain = input.project.domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "").toLowerCase();

  // 1. Brand mention rate (35%)
  const brandHits = aiResults.filter((r) => r.brandMentioned).length;
  const brandPct = total ? (brandHits / total) * 100 : 0;

  // 2. Source citation rate (20%)
  const cited = aiResults.filter((r) => r.citedUrls.some((u) => u.toLowerCase().includes(cleanDomain))).length;
  const citationPct = total ? (cited / total) * 100 : 0;

  // 3. Competitor gap control (15%) — lower avg competitor mentions = higher score
  const avgCompetitorPerRun = total ? aiResults.reduce((s, r) => s + r.competitorsMentioned.length, 0) / total : 0;
  // 0 competitors → 100, 3+ avg → 0
  const competitorGapScore = clamp(100 - (avgCompetitorPerRun / 3) * 100);

  // 4. Entity completeness (15%) — fewer missing entities = higher score
  const avgMissing = total ? aiResults.reduce((s, r) => s + r.missingEntities.length, 0) / total : 0;
  const entityScore = clamp(100 - (avgMissing / 5) * 100);

  // 5. Platform coverage (15%) — how many of the 5 platforms have at least one run
  const platformsCovered = new Set(aiResults.map((r) => r.platform));
  const coverageScore = (platformsCovered.size / TRACKED_PLATFORMS.length) * 100;

  const components = [
    { key: "brand_mention_rate", label: "Brand mention rate",  weight: 0.35, value: brandPct,
      evidence: total === 0 ? "No AI runs logged yet." : `Brand cited in ${brandHits}/${total} runs (${Math.round(brandPct)}%).`,
      tip: "Win brand mentions by publishing passage-form answer pages + adding FAQPage schema." },
    { key: "source_citation_rate", label: "Source citation rate", weight: 0.20, value: citationPct,
      evidence: total === 0 ? "No AI runs logged yet." : `Your domain cited in ${cited}/${total} runs.`,
      tip: "Add your URLs to llms.txt + submit via IndexNow. Add Article + Organization schema with sameAs links." },
    { key: "competitor_gap_control", label: "Competitor gap control", weight: 0.15, value: competitorGapScore,
      evidence: total === 0 ? "No AI runs logged yet." : `Competitors mentioned an average of ${avgCompetitorPerRun.toFixed(1)} times per run.`,
      tip: "Ship comparison pages + side-by-side schema to displace the most-cited competitor." },
    { key: "entity_completeness", label: "Entity completeness", weight: 0.15, value: entityScore,
      evidence: total === 0 ? "No AI runs logged yet." : `Avg ${avgMissing.toFixed(1)} missing entities per AI answer.`,
      tip: "Add the most-missing entities (city, certifications, services) to top pages + their FAQPage schema." },
    { key: "platform_coverage", label: "Platform coverage", weight: 0.15, value: coverageScore,
      evidence: `${platformsCovered.size}/${TRACKED_PLATFORMS.length} AI platforms have at least one logged run.`,
      tip: "Log a test run on every untested platform — coverage is free to add." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "ai_visibility", label: "AI Visibility",
    components,
    explanation: total === 0
      ? `No AI runs logged yet. Run your first test on the AI Visibility module to start scoring.`
      : `Across ${total} AI runs, the brand was cited ${Math.round(brandPct)}% of the time and your own domain was cited as a source ${Math.round(citationPct)}% of the time.`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain momentum + expand tested prompts."
  });
}
