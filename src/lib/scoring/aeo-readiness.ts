// =====================================================================
// AEO Readiness (Answer Engine Optimization)
// ---------------------------------------------------------------------
// FAQPage schema usage         25%
// Passage-form content angle   20%
// Brand mentions on AI         25%
// AI test coverage             15%
// EEAT signals on briefs       15%
// =====================================================================

import type { AIResultInput, AITestInput, BriefInput, ContentInput, ScoreResult } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

export function scoreAEOReadiness(input: {
  content: ContentInput[];
  briefs: BriefInput[];
  aiTests: AITestInput[];
  aiResults: AIResultInput[];
}): ScoreResult {
  const { content, briefs, aiTests, aiResults } = input;

  // 1. FAQPage schema usage — % of briefs with schema_type containing FAQ or any schema_type set
  const briefsWithSchema = briefs.filter((b) => !!b.schemaType).length;
  const faqBriefs = briefs.filter((b) => /faq/i.test(b.schemaType ?? "")).length;
  const schemaScore = briefs.length === 0
    ? 25
    : clamp((briefsWithSchema / briefs.length) * 70 + (faqBriefs / briefs.length) * 30);

  // 2. Passage-form content (proxy: ai_angle filled in briefs)
  const briefsWithAngle = briefs.filter((b) => !!b.aiAngle).length;
  const passageScore = briefs.length === 0 ? 25 : clamp((briefsWithAngle / briefs.length) * 100);

  // 3. Brand mentions on AI surfaces
  const total = aiResults.length;
  const hits = aiResults.filter((r) => r.brandMentioned).length;
  const brandScore = total === 0 ? 20 : clamp((hits / total) * 100);

  // 4. AI test coverage — % of enabled tests that have at least one result
  const enabledTests = aiTests.filter((t) => t.enabled);
  const testsWithRuns = enabledTests.filter((t) => aiResults.some((r) => r.testId === t.id)).length;
  const coverageScore = enabledTests.length === 0 ? 20 : clamp((testsWithRuns / enabledTests.length) * 100);

  // 5. EEAT signals on briefs
  const briefsWithEeat = briefs.filter((b) => !!b.eeatNotes).length;
  const eeatScore = briefs.length === 0 ? 20 : clamp((briefsWithEeat / briefs.length) * 100);

  const components = [
    { key: "faqpage_schema", label: "FAQPage / schema usage", weight: 0.25, value: schemaScore,
      evidence: briefs.length === 0
        ? "No briefs created yet."
        : `${briefsWithSchema}/${briefs.length} briefs have a schema type set (${faqBriefs} use FAQPage).`,
      tip: "Add FAQPage schema to every page with FAQs — single biggest AI-citation lever." },
    { key: "passage_form", label: "Passage-form content angle", weight: 0.20, value: passageScore,
      evidence: briefs.length === 0
        ? "No briefs created yet."
        : `${briefsWithAngle}/${briefs.length} briefs have an explicit AI visibility angle.`,
      tip: "Open every brief and fill the AI angle field — passage answer + entity list + schema." },
    { key: "brand_mentions", label: "Brand mentions on AI surfaces", weight: 0.25, value: brandScore,
      evidence: total === 0 ? "No AI runs logged yet." : `Brand cited in ${hits}/${total} AI runs.`,
      tip: "Publish a passage-optimized answer page for each prompt the brand is missing on." },
    { key: "test_coverage", label: "AI test coverage", weight: 0.15, value: coverageScore,
      evidence: enabledTests.length === 0
        ? "No enabled AI tests."
        : `${testsWithRuns}/${enabledTests.length} enabled tests have results.`,
      tip: "Open AI Visibility and log a run on every untested test — free coverage." },
    { key: "eeat_signals", label: "EEAT signals", weight: 0.15, value: eeatScore,
      evidence: briefs.length === 0
        ? "No briefs created yet."
        : `${briefsWithEeat}/${briefs.length} briefs document EEAT cues.`,
      tip: "Add author bylines, license numbers, and primary sources to every brief." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "aeo_readiness", label: "AEO Readiness",
    components,
    explanation: `${content.length} content items in pipeline; ${briefs.length} briefs versioned. ${total === 0 ? "Start logging AI runs to score brand mentions." : `Brand mentioned in ${hits}/${total} AI answers.`}`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain — expand test coverage on new prompts."
  });
}
