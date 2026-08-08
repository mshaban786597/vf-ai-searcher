// =====================================================================
// Public surface of the scoring engine.
// Every scorer returns a full ScoreResult (score + components + tips).
// Back-compat wrappers below preserve the older numeric-only API the
// rest of the app already imports.
// =====================================================================

import type {
  AIResultInput, BriefInput, ContentInput,
  KwInput, ProjectInput, TaskInput
} from "./types";

import { scoreSEOHealth } from "./seo-health";
import { scoreAIVisibility } from "./ai-visibility";
import { scoreLocalSEO } from "./local-seo";
import { scoreAEOReadiness } from "./aeo-readiness";
import { scoreGEOAuthority } from "./geo-authority";
import { scoreContentCoverage } from "./content-coverage";
import { scoreTechnicalSEO } from "./technical-seo";
import { scoreKeywordOpportunity, opportunityScoreValue } from "./keyword-opportunity";
import { scoreCompetitorGap } from "./competitor-gap";
import { scoreProjectPriority } from "./project-priority";

export type * from "./types";
export {
  scoreSEOHealth, scoreAIVisibility, scoreLocalSEO, scoreAEOReadiness,
  scoreGEOAuthority, scoreContentCoverage, scoreTechnicalSEO,
  scoreKeywordOpportunity, opportunityScoreValue,
  scoreCompetitorGap, scoreProjectPriority
};
export { gradeFor, weakestComponent, strongestComponent, weightPct } from "./utils";

// =====================================================================
// Back-compat: old `computeProjectScores` shape that the dashboard, project
// detail, comparison view, and report engine were already importing.
// New code should call the typed scorers above instead.
// =====================================================================

export interface Scores {
  overall: number;
  organic: number;
  local: number;
  aeo: number;
  geo: number;
  technical: number;
  content: number;
}

interface LegacyInput {
  keywords: Array<{
    currentRank: number | null; aiPotential: number; priority: string;
    difficulty: number;
  }>;
  aiChecks: Array<{ brandMentioned: boolean; platform: string }>;
  content: Array<{ status: string; pageType: string }>;
  tasks: Array<{ status: string; category: string }>;
  hasGbp: boolean;
}

/**
 * Adapter that converts the legacy call shape into the new typed scorers,
 * then projects them down to the original 6-number {Scores} object.
 *
 * Anything that needs the rich breakdown should call the typed scorers
 * directly (e.g. `scoreSEOHealth({ keywords, content, tasks })`).
 */
export function computeProjectScores(input: LegacyInput): Scores {
  // Re-cast the legacy minimal rows to the rich input types — the missing
  // fields aren't read by the components that contribute to the basic 6
  // scores, so we use sensible defaults.
  const keywords: KwInput[] = input.keywords.map((k, i) => ({
    id: `legacy-${i}`, keyword: "", intent: (k as any).intent ?? "informational",
    searchVolume: (k as any).searchVolume ?? 0,
    difficulty: k.difficulty ?? 0,
    currentRank: k.currentRank, aiPotential: k.aiPotential,
    priority: k.priority, targetUrl: null, contentStatus: "none"
  }));
  const content: ContentInput[] = input.content.map((c, i) => ({
    id: `legacy-${i}`, title: "", pageType: c.pageType,
    status: c.status, primaryKeyword: null
  }));
  const tasks: TaskInput[] = input.tasks.map((t, i) => ({
    id: `legacy-${i}`, category: t.category, status: t.status,
    priority: "medium", dueDate: null, impactScore: 5, effortScore: 5,
    updatedAt: new Date()
  }));
  const aiResults: AIResultInput[] = input.aiChecks.map((r, i) => ({
    id: `legacy-${i}`, testId: "legacy", platform: r.platform,
    brandMentioned: r.brandMentioned, citedUrls: [], competitorsMentioned: [],
    missingEntities: [], checkedAt: new Date()
  }));
  const briefs: BriefInput[] = [];

  const project: Pick<ProjectInput, "domain" | "gbpUrl" | "serviceArea" | "city"> = {
    domain: "", gbpUrl: input.hasGbp ? "https://maps.google.com/?cid=legacy" : null,
    serviceArea: null, city: null
  };

  const organic   = scoreSEOHealth({ keywords, content, tasks }).score;
  const aiVis     = scoreAIVisibility({ project: { domain: "" }, aiResults }).score;
  const local     = scoreLocalSEO({ project: project as any, keywords, content, tasks }).score;
  const aeo       = scoreAEOReadiness({ content, briefs, aiTests: [], aiResults }).score;
  const geo       = scoreGEOAuthority({ project: { domain: "" }, aiResults, tasks }).score;
  const technical = scoreTechnicalSEO({ tasks, briefs }).score;
  const contentS  = scoreContentCoverage({ content, briefs, keywords }).score;

  const overall = Math.round((aiVis + organic + local + aeo + geo + technical + contentS) / 7);
  const clamp = (n: number) => Math.max(0, Math.min(100, n));

  return {
    overall: clamp(overall),
    organic: clamp(organic),
    local: clamp(local),
    aeo: clamp(aeo),
    geo: clamp(geo),
    technical: clamp(technical),
    content: clamp(contentS)
  };
}

// Top-opportunities helper kept for back-compat with the old dashboard.
export function topOpportunities(input: {
  keywords: Array<{ keyword: string; currentRank: number | null; searchVolume: number; difficulty: number; aiPotential: number }>;
  aiChecks: Array<{ prompt: string; brandMentioned: boolean; platform: string }>;
  content: Array<{ title: string; status: string; pageType: string }>;
}): Array<{ title: string; type: string; impact: string }> {
  const ops: Array<{ title: string; type: string; impact: string; score: number }> = [];
  for (const k of input.keywords) {
    if ((k.currentRank ?? 999) > 3 && (k.currentRank ?? 999) <= 20 && k.searchVolume > 100) {
      ops.push({
        title: `Push "${k.keyword}" from rank ${k.currentRank} to top 3`,
        type: "Quick Win", impact: "high",
        score: k.searchVolume - k.difficulty * 5
      });
    }
  }
  for (const a of input.aiChecks.filter((a) => !a.brandMentioned)) {
    ops.push({
      title: `Get cited on ${a.platform} for "${a.prompt.slice(0, 60)}"`,
      type: "AI Visibility", impact: "high", score: 1000
    });
  }
  for (const c of input.content.filter((c) => c.status === "refresh" || c.status === "idea")) {
    ops.push({
      title: `${c.status === "refresh" ? "Refresh" : "Brief"} ${c.pageType}: ${c.title}`,
      type: "Content", impact: "medium", score: 500
    });
  }
  return ops.sort((a, b) => b.score - a.score).slice(0, 5).map(({ score: _s, ...o }) => o);
}
