// =====================================================================
// SEO Health Score
// ---------------------------------------------------------------------
// Ranking distribution        30%
// Average position movement   20%
// Indexed content count       15%
// Technical foundation        15%
// Internal linking depth      10%
// Volume in pipeline          10%
// =====================================================================

import type { ContentInput, KwInput, ScoreResult, TaskInput } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

export function scoreSEOHealth(input: {
  keywords: KwInput[]; content: ContentInput[]; tasks: TaskInput[];
}): ScoreResult {
  const { keywords, content, tasks } = input;
  const totalK = Math.max(1, keywords.length);

  // 1. Ranking distribution
  const top3  = keywords.filter((k) => (k.currentRank ?? 999) <= 3).length;
  const top10 = keywords.filter((k) => (k.currentRank ?? 999) <= 10).length;
  const top20 = keywords.filter((k) => (k.currentRank ?? 999) <= 20).length;
  const ranked = keywords.filter((k) => k.currentRank != null).length;
  const distScore = clamp(
    (top3 / totalK) * 120 +
    (top10 / totalK) * 70 +
    (top20 / totalK) * 30 +
    (ranked / totalK) * 20
  );

  // 2. Position movement
  const moved = keywords.filter((k) => k.previousRank != null && k.currentRank != null);
  const winners = moved.filter((k) => (k.previousRank! - k.currentRank!) > 0).length;
  const losers  = moved.filter((k) => (k.previousRank! - k.currentRank!) < 0).length;
  const movementScore = moved.length === 0 ? 50 : clamp(50 + ((winners - losers) / moved.length) * 50);

  // 3. Indexed content count vs target (10 = good baseline)
  const published = content.filter((c) => c.status === "published").length;
  const indexedScore = clamp((published / 10) * 100);

  // 4. Technical foundation = completed Technical SEO + Schema tasks
  const techTasks = tasks.filter((t) => t.category === "Technical SEO" || t.category === "Schema");
  const techDone = techTasks.filter((t) => t.status === "completed").length;
  const techScore = techTasks.length === 0 ? 50 : clamp((techDone / techTasks.length) * 100);

  // 5. Internal linking depth (proxy: total published × log factor)
  const linkScore = clamp(Math.log10(published + 1) * 50);

  // 6. Pipeline volume
  const pipelineVolume = keywords.reduce((s, k) => s + (k.searchVolume || 0), 0);
  const volumeScore = clamp(Math.log10(pipelineVolume + 1) * 18);

  const components = [
    { key: "ranking_distribution", label: "Ranking distribution", weight: 0.30, value: distScore,
      evidence: `${top3} in top 3, ${top10} in top 10, ${top20} in top 20 of ${totalK} tracked.`,
      tip: "Refresh striking-distance pages (rank 4-20) — biggest near-term lift." },
    { key: "position_movement",    label: "Position movement",     weight: 0.20, value: movementScore,
      evidence: `${winners} winners vs ${losers} losers across ${moved.length} ranked keywords with prior data.`,
      tip: "Investigate every dropped keyword — intent shift, cannibalization, or technical regression." },
    { key: "indexed_content",      label: "Indexed content",       weight: 0.15, value: indexedScore,
      evidence: `${published} published pages.`,
      tip: "Ship more pages — each high-quality page indexed widens the funnel." },
    { key: "technical_foundation", label: "Technical foundation",  weight: 0.15, value: techScore,
      evidence: techTasks.length === 0 ? "No technical/schema tasks tracked yet." : `${techDone}/${techTasks.length} technical & schema tasks completed.`,
      tip: "Close open Technical SEO + Schema tasks first." },
    { key: "internal_linking",     label: "Internal linking depth", weight: 0.10, value: linkScore,
      evidence: `Pages with potential for cross-linking: ${published}.`,
      tip: "Add 3-5 internal links from authority pages to every new piece." },
    { key: "pipeline_volume",      label: "Volume in pipeline",    weight: 0.10, value: volumeScore,
      evidence: `${pipelineVolume.toLocaleString()} searches/mo across tracked keywords.`,
      tip: "Add higher-volume commercial keywords to the pipeline." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "seo_health", label: "SEO Health",
    components,
    explanation: `Organic health is driven mostly by where you rank. ${top3 + top10} keywords are on page 1, with ${winners} climbing and ${losers} dropping this period.`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain current momentum."
  });
}
