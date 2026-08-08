// =====================================================================
// AI Answer Analyzer
// ---------------------------------------------------------------------
// Given a raw AI surface answer (pasted from ChatGPT, Perplexity, etc.)
// and the brand/competitor/entity context, returns a structured analysis:
//
//   · brandMentioned        – does the brand appear at all?
//   · position              – list position when the answer is a ranked list
//   · competitorsMentioned  – known competitors that show up
//   · citedUrls             – every URL/domain referenced
//   · sentiment             – tone *toward the brand*
//   · missingEntities       – context entities (services, city, certs) absent
//   · actions               – concrete optimization suggestions
//
// The engine works in two modes:
//
//   1. Heuristic   – always available, no external API needed.
//                    This is what powers the "manual mode" the user can rely
//                    on today.
//
//   2. LLM provider – OpenAI / Anthropic / Gemini.
//                     Auto-enabled when the matching API key is present in
//                     the environment. Falls back to heuristic on failure.
// =====================================================================

import "server-only";

export type Sentiment = "positive" | "neutral" | "negative" | "none";

export interface AnalyzerInput {
  text: string;
  brandName: string;
  brandDomain: string;
  knownCompetitors: Array<{ domain: string; name?: string | null }>;
  // Entities the brand should *want* to be associated with on this answer
  // (services, city, service area, certifications). The analyzer flags any
  // of these that are missing from the answer.
  contextEntities?: string[];
  platform?: string;
}

export interface AnalyzerResult {
  brandMentioned: boolean;
  position: number | null;
  competitorsMentioned: string[];
  citedUrls: string[];
  sentiment: Sentiment;
  missingEntities: string[];
  actions: string[];
  /** Which engine produced the result. Useful for badges in the UI. */
  engine: "heuristic" | "openai" | "anthropic" | "gemini" | "deepseek";
}

// ---------------------------------------------------------------------
// Provider interface
// ---------------------------------------------------------------------
interface AnalyzerProvider {
  name: AnalyzerResult["engine"];
  available(): boolean;
  analyze(input: AnalyzerInput): Promise<AnalyzerResult>;
}

const URL_REGEX = /\b(?:https?:\/\/)?(?:www\.)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+)(\/[^\s"')<>]*)?/gi;

// ---------------------------------------------------------------------
// 1. Heuristic provider — always available
// ---------------------------------------------------------------------
const heuristicProvider: AnalyzerProvider = {
  name: "heuristic",
  available: () => true,
  async analyze(input) {
    return analyzeHeuristic(input);
  }
};

export function analyzeHeuristic(input: AnalyzerInput): AnalyzerResult {
  const text = input.text ?? "";
  const lower = text.toLowerCase();

  const cleanDomain = input.brandDomain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "").toLowerCase();
  const brandTerms = [input.brandName, cleanDomain].filter(Boolean).map((s) => s.toLowerCase());

  // ----- Brand mention -----
  const brandMentioned = brandTerms.some((t) => lower.includes(t));

  // ----- Cited URLs -----
  const citedUrls = extractUrls(text);

  // ----- Competitor mentions -----
  const competitorsMentioned: string[] = [];
  for (const c of input.knownCompetitors) {
    const candidates = [c.domain, c.name].filter(Boolean) as string[];
    if (candidates.some((cand) => lower.includes(cand.toLowerCase()))) {
      competitorsMentioned.push(c.name ?? c.domain);
    }
  }

  // ----- Position in a ranked list -----
  const position = findListPosition(text, brandTerms);

  // ----- Sentiment toward the brand -----
  const sentiment = brandMentioned ? findSentimentNearBrand(text, brandTerms) : "none";

  // ----- Missing entities -----
  const missingEntities: string[] = [];
  for (const e of input.contextEntities ?? []) {
    const needle = e.trim().toLowerCase();
    if (!needle) continue;
    if (!lower.includes(needle)) missingEntities.push(e);
  }

  // ----- Recommended actions -----
  const actions: string[] = [];
  if (!brandMentioned) {
    actions.push(
      competitorsMentioned.length > 0
        ? `Publish a passage-optimized answer page that out-positions ${competitorsMentioned.slice(0, 2).join(", ")}.`
        : `Publish a passage-optimized page that directly answers this prompt — single-paragraph TL;DR up top, then FAQs and citations.`
    );
  } else if (position != null && position > 3) {
    actions.push(`Move brand from list position #${position} into the top 3 — tighten passage answer + add stronger trust signals (license, ratings, year founded).`);
  }
  if (brandMentioned && !cited(citedUrls, cleanDomain)) {
    actions.push(`Get the brand's own domain into the answer's source list. Add Article + Organization schema and submit the URL to llms.txt + IndexNow.`);
  }
  if (missingEntities.length > 0) {
    actions.push(`Add these missing entities to the target page: ${missingEntities.slice(0, 5).join(", ")}.`);
  }
  if (competitorsMentioned.length > 0 && brandMentioned) {
    actions.push(`Side-by-side: publish a "${input.brandName} vs ${competitorsMentioned[0]}" comparison page to capture defensive intent.`);
  }
  if (sentiment === "negative") {
    actions.push(`Negative sentiment detected — review the answer for reputation triggers and address them on-site (case studies, response page, schema reviews).`);
  }
  if (actions.length === 0) {
    actions.push(`Maintain — re-run this test on the same cadence to monitor regressions.`);
  }

  return {
    brandMentioned, position, competitorsMentioned, citedUrls,
    sentiment, missingEntities, actions,
    engine: "heuristic"
  };
}

function extractUrls(text: string): string[] {
  const out = new Set<string>();
  URL_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = URL_REGEX.exec(text)) !== null) {
    const host = m[1].toLowerCase();
    const path = (m[2] ?? "").replace(/[.,;:!?)\]}>"']+$/, "");
    // Skip obvious noise (numbers like "1.5", "v2.0").
    if (!host.includes(".") || /^\d+(\.\d+)+$/.test(host)) continue;
    out.add(host + path);
  }
  return [...out].slice(0, 20);
}

function findListPosition(text: string, brandTerms: string[]): number | null {
  const lower = text.toLowerCase();
  const lines = text.split(/\r?\n/);
  let pos = 0;
  for (const line of lines) {
    if (/^\s*(\d+[.):\-]|[-*•])\s+/.test(line)) {
      pos++;
      const ll = line.toLowerCase();
      if (brandTerms.some((t) => ll.includes(t))) return pos;
    }
  }
  if (pos > 0) return null;          // there was a list but no match

  // No list detected — try counting competitor mentions before brand to
  // estimate position in a prose answer.
  for (const t of brandTerms) {
    const at = lower.indexOf(t);
    if (at === -1) continue;
    const before = lower.slice(0, at);
    const candidateCount = (before.match(/\b[A-Z][a-zA-Z0-9&'\-]+(?:\s+[A-Z][a-zA-Z0-9&'\-]+)*/g) || []).length;
    if (candidateCount > 0) return Math.min(10, candidateCount + 1);
    return null;
  }
  return null;
}

function findSentimentNearBrand(text: string, brandTerms: string[]): Sentiment {
  const positive = ["best", "top", "leading", "recommended", "trusted", "premier", "excellent",
    "highly rated", "popular", "favorite", "expert", "preferred", "reliable", "professional",
    "great", "outstanding", "reputable", "award-winning"];
  const negative = ["avoid", "poor", "complaint", "lawsuit", "problem", "issue", "bad",
    "terrible", "unreliable", "scam", "warning", "fraud", "disappointing"];

  // Look in a ±200-char window around each brand mention.
  const lower = text.toLowerCase();
  let pos = 0, neg = 0;
  for (const t of brandTerms) {
    let from = 0;
    while (true) {
      const at = lower.indexOf(t, from);
      if (at === -1) break;
      const slice = lower.slice(Math.max(0, at - 200), at + t.length + 200);
      for (const p of positive) if (slice.includes(p)) pos++;
      for (const n of negative) if (slice.includes(n)) neg++;
      from = at + t.length;
    }
  }
  if (pos === 0 && neg === 0) return "neutral";
  if (pos > neg * 2) return "positive";
  if (neg > pos * 2) return "negative";
  return "neutral";
}

function cited(urls: string[], domain: string): boolean {
  return urls.some((u) => u.toLowerCase().includes(domain));
}

// ---------------------------------------------------------------------
// 2. LLM providers (placeholders — wired structurally; activated by env)
// ---------------------------------------------------------------------
const openaiProvider: AnalyzerProvider = {
  name: "openai",
  available: () => !!process.env.OPENAI_API_KEY,
  async analyze(_input) {
    // Placeholder: when wired, send a structured-output request to GPT-4.x
    // with the same schema as AnalyzerResult. For now, fall back.
    throw new Error("OpenAI provider not wired in this build. Set OPENAI_API_KEY and implement.");
  }
};

const anthropicProvider: AnalyzerProvider = {
  name: "anthropic",
  available: () => !!process.env.ANTHROPIC_API_KEY,
  async analyze(_input) {
    throw new Error("Anthropic provider not wired in this build. Set ANTHROPIC_API_KEY and implement.");
  }
};

const geminiProvider: AnalyzerProvider = {
  name: "gemini",
  available: () => !!process.env.GEMINI_API_KEY,
  async analyze(_input) {
    throw new Error("Gemini provider not wired in this build. Set GEMINI_API_KEY and implement.");
  }
};

const deepseekProvider: AnalyzerProvider = {
  name: "deepseek",
  available: () => !!process.env.DEEPSEEK_API_KEY,
  async analyze(_input) {
    throw new Error("DeepSeek provider not wired in this build. Set DEEPSEEK_API_KEY and implement.");
  }
};

const ALL_PROVIDERS: AnalyzerProvider[] = [
  openaiProvider,
  anthropicProvider,
  geminiProvider,
  deepseekProvider,
  heuristicProvider     // always last — guaranteed fallback
];

// ---------------------------------------------------------------------
// Public entry point — picks the first available provider, falls back
// to heuristic on any failure.
// ---------------------------------------------------------------------
export async function analyzeAiAnswer(input: AnalyzerInput): Promise<AnalyzerResult> {
  for (const p of ALL_PROVIDERS) {
    if (!p.available()) continue;
    try {
      return await p.analyze(input);
    } catch (err) {
      console.error(`[ai-analyzer] ${p.name} failed:`, err);
      // Continue to the next provider (heuristic is last and always available).
    }
  }
  // Should never reach here because heuristic is always available, but be safe.
  return analyzeHeuristic(input);
}

export function listProviders(): { name: string; available: boolean }[] {
  return ALL_PROVIDERS.map((p) => ({ name: p.name, available: p.available() }));
}
