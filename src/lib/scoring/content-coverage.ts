// =====================================================================
// Content Coverage
// ---------------------------------------------------------------------
// Published vs planned ratio   30%
// Page-type variety            20%
// Topical intent coverage      20%
// Brief-to-publish ratio       15%
// Refresh queue (inverted)     15%
// =====================================================================

import type { BriefInput, ContentInput, KwInput, ScoreResult } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

const PAGE_TYPES = ["homepage", "service", "city", "county", "blog", "faq", "comparison"];
const INTENTS = ["informational", "commercial", "transactional", "navigational", "local"];

export function scoreContentCoverage(input: {
  content: ContentInput[];
  briefs: BriefInput[];
  keywords: KwInput[];
}): ScoreResult {
  const { content, briefs, keywords } = input;

  const published = content.filter((c) => c.status === "published").length;
  const planned   = Math.max(1, content.length);
  const inWriting = content.filter((c) => c.status === "writing" || c.status === "editing").length;
  const refresh   = content.filter((c) => c.status === "refresh").length;

  // 1. Published vs planned ratio (30%)
  const publishedScore = clamp((published / planned) * 100);

  // 2. Page-type variety (20%)
  const typesUsed = new Set(content.map((c) => c.pageType));
  const typeScore = (typesUsed.size / PAGE_TYPES.length) * 100;

  // 3. Topical intent coverage (20%) — % of intents the keyword set spans
  const intentsCovered = new Set(keywords.map((k) => k.intent));
  const intentScore = (intentsCovered.size / INTENTS.length) * 100;

  // 4. Brief-to-publish ratio (15%) — briefs per content item (clamped)
  const briefRatio = content.length === 0 ? 0 : briefs.length / content.length;
  const briefScore = clamp(briefRatio * 100);

  // 5. Refresh queue (15%) — inverted: more flagged = lower score
  const refreshScore = refresh === 0 ? 100 : clamp(100 - refresh * 12);

  const components = [
    { key: "publish_ratio", label: "Published vs planned", weight: 0.30, value: publishedScore,
      evidence: `${published} published / ${content.length} total · ${inWriting} in writing/editing.`,
      tip: "Move items from idea → brief → writing → published. Set a weekly publish cadence." },
    { key: "page_variety", label: "Page-type variety", weight: 0.20, value: typeScore,
      evidence: `${typesUsed.size}/${PAGE_TYPES.length} page types in the pipeline.`,
      tip: "Add the missing types — typically a city hub, a comparison, and an FAQ hub move the needle." },
    { key: "intent_coverage", label: "Intent coverage", weight: 0.20, value: intentScore,
      evidence: `${intentsCovered.size}/${INTENTS.length} keyword intents represented.`,
      tip: "Add keywords for missing intents — transactional + commercial intents convert hardest." },
    { key: "brief_ratio", label: "Brief-to-publish ratio", weight: 0.15, value: briefScore,
      evidence: `${briefs.length} brief versions across ${content.length} items.`,
      tip: "Re-run the brief generator on any item without a current brief version." },
    { key: "refresh_queue", label: "Refresh queue", weight: 0.15, value: refreshScore,
      evidence: refresh === 0 ? "No pages flagged for refresh." : `${refresh} page${refresh > 1 ? "s" : ""} flagged for refresh.`,
      tip: "Refresh stale pages before they slip — every drop costs both clicks and AI citations." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "content_coverage", label: "Content Coverage",
    components,
    explanation: `${published} published, ${inWriting} in motion, ${refresh} flagged for refresh. Pipeline covers ${typesUsed.size}/${PAGE_TYPES.length} page types and ${intentsCovered.size}/${INTENTS.length} intent buckets.`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain a steady weekly publish cadence."
  });
}
