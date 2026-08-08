"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getIdentity } from "@/lib/identity";
import { logActivity } from "@/lib/activity";

// =====================================================================
// Gap Finder
// ---------------------------------------------------------------------
// Takes free-text competitor strengths and weaknesses, splits them into
// lines, runs each line through a heuristic mapper that classifies the
// signal into (category, priority, recommended action) and writes a real
// Task row for each — linked to the competitor's project.
// =====================================================================

export type GapKind = "strength" | "weakness";

interface ParsedGap {
  source: string;
  kind: GapKind;
  category: string;       // matches Task.category enum in schema
  priority: string;       // low | medium | high | critical
  taskTitle: string;
  taskDescription: string;
}

// Rule = matcher + how it becomes a task. First match wins per line.
const RULES: Array<{
  re: RegExp;
  category: string;
  priority: string;
  buildStrength: (s: string, source: string) => { title: string; description: string };
  buildWeakness?: (s: string, source: string) => { title: string; description: string };
}> = [
  {
    // City pages
    re: /\b(city pages?|city-level|town pages?|local landing pages?)\b/i,
    category: "Content", priority: "high",
    buildStrength: (_, s) => ({
      title: "Build a city-page portfolio to match the competitor",
      description: `Competitor signal: "${s}". Plan and publish city pages for every primary service-area city. Each page: LocalBusiness schema, neighborhood list, named local proof, internal links from county hub.`
    }),
    buildWeakness: (_, s) => ({
      title: "Capitalize on competitor's city-page gap",
      description: `Competitor weakness: "${s}". Ship city pages they're missing before they notice. Target their highest-value city first.`
    })
  },
  {
    // GBP reviews
    re: /\b(reviews?|ratings?|stars?|testimonials?)\b/i,
    category: "GBP", priority: "high",
    buildStrength: (_, s) => ({
      title: "Run a GBP review campaign",
      description: `Competitor signal: "${s}". Launch a 60-day review push: post-job SMS templates, QR cards at site, review-request email sequence. Goal: +1 review/week, 4.8★ minimum.`
    }),
    buildWeakness: (_, s) => ({
      title: "Out-review the competitor publicly",
      description: `Competitor weakness: "${s}". Highlight your higher rating in ad copy, GBP posts, and on-site widgets. Push for the next 30 reviews to widen the gap.`
    })
  },
  {
    // AI citations / answer engines
    re: /\b(ai overview|chatgpt|perplexity|gemini|claude|ai answer|ai citation|ai cited|answer engine|generative)\b/i,
    category: "AEO", priority: "critical",
    buildStrength: (_, s) => ({
      title: "Build entity authority + passage pages to win AI citations",
      description: `Competitor signal: "${s}". Convert top money pages to passage form, add FAQPage schema, publish a llms.txt allowlist, submit URLs via IndexNow, and pursue 5 brand-mention placements on .edu/.gov-adjacent sources.`
    })
  },
  {
    // Backlinks / authority
    re: /\b(backlinks?|domain authority|DR\b|DA\b|referring domains?|inbound links?|link profile)\b/i,
    category: "Backlinks", priority: "high",
    buildStrength: (_, s) => ({
      title: "Pursue 10 high-trust backlinks",
      description: `Competitor signal: "${s}". Digital-PR pitch (1 angle/month), 5 niche edits, 3 local sponsorships, 1 podcast appearance. Track on a placement tracker.`
    })
  },
  {
    // Schema / structured data
    re: /\b(schema|structured data|JSON-?LD|rich result)\b/i,
    category: "Schema", priority: "medium",
    buildStrength: (_, s) => ({
      title: "Audit + ship schema across money pages",
      description: `Competitor signal: "${s}". Cover Service, FAQPage, LocalBusiness, Article, Review, Breadcrumb. Validate every page in Rich Results Test.`
    })
  },
  {
    // Content depth
    re: /\b(content depth|long(er)? content|word count|comprehensive|thorough)\b/i,
    category: "Content", priority: "high",
    buildStrength: (_, s) => ({
      title: "Expand priority pages to match competitor depth",
      description: `Competitor signal: "${s}". Audit top 10 pages, add missing entity sections, FAQs, and citations. Target 1,500-2,200 words depending on intent.`
    })
  },
  {
    // GBP / Google Business Profile
    re: /\b(gbp|google business profile|map pack|google maps?)\b/i,
    category: "GBP", priority: "high",
    buildStrength: (_, s) => ({
      title: "Full GBP optimization sprint",
      description: `Competitor signal: "${s}". Complete every GBP field, add all services, weekly Google Posts, populate Q&A with seeded questions, refresh photos monthly.`
    })
  },
  {
    // Technical SEO
    re: /\b(technical seo|page speed|core web vitals|cwv|crawl|indexation|sitemap|robots)\b/i,
    category: "Technical SEO", priority: "medium",
    buildStrength: (_, s) => ({
      title: "Fix Core Web Vitals + crawl issues",
      description: `Competitor signal: "${s}". Audit LCP / INP / CLS, fix top offenders, ship clean sitemap, add proper canonical + robots, submit via Search Console.`
    })
  },
  {
    // Comparison / alternatives
    re: /\b(comparison|alternatives?|vs\b|versus)\b/i,
    category: "Content", priority: "medium",
    buildStrength: (_, s) => ({
      title: "Publish comparison + alternatives pages",
      description: `Competitor signal: "${s}". One vs-page per top competitor, one alternatives hub. Honest tables, real screenshots, schema=Article+ItemList.`
    })
  },
  {
    // County pages
    re: /\b(county|metro area|broader area|region)\b/i,
    category: "Content", priority: "medium",
    buildStrength: (_, s) => ({
      title: "Add county-level coverage pages",
      description: `Competitor signal: "${s}". One county page per primary service area. Link out to every city page below it. Local schema + neighborhood lists.`
    })
  },
  {
    // FAQ hub
    re: /\b(faq|frequently asked|q\s*&\s*a)\b/i,
    category: "Content", priority: "medium",
    buildStrength: (_, s) => ({
      title: "Ship an FAQ hub with FAQPage schema",
      description: `Competitor signal: "${s}". Group by topic, single-sentence direct answers, FAQPage schema mandatory. High AI-citation potential.`
    })
  },
  {
    // NAP / citations
    re: /\b(citations?|nap|directory listings?|yelp|bbb)\b/i,
    category: "Local SEO", priority: "medium",
    buildStrength: (_, s) => ({
      title: "Build / clean NAP citations across top 30 directories",
      description: `Competitor signal: "${s}". Audit NAP for consistency, fix conflicts, build missing listings (Yelp, BBB, Apple, Bing, industry-specific).`
    })
  },
  {
    // Images / visuals
    re: /\b(images?|alt text|visual|photo)\b/i,
    category: "Technical SEO", priority: "low",
    buildStrength: (_, s) => ({
      title: "Audit images + add alt text + WebP/AVIF + CLS reservations",
      description: `Competitor signal: "${s}". Compress + convert all hero/blog images. Add descriptive alts. Reserve aspect-ratio boxes to prevent CLS.`
    })
  },
  {
    // Video
    re: /\b(videos?|youtube|short-form)\b/i,
    category: "Content", priority: "low",
    buildStrength: (_, s) => ({
      title: "Add video content + embed VideoObject schema",
      description: `Competitor signal: "${s}". 1 explainer + 1 testimonial + 1 process video per service page. Embed with VideoObject schema for video carousels.`
    })
  }
];

function classify(line: string, kind: GapKind): ParsedGap {
  const text = line.trim();
  for (const rule of RULES) {
    if (rule.re.test(text)) {
      const built = kind === "weakness" && rule.buildWeakness
        ? rule.buildWeakness(text, text)
        : rule.buildStrength(text, text);
      return {
        source: text, kind,
        category: rule.category, priority: rule.priority,
        taskTitle: built.title, taskDescription: built.description
      };
    }
  }
  // Fallback for unmapped signals
  return {
    source: text, kind,
    category: "Content", priority: "medium",
    taskTitle: kind === "strength"
      ? `Address competitor strength: ${truncate(text, 60)}`
      : `Exploit competitor weakness: ${truncate(text, 60)}`,
    taskDescription: `Competitor ${kind}: "${text}". Plan a specific response: pick a page, set a deadline, assign an owner.`
  };
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

/** Parse without committing — used by the UI preview. */
export async function previewGaps(input: { strengths: string; weaknesses: string }): Promise<ParsedGap[]> {
  const parsed: ParsedGap[] = [];
  for (const line of input.strengths.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    parsed.push(classify(line, "strength"));
  }
  for (const line of input.weaknesses.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    parsed.push(classify(line, "weakness"));
  }
  return parsed;
}

/**
 * Run the full Gap Finder pipeline:
 *  1. Parse strengths + weaknesses into ParsedGap[]
 *  2. Save them onto the competitor row (so they show up on the detail page)
 *  3. Create one Task row per parsed gap, linked to the project
 */
export async function runGapFinder(input: {
  competitorId: string;
  strengths: string;
  weaknesses: string;
}): Promise<{ tasksCreated: number; gaps: ParsedGap[] }> {
  const { userId, agencyId } = await getIdentity();

  const competitor = await prisma.competitor.findUnique({
    where: { id: input.competitorId },
    select: { id: true, projectId: true, name: true, domain: true, weaknesses: true, opportunities: true }
  });
  if (!competitor) throw new Error("Competitor not found");

  const gaps = await previewGaps(input);
  if (gaps.length === 0) return { tasksCreated: 0, gaps };

  // Merge strengths → opportunities (things WE should do because they do them well)
  // and weaknesses stay as weaknesses (things WE can exploit).
  const newStrengthSources = gaps.filter((g) => g.kind === "strength").map((g) => g.source);
  const newWeaknessSources = gaps.filter((g) => g.kind === "weakness").map((g) => g.source);

  const existingOpportunities = (competitor.opportunities as string[]) ?? [];
  const existingWeaknesses    = (competitor.weaknesses as string[]) ?? [];

  // Names for the task title prefix
  const compLabel = competitor.name ?? competitor.domain;

  await prisma.$transaction(async (tx) => {
    await tx.competitor.update({
      where: { id: competitor.id },
      data: {
        opportunities: uniq([...existingOpportunities, ...newStrengthSources]),
        weaknesses:    uniq([...existingWeaknesses,    ...newWeaknessSources])
      }
    });
    await tx.task.createMany({
      data: gaps.map((g) => ({
        agencyId,
        projectId: competitor.projectId,
        title: `[vs ${compLabel}] ${g.taskTitle}`,
        description: g.taskDescription,
        category: g.category as any,
        priority: g.priority as any,
        status: "backlog"
      }))
    });
  });

  await logActivity({
    agencyId, projectId: competitor.projectId, userId,
    entityType: "competitor", entityId: competitor.id, action: "updated",
    changes: { gapFinder: true, tasksCreated: gaps.length }
  });

  revalidatePath(`/competitors/${competitor.id}`);
  revalidatePath("/tasks");
  revalidatePath("/competitors");

  return { tasksCreated: gaps.length, gaps };
}

function uniq(arr: string[]): string[] { return [...new Set(arr.map((s) => s.trim()).filter(Boolean))]; }
