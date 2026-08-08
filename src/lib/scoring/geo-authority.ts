// =====================================================================
// GEO Authority (Generative Engine Optimization)
// ---------------------------------------------------------------------
// Platform coverage          25%
// Source citation rate       25%
// Entity completeness        20%
// Brand mention rate         15%
// Authority signals          15%   (proxy: completed AEO/GEO/Backlinks tasks)
// =====================================================================

import type { AIResultInput, ProjectInput, ScoreResult, TaskInput } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

const PLATFORMS = ["chatgpt", "perplexity", "gemini", "claude", "ai_overview"];

export function scoreGEOAuthority(input: {
  project: Pick<ProjectInput, "domain">;
  aiResults: AIResultInput[];
  tasks: TaskInput[];
}): ScoreResult {
  const { aiResults, tasks } = input;
  const total = aiResults.length;
  const cleanDomain = input.project.domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "").toLowerCase();

  // 1. Platform coverage
  const platformsCovered = new Set(aiResults.map((r) => r.platform));
  const coverageScore = (platformsCovered.size / PLATFORMS.length) * 100;

  // 2. Source citation rate
  const cited = aiResults.filter((r) => r.citedUrls.some((u) => u.toLowerCase().includes(cleanDomain))).length;
  const citationScore = total === 0 ? 20 : (cited / total) * 100;

  // 3. Entity completeness
  const avgMissing = total ? aiResults.reduce((s, r) => s + r.missingEntities.length, 0) / total : 0;
  const entityScore = clamp(100 - (avgMissing / 5) * 100);

  // 4. Brand mention rate
  const brandHits = aiResults.filter((r) => r.brandMentioned).length;
  const brandScore = total === 0 ? 20 : (brandHits / total) * 100;

  // 5. Authority signals (completed AEO + GEO + Backlinks tasks)
  const authCats = ["AEO", "GEO", "Backlinks"];
  const authTasks = tasks.filter((t) => authCats.includes(t.category));
  const authDone = authTasks.filter((t) => t.status === "completed").length;
  const authScore = authTasks.length === 0 ? 30 : clamp((authDone / authTasks.length) * 100);

  const components = [
    { key: "platform_coverage", label: "Platform coverage", weight: 0.25, value: coverageScore,
      evidence: `${platformsCovered.size}/${PLATFORMS.length} AI platforms have logged runs.`,
      tip: "Log a test on every uncovered platform — coverage is the cheapest GEO improvement." },
    { key: "source_citation", label: "Source citation rate", weight: 0.25, value: citationScore,
      evidence: total === 0 ? "No AI runs logged yet." : `${cited}/${total} AI answers cite your domain.`,
      tip: "Add llms.txt allowlist + IndexNow + Article/Organization schema with sameAs to top pages." },
    { key: "entity_completeness", label: "Entity completeness", weight: 0.20, value: entityScore,
      evidence: total === 0 ? "No AI runs logged yet." : `Avg ${avgMissing.toFixed(1)} entities missing per AI answer.`,
      tip: "Add the most-missing entities to target pages and to FAQPage answers." },
    { key: "brand_mentions", label: "Brand mention rate", weight: 0.15, value: brandScore,
      evidence: total === 0 ? "No AI runs logged yet." : `Brand cited in ${brandHits}/${total} runs.`,
      tip: "Publish passage-form answers for prompts where the brand is missing." },
    { key: "authority_signals", label: "Authority signals (tasks)", weight: 0.15, value: authScore,
      evidence: authTasks.length === 0
        ? "No AEO/GEO/Backlinks tasks tracked."
        : `${authDone}/${authTasks.length} AEO/GEO/Backlinks tasks closed.`,
      tip: "Pursue 5 high-trust backlinks + ship 3 authoritative passage pages this quarter." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "geo_authority", label: "GEO Authority",
    components,
    explanation: total === 0
      ? "GEO Authority needs AI runs logged to score meaningfully."
      : `Across ${total} AI runs: brand cited ${brandHits}×, source domain cited ${cited}×, ${platformsCovered.size}/${PLATFORMS.length} platforms covered.`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain — keep ranking signals + AI signals in sync."
  });
}
