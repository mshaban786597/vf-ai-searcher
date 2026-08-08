"use server";
import { prisma } from "@/lib/prisma";

export type AutomatedSuggestion = {
  source: "keyword" | "ai_test" | "competitor" | "content";
  sourceId: string;
  sourceLabel: string;
  title: string;
  description: string;
  category: string;
  priority: "low" | "medium" | "high" | "critical";
  impactScore: number;
  effortScore: number;
};

/**
 * Build automated task suggestions for a project by scanning four signal
 * sources:
 *
 *   1. Keywords         — striking-distance + missing-page + low-priority gaps
 *   2. AI visibility    — tests where the brand is missing on a platform
 *   3. Competitor gaps  — opportunities + weaknesses captured on competitor rows
 *   4. Content          — items flagged for refresh / stuck in idea state
 *
 * Pure read action — returns the suggestion list without writing anything.
 * The UI then lets the user pick which suggestions to convert into Task
 * rows via bulkCreateTasks().
 */
export async function getAutomatedSuggestions(projectId: string): Promise<AutomatedSuggestion[]> {
  if (!projectId) return [];

  const [keywords, aiTests, aiResults, content, competitors, existingTasks] = await Promise.all([
    prisma.keyword.findMany({ where: { projectId } }),
    prisma.aIVisibilityTest.findMany({ where: { projectId } }),
    prisma.aIVisibilityResult.findMany({ where: { projectId } }),
    prisma.contentItem.findMany({ where: { projectId } }),
    prisma.competitor.findMany({ where: { projectId } }),
    prisma.task.findMany({ where: { projectId }, select: { title: true } })
  ]);

  // De-dupe: skip suggestions whose title already matches an existing task.
  const existingTitles = new Set(existingTasks.map((t) => t.title.toLowerCase().trim()));

  const out: AutomatedSuggestion[] = [];

  // ---------- 1. Keyword gaps ----------
  for (const k of keywords) {
    // Striking distance: rank 4-20 with meaningful volume
    if (k.currentRank != null && k.currentRank >= 4 && k.currentRank <= 20 && k.searchVolume >= 200) {
      const title = `Push "${k.keyword}" from #${k.currentRank} into top 3`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "keyword", sourceId: k.id, sourceLabel: k.keyword,
        title,
        description: `${k.searchVolume.toLocaleString()}/mo · difficulty ${k.difficulty}. ${k.targetUrl ? `Refresh ${k.targetUrl}.` : "Pick a target page."} Add passage answer above the fold, FAQ schema, internal links from 3 authority pages.`,
        category: "Content", priority: k.currentRank <= 10 ? "high" : "medium",
        impactScore: k.searchVolume >= 2000 ? 9 : 7,
        effortScore: k.currentRank <= 10 ? 4 : 6
      });
    }
    // No page exists for a high-priority keyword
    if (k.contentStatus === "none" && (k.priority === "high" || k.priority === "critical")) {
      const hasPageInPipeline = content.some((c) => c.primaryKeyword?.toLowerCase() === k.keyword.toLowerCase());
      if (hasPageInPipeline) continue;
      const title = `Create a page for "${k.keyword}"`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "keyword", sourceId: k.id, sourceLabel: k.keyword,
        title,
        description: `${k.priority} priority · ${k.searchVolume.toLocaleString()}/mo · intent ${k.intent}. Brief a new ${k.intent === "local" ? "city/service" : k.intent} page; pull entities from top-5 SERPs.`,
        category: "Content",
        priority: k.priority === "critical" ? "critical" : "high",
        impactScore: 8, effortScore: 7
      });
    }
  }

  // ---------- 2. AI visibility gaps ----------
  for (const t of aiTests) {
    const runs = aiResults.filter((r) => r.testId === t.id);
    if (runs.length === 0) continue;
    // Pick the latest result per platform
    const latestPerPlatform = new Map<string, typeof runs[number]>();
    for (const r of runs.sort((a, b) => +new Date(b.checkedAt) - +new Date(a.checkedAt))) {
      if (!latestPerPlatform.has(r.platform)) latestPerPlatform.set(r.platform, r);
    }
    const missingPlatforms = [...latestPerPlatform.values()].filter((r) => !r.brandMentioned);
    if (missingPlatforms.length === 0) continue;
    const platforms = missingPlatforms.map((m) => m.platform).join(" + ");
    const title = `Win AI citation: ${truncate(t.prompt, 50)} (${platforms})`;
    if (existingTitles.has(title.toLowerCase())) continue;
    out.push({
      source: "ai_test", sourceId: t.id, sourceLabel: t.prompt,
      title,
      description: `Brand missing on ${missingPlatforms.length} platform${missingPlatforms.length > 1 ? "s" : ""} for prompt: "${t.prompt}". Publish a passage-optimized page, add FAQPage schema, expose author EEAT, submit to llms.txt + IndexNow.`,
      category: "AEO",
      priority: t.priority as any || "critical",
      impactScore: 9, effortScore: 6
    });
  }

  // ---------- 3. Competitor gaps ----------
  for (const c of competitors) {
    const weaknesses = (c.weaknesses as string[]) ?? [];
    const opportunities = (c.opportunities as string[]) ?? [];
    const aiGaps = (c.aiVisibilityGaps as string[]) ?? [];
    const label = c.name ?? c.domain;

    for (const w of weaknesses.slice(0, 3)) {
      const title = `[vs ${label}] Exploit weakness: ${truncate(w, 60)}`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "competitor", sourceId: c.id, sourceLabel: label,
        title,
        description: `Competitor weakness: "${w}". Ship a specific response — pick a page, set a deadline, assign an owner.`,
        category: "Content", priority: "high",
        impactScore: 7, effortScore: 5
      });
    }
    for (const o of opportunities.slice(0, 3)) {
      const title = `[vs ${label}] Catch up on: ${truncate(o, 60)}`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "competitor", sourceId: c.id, sourceLabel: label,
        title,
        description: `Competitor strength: "${o}". Match or beat — ${guessCategoryForLabel(o)}.`,
        category: guessCategoryFromText(o),
        priority: "medium",
        impactScore: 7, effortScore: 6
      });
    }
    for (const a of aiGaps.slice(0, 2)) {
      const title = `[vs ${label}] AI visibility gap: ${truncate(a, 60)}`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "competitor", sourceId: c.id, sourceLabel: label,
        title,
        description: `${label} (authority ~${c.estimatedAuthority}) dominates AI surfaces: "${a}". Build entity authority + passage pages targeting the same prompts.`,
        category: "AEO", priority: "critical",
        impactScore: 9, effortScore: 7
      });
    }
  }

  // ---------- 4. Content lifecycle ----------
  for (const c of content) {
    if (c.status === "refresh") {
      const title = `Refresh "${c.title}"`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "content", sourceId: c.id, sourceLabel: c.title,
        title,
        description: `Page flagged for refresh. ${c.primaryKeyword ? `Primary keyword: "${c.primaryKeyword}". ` : ""}Audit SERP intent shift, add fresh entities + stats, resubmit via Search Console.`,
        category: "Content", priority: "high",
        impactScore: 8, effortScore: 4
      });
    }
    if (c.status === "idea" && c.primaryKeyword) {
      const title = `Brief: "${c.title}"`;
      if (existingTitles.has(title.toLowerCase())) continue;
      out.push({
        source: "content", sourceId: c.id, sourceLabel: c.title,
        title,
        description: `Move from idea → brief. Run the brief generator, fill SERP intent + entities + FAQs, assign a writer.`,
        category: "Content", priority: "medium",
        impactScore: 6, effortScore: 3
      });
    }
  }

  // Sort by impact desc, then lowest effort wins ties
  return out.sort((a, b) => b.impactScore - a.impactScore || a.effortScore - b.effortScore);
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}
function guessCategoryFromText(s: string): string {
  const t = s.toLowerCase();
  if (/\b(review|gbp|google business|map pack)\b/.test(t)) return "GBP";
  if (/\b(ai|chatgpt|perplexity|gemini|claude|ai overview)\b/.test(t)) return "AEO";
  if (/\b(backlink|domain authority|dr|da)\b/.test(t)) return "Backlinks";
  if (/\b(schema|structured)\b/.test(t)) return "Schema";
  if (/\b(city pag|county|local)\b/.test(t)) return "Local SEO";
  if (/\b(speed|cwv|core web|crawl|index)\b/.test(t)) return "Technical SEO";
  return "Content";
}
function guessCategoryForLabel(s: string): string {
  return "respond with the matching " + guessCategoryFromText(s).toLowerCase() + " play";
}
