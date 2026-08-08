// =====================================================================
// Competitor Gap Score (per competitor)
// ---------------------------------------------------------------------
// Higher score = MORE exposed = more important to address.
//
// AI visibility gap        25%
// Authority gap            20%
// Keyword gap count        20%
// Content gap count        15%
// Local SEO gap count      10%
// Indexed content gap      10%
// =====================================================================

import type { AIResultInput, CompetitorInput, ScoreResult } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

const OUR_DEFAULT_AUTHORITY = 40;

export function scoreCompetitorGap(input: {
  competitor: CompetitorInput;
  ownAuthority?: number;                  // pull from project metadata when available
  ownIndexedContent: number;              // count of published content for our project
  ownAIMentionRate: number;               // 0-100
  aiResultsForCompetitor: AIResultInput[]; // results where this competitor was mentioned
}): ScoreResult {
  const { competitor: c, ownAuthority = OUR_DEFAULT_AUTHORITY, ownIndexedContent, aiResultsForCompetitor } = input;
  const metrics = c.comparisonMetrics ?? {};

  // 1. AI visibility gap — how much they out-cite us
  const theirAIMentionRate = metrics.aiMentionRate ?? Math.min(100, aiResultsForCompetitor.length * 10);
  const aiGap = Math.max(0, theirAIMentionRate - input.ownAIMentionRate);
  const aiGapScore = clamp(aiGap * 1.5 + (c.aiVisibilityGaps?.length ?? 0) * 6);

  // 2. Authority gap — they vs us (positive = they're stronger)
  const authorityDelta = c.estimatedAuthority - ownAuthority;
  const authorityScore = clamp(50 + authorityDelta * 1.5);

  // 3. Keyword gap count
  const kwCount = c.keywordGaps?.length ?? 0;
  const kwScore = clamp(kwCount * 12);

  // 4. Content gap count
  const contentCount = c.contentGaps?.length ?? 0;
  const contentScore = clamp(contentCount * 14);

  // 5. Local SEO gap count
  const localCount = c.localGaps?.length ?? 0;
  const localScore = clamp(localCount * 15);

  // 6. Indexed content gap
  const theirIndexed = metrics.indexedContentCount ?? 0;
  const indexedDelta = Math.max(0, theirIndexed - ownIndexedContent);
  const indexedScore = clamp((indexedDelta / 50) * 100);

  const components = [
    { key: "ai_visibility_gap", label: "AI visibility gap", weight: 0.25, value: aiGapScore,
      evidence: `Their AI mention rate ~${Math.round(theirAIMentionRate)}% vs ours ~${Math.round(input.ownAIMentionRate)}%; ${c.aiVisibilityGaps?.length ?? 0} explicit AI gaps tracked.`,
      tip: "Ship passage-form answer pages targeting the prompts where they win." },
    { key: "authority_gap", label: "Authority gap", weight: 0.20, value: authorityScore,
      evidence: `Their DA estimate ${c.estimatedAuthority} vs ours ${ownAuthority}.`,
      tip: "Pursue 10 high-trust backlinks + digital PR — authority compounds." },
    { key: "keyword_gaps", label: "Keyword gaps", weight: 0.20, value: kwScore,
      evidence: `${kwCount} keywords flagged as their advantage.`,
      tip: "Add the top 5 of their keywords to the tracker and brief matching pages." },
    { key: "content_gaps", label: "Content gaps", weight: 0.15, value: contentScore,
      evidence: `${contentCount} content angles flagged.`,
      tip: "Pick the highest-leverage gap (often comparison or county pages) and ship it." },
    { key: "local_gaps", label: "Local SEO gaps", weight: 0.10, value: localScore,
      evidence: `${localCount} local-SEO advantages flagged.`,
      tip: "Match their best local play — usually GBP posts + city-page volume." },
    { key: "indexed_content_gap", label: "Indexed content gap", weight: 0.10, value: indexedScore,
      evidence: `Their indexed pages ~${theirIndexed} vs our published ${ownIndexedContent}.`,
      tip: "Increase publishing cadence — every quality page widens the funnel." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "competitor_gap",
    label: `Gap · ${c.name ?? c.domain}`,
    components,
    explanation: `Higher score = bigger gap. This competitor exposes you most via ${weak ? weak.label.toLowerCase() : "AI visibility"}.`,
    recommendation: weak ? (weak.tip ?? "Close the " + weak.label.toLowerCase() + ".") : "Maintain parity and pull ahead with a wedge play."
  });
}
