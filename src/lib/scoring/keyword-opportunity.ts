// =====================================================================
// Keyword Opportunity Score (per keyword)
// ---------------------------------------------------------------------
// Intent value             25%
// Ranking proximity        20%
// Difficulty advantage     20%
// Volume value             15%
// AI answer potential      10%
// Target URL readiness     10%
// =====================================================================

import type { KwInput, ScoreResult } from "./types";
import { buildResult, clamp, volumeScore, weakestComponent } from "./utils";

const INTENT_VALUE: Record<string, number> = {
  transactional: 100,
  local:         95,
  commercial:    90,
  informational: 55,
  navigational:  30
};

export function scoreKeywordOpportunity(k: KwInput): ScoreResult {
  // 1. Intent value (25%)
  const intentScore = INTENT_VALUE[k.intent] ?? 55;

  // 2. Ranking proximity (20%) — striking distance is gold
  const r = k.currentRank;
  let rankScore: number;
  if (r == null)        rankScore = 30;
  else if (r <= 3)      rankScore = 50;    // already winning → less opp
  else if (r <= 10)     rankScore = 95;    // page 1 striking distance
  else if (r <= 20)     rankScore = 85;    // page 2 striking distance
  else if (r <= 50)     rankScore = 45;
  else                  rankScore = 20;

  // 3. Difficulty advantage (20%)
  const diffScore = clamp(100 - (k.difficulty ?? 0));

  // 4. Volume value (15%)
  const volScore = volumeScore(k.searchVolume);

  // 5. AI answer potential (10%)
  const aiScore = clamp(k.aiPotential ?? 50);

  // 6. Target URL readiness (10%)
  const hasUrl = !!(k.targetUrl && k.targetUrl.length > 0);
  const status = k.contentStatus ?? "none";
  const pageScore =
    hasUrl && status === "published" ? 100 :
    hasUrl                            ? 80  :
    status === "draft"                ? 70  :
    status === "brief"                ? 55  :
    status === "planned"              ? 40  :
                                        25;

  const components = [
    { key: "intent_value", label: "Intent value", weight: 0.25, value: intentScore,
      evidence: `Intent: ${k.intent}.`,
      tip: "Higher-converting intents (transactional / local / commercial) score highest." },
    { key: "ranking_proximity", label: "Ranking proximity", weight: 0.20, value: rankScore,
      evidence: r == null ? "Not currently ranking." :
                r <= 3   ? `Already #${r} — maintain.` :
                r <= 20  ? `Striking distance at #${r}.` :
                           `Ranking #${r} — needs major work.`,
      tip: r != null && r <= 20
        ? "Refresh the target page: tighter passage answer, FAQ schema, 3 internal links."
        : "Either build a new page or run an intent audit on the existing one." },
    { key: "difficulty_advantage", label: "Difficulty advantage", weight: 0.20, value: diffScore,
      evidence: `Difficulty ${k.difficulty}/100.`,
      tip: "Lower difficulty → faster wins. Prioritize <40 difficulty when ranking is similar." },
    { key: "volume_value", label: "Volume value", weight: 0.15, value: volScore,
      evidence: `${k.searchVolume.toLocaleString()} searches/mo.`,
      tip: "Pair with commercial intent — high volume + low intent is a vanity metric." },
    { key: "ai_potential", label: "AI answer potential", weight: 0.10, value: aiScore,
      evidence: `AI potential: ${k.aiPotential}/100.`,
      tip: "Make sure the page is passage-form + has FAQPage schema if AI potential is high." },
    { key: "page_readiness", label: "Target page readiness", weight: 0.10, value: pageScore,
      evidence: hasUrl && status === "published" ? "Page exists and is published." :
                hasUrl                            ? "Page exists, content status non-final." :
                status === "none"                 ? "No page assigned." :
                                                    `Content status: ${status}.`,
      tip: hasUrl ? "Push the page to published." : "Brief and assign a target URL." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "keyword_opportunity",
    label: `Opportunity · ${k.keyword}`,
    components,
    explanation: `Composite of intent, difficulty, current rank, volume, AI potential, and page readiness. Striking-distance rank (4-20) is weighted highest because it's the cheapest to convert.`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain ranking + refresh quarterly."
  });
}

/** Back-compat numeric-only export for the old `opportunityScore(...)` import. */
export function opportunityScoreValue(k: KwInput): number {
  return scoreKeywordOpportunity(k).score;
}
