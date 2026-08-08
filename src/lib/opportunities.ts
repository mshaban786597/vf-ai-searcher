// Opportunity engine — ranks the most impactful next actions across a project.
// Returns rich items with priority / impact / reason / recommended action.

export type OpportunityPriority = "low" | "medium" | "high" | "critical";
export type OpportunityImpact = "low" | "medium" | "high" | "severe";

export interface Opportunity {
  id: string;
  title: string;
  type: "Quick Win" | "AI Visibility" | "Content" | "Local" | "Technical" | "Refresh";
  priority: OpportunityPriority;
  impact: OpportunityImpact;
  reason: string;
  action: string;
  score: number;             // internal sort key
}

interface KeywordLike {
  id: string;
  keyword: string;
  intent: string;
  searchVolume: number;
  difficulty: number;
  currentRank: number | null;
  priority: string;
  contentStatus: string;
  aiPotential: number;
}

interface AIResultLike {
  id: string;
  platform: string;
  brandMentioned: boolean;
  competitorsMentioned: string[];
  citedUrls: string[];
  missingEntities: string[];
}

interface AITestLike {
  id: string;
  prompt: string;
  platforms: string[];
}

interface ContentLike {
  id: string;
  title: string;
  pageType: string;
  status: string;
  primaryKeyword: string | null;
}

interface CompetitorLike {
  id: string;
  domain: string;
  estimatedAuthority: number;
  aiVisibilityGaps: string[];
}

export function buildOpportunities(input: {
  domain: string;
  keywords: KeywordLike[];
  aiTests: AITestLike[];
  aiResults: AIResultLike[];
  content: ContentLike[];
  competitors: CompetitorLike[];
  hasGbp: boolean;
}): Opportunity[] {
  const ops: Opportunity[] = [];
  const cleanDomain = input.domain.replace(/^https?:\/\//, "").replace(/\/$/, "");

  // 1) Striking-distance keywords (rank 4-20 with meaningful volume)
  for (const k of input.keywords) {
    const rank = k.currentRank;
    if (rank == null || rank < 4 || rank > 20 || k.searchVolume < 100) continue;
    const impact: OpportunityImpact = k.searchVolume >= 5000 ? "severe" : k.searchVolume >= 1000 ? "high" : "medium";
    const priority: OpportunityPriority = rank <= 10 ? "high" : "medium";
    ops.push({
      id: `kw-${k.id}`,
      title: `Push "${k.keyword}" from #${rank} into the top 3`,
      type: "Quick Win",
      priority,
      impact,
      reason: `Already on page 1-2 (#${rank}) with ~${k.searchVolume.toLocaleString()}/mo demand. Difficulty ${k.difficulty}/100. ${k.contentStatus === "published" ? "Page exists" : "Page is " + k.contentStatus}.`,
      action: rank <= 10
        ? `Refresh the target page: tighten H1 + add a passage answer above the fold, add 4-6 entity-rich subsections, internal-link from 3 high-authority pages.`
        : `Rebuild the page around the search intent: outline pulled from top-3 SERPs, add FAQ schema, target ${Math.max(1500, k.searchVolume > 2000 ? 2200 : 1500)} words.`,
      score: k.searchVolume * (rank <= 10 ? 1.5 : 1) - k.difficulty * 8
    });
  }

  // 2) AI visibility gaps (brand missing on a test for a tracked platform)
  const platformsByTest = new Map<string, Set<string>>();
  for (const r of input.aiResults) {
    const set = platformsByTest.get(r.id.slice(0)) ?? new Set();
    set.add(r.platform);
    platformsByTest.set(r.id, set);
  }
  for (const t of input.aiTests) {
    const runs = input.aiResults.filter((r) => (r as any).testId === t.id || true);
    const missingPlatforms = t.platforms.filter((p) => {
      const lastForPlatform = input.aiResults.find((r) => (r as any).testId === t.id && r.platform === p);
      return lastForPlatform && !lastForPlatform.brandMentioned;
    });
    if (missingPlatforms.length === 0) continue;
    const competitorHits = runs.flatMap((r) => r.competitorsMentioned).filter(Boolean);
    const topCompetitor = mode(competitorHits);
    ops.push({
      id: `ai-${t.id}`,
      title: `Get cited on ${missingPlatforms.map(prettyPlatform).join(" + ")} for "${truncate(t.prompt, 60)}"`,
      type: "AI Visibility",
      priority: "critical",
      impact: "severe",
      reason: topCompetitor
        ? `Brand is missing on ${missingPlatforms.length} platform${missingPlatforms.length > 1 ? "s" : ""}. ${topCompetitor} is cited instead.`
        : `Brand is missing on ${missingPlatforms.length} tracked platform${missingPlatforms.length > 1 ? "s" : ""}.`,
      action: `Publish (or refresh) a passage-optimized page that directly answers this prompt — open with a single-paragraph answer, add a "Quick Facts" table, expose author EEAT, add FAQPage schema. Add the page URL to robots/llms.txt allowlist.`,
      score: 1000 * missingPlatforms.length
    });
  }

  // 3) Source presence gap (brand's domain never cited in AI results)
  const citedDomains = new Set(input.aiResults.flatMap((r) => r.citedUrls.map(rootOf)));
  if (citedDomains.size > 0 && !citedDomains.has(cleanDomain)) {
    ops.push({
      id: "ai-source",
      title: `${cleanDomain} is not cited in any AI run yet`,
      type: "AI Visibility",
      priority: "high",
      impact: "high",
      reason: `AI surfaces returned answers but cited only ${citedDomains.size} other domain${citedDomains.size > 1 ? "s" : ""}. Brand has zero AI source presence.`,
      action: `Identify the 3 highest-intent prompts above and rewrite the matching pages in citable passage form. Add Article + Organization schema with sameAs links. Submit to llms.txt and IndexNow.`,
      score: 850
    });
  }

  // 4) Content refresh candidates
  for (const c of input.content.filter((x) => x.status === "refresh")) {
    ops.push({
      id: `cnt-refresh-${c.id}`,
      title: `Refresh "${c.title}"`,
      type: "Refresh",
      priority: "high",
      impact: "high",
      reason: `Page is flagged for refresh. ${c.primaryKeyword ? `Primary keyword: "${c.primaryKeyword}". ` : ""}Stale content loses both organic and AI citations.`,
      action: `Audit SERP intent shift, add 2-3 new entity passages, refresh stats/dates, add internal links from 3 newer pages, then resubmit via Search Console.`,
      score: 600
    });
  }

  // 5) Missing pages for high-priority keywords
  for (const k of input.keywords.filter((x) => x.contentStatus === "none" && (x.priority === "high" || x.priority === "critical"))) {
    const titled = capitalize(k.keyword);
    const matches = input.content.some((c) => c.primaryKeyword?.toLowerCase() === k.keyword.toLowerCase());
    if (matches) continue;
    ops.push({
      id: `cnt-missing-${k.id}`,
      title: `Create a page for "${k.keyword}"`,
      type: "Content",
      priority: k.priority as OpportunityPriority,
      impact: k.searchVolume >= 1000 ? "high" : "medium",
      reason: `${k.priority === "critical" ? "Critical-priority" : "High-priority"} keyword with ${k.searchVolume.toLocaleString()}/mo demand has no matching page in the pipeline.`,
      action: `Brief a new ${k.intent === "local" ? "city/service" : k.intent} page targeting "${titled}". Pull entities from top-5 SERPs, plan FAQs from People-Also-Ask, schema = ${k.intent === "local" ? "LocalBusiness" : "Article"}.`,
      score: 500 + k.searchVolume * 0.05
    });
  }

  // 6) Local: GBP not linked
  if (!input.hasGbp) {
    ops.push({
      id: "local-gbp",
      title: "Connect Google Business Profile",
      type: "Local",
      priority: "high",
      impact: "high",
      reason: "Project has no GBP linked. Local pack visibility, review velocity, and Maps citations are unattributable.",
      action: "Link GBP in Project settings, verify NAP across the 8 core citations, push the next 12 missing services into the profile.",
      score: 450
    });
  }

  // 7) Stronger competitors with AI visibility gaps we can target
  const strongCompetitor = input.competitors
    .filter((c) => c.aiVisibilityGaps.length > 0)
    .sort((a, b) => b.estimatedAuthority - a.estimatedAuthority)[0];
  if (strongCompetitor) {
    ops.push({
      id: `comp-${strongCompetitor.id}`,
      title: `Out-rank ${strongCompetitor.domain} on AI surfaces`,
      type: "AI Visibility",
      priority: "high",
      impact: "high",
      reason: `${strongCompetitor.domain} (authority ~${strongCompetitor.estimatedAuthority}) dominates AI citations. Known gap: ${strongCompetitor.aiVisibilityGaps[0]}.`,
      action: `Publish a side-by-side comparison page, a "best of 2026" hub, and a methodology/criteria post. Schema = Article + ItemList. Pursue 3 high-trust backlinks pointing at the new hub.`,
      score: 420
    });
  }

  return ops.sort((a, b) => b.score - a.score).slice(0, 5);
}

function rootOf(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
}
function mode(arr: string[]): string | null {
  if (arr.length === 0) return null;
  const counts = new Map<string, number>();
  for (const a of arr) counts.set(a, (counts.get(a) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}
function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
function prettyPlatform(p: string): string {
  return ({ chatgpt: "ChatGPT", perplexity: "Perplexity", gemini: "Gemini", claude: "Claude", ai_overview: "AI Overview" } as Record<string, string>)[p] ?? p;
}
function capitalize(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}
