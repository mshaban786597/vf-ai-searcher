// =====================================================================
// Content Brief Generator
// ---------------------------------------------------------------------
// Given a content item + its project context, produces a fully
// structured brief tuned for SEO, AEO, GEO, and Local SEO.
//
// Works in two modes (same pattern as the AI Visibility analyzer):
//
//   1. Heuristic (default) — page-type-aware templates that produce a
//      complete, production-grade brief from project + item data. Always
//      available, no API key required.
//
//   2. LLM provider — OpenAI / Anthropic / Gemini. Enabled when the
//      matching API key is present in the environment. Falls back to
//      heuristic on failure.
// =====================================================================

import "server-only";

export type PageType = "homepage" | "service" | "city" | "county" | "blog" | "faq" | "comparison";

export interface GeneratorInput {
  // Project context
  businessName: string;
  domain: string;
  industry: string | null;
  city: string | null;
  state: string | null;
  country: string;
  serviceArea: string | null;
  mainServices: string[];
  competitors: string[];

  // Content item
  pageTitle: string;
  pageType: PageType;
  primaryKeyword: string | null;
  targetUrl: string | null;
  targetLocation: string | null;

  // Optional pre-existing brief fields (used as seed values)
  secondaryKeywords?: string[];
}

export interface GeneratedBrief {
  seoTitle: string;
  metaDescription: string;
  h1: string;
  outline: string[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  entities: string[];
  faqs: string[];
  internalLinks: string[];
  schemaType: string;
  targetWords: number;
  eeatNotes: string;
  aiAngle: string;
  serpIntent: string;
  localTrustSignals: string[];
  aiVisibilityQuestions: string[];
  topicalCluster: string;
  conversionCta: string;
  engine: "heuristic" | "openai" | "anthropic" | "gemini" | "deepseek";
}

// ---------------------------------------------------------------------
// Provider interface
// ---------------------------------------------------------------------
interface Provider {
  name: GeneratedBrief["engine"];
  available(): boolean;
  generate(input: GeneratorInput): Promise<GeneratedBrief>;
}

const heuristic: Provider = {
  name: "heuristic",
  available: () => true,
  async generate(input) {
    return generateHeuristic(input);
  }
};

const openai: Provider = {
  name: "openai",
  available: () => !!process.env.OPENAI_API_KEY,
  async generate(_input) {
    throw new Error("OpenAI brief generator not wired in this build.");
  }
};
const anthropic: Provider = {
  name: "anthropic",
  available: () => !!process.env.ANTHROPIC_API_KEY,
  async generate(_input) {
    throw new Error("Anthropic brief generator not wired in this build.");
  }
};
const gemini: Provider = {
  name: "gemini",
  available: () => !!process.env.GEMINI_API_KEY,
  async generate(_input) {
    throw new Error("Gemini brief generator not wired in this build.");
  }
};
const deepseek: Provider = {
  name: "deepseek",
  available: () => !!process.env.DEEPSEEK_API_KEY,
  async generate(_input) {
    throw new Error("DeepSeek brief generator not wired in this build.");
  }
};

const PROVIDERS: Provider[] = [openai, anthropic, gemini, deepseek, heuristic];

export async function generateBrief(input: GeneratorInput): Promise<GeneratedBrief> {
  for (const p of PROVIDERS) {
    if (!p.available()) continue;
    try {
      return await p.generate(input);
    } catch (err) {
      console.error(`[brief-generator] ${p.name} failed:`, err);
    }
  }
  return generateHeuristic(input);
}

export function listGeneratorProviders() {
  return PROVIDERS.map((p) => ({ name: p.name, available: p.available() }));
}

// =====================================================================
// Heuristic engine
// =====================================================================

const TARGET_WORDS: Record<PageType, number> = {
  homepage: 1100,
  service: 1600,
  city: 1400,
  county: 1500,
  blog: 1800,
  comparison: 2400,
  faq: 1200
};

const SCHEMA_TYPES: Record<PageType, string> = {
  homepage: "Organization",
  service: "Service",
  city: "LocalBusiness",
  county: "LocalBusiness",
  blog: "Article",
  comparison: "Article",   // Article + ItemList works well
  faq: "FAQPage"
};

const SERP_INTENT: Record<PageType, string> = {
  homepage: "navigational — branded, plus trust-building proof for first-time visitors",
  service: "commercial — buyer-intent searcher comparing service providers",
  city: "local — searcher wants a nearby provider that serves their city",
  county: "local — broader area searcher who'll filter by neighborhood",
  blog: "informational — researcher who may convert later via internal link",
  comparison: "commercial — high-intent shopper choosing between two known options",
  faq: "informational — quick-answer seeker; high AI-citation potential"
};

export function generateHeuristic(input: GeneratorInput): GeneratedBrief {
  const business = input.businessName;
  const cityState = [input.city, input.state].filter(Boolean).join(", ") || input.country;
  const where = input.targetLocation || cityState;
  const primary = (input.primaryKeyword || input.pageTitle).trim();
  const services = input.mainServices.filter(Boolean);

  // ---------- SEO essentials ----------
  const seoTitle = trim(
    `${input.pageTitle} | ${business}${where && !input.pageTitle.toLowerCase().includes(where.toLowerCase()) ? ` · ${where}` : ""}`,
    60
  );
  const metaDescription = trim(
    metaForType(input.pageType, { primary, business, where, services }),
    158
  );
  const h1 = input.pageTitle;

  // ---------- Outline (H2/H3 list) ----------
  const outline = outlineForType(input.pageType, { primary, business, where, services });

  // ---------- Secondary keywords ----------
  const secondaryKeywords = uniq([
    ...(input.secondaryKeywords ?? []),
    ...secondaryForType(input.pageType, { primary, where, services })
  ]).filter((k) => k.toLowerCase() !== primary.toLowerCase()).slice(0, 8);

  // ---------- Entities ----------
  const entities = uniq([
    business,
    ...services,
    ...(input.city ? [input.city] : []),
    ...(input.state ? [input.state] : []),
    ...(input.serviceArea ? input.serviceArea.split(/[,\n]/).map((s) => s.trim()) : []),
    ...(input.industry ? [input.industry] : [])
  ]).filter(Boolean).slice(0, 12);

  // ---------- FAQs ----------
  const faqs = faqsForType(input.pageType, { primary, business, where, services });

  // ---------- Internal links ----------
  const internalLinks = internalLinksForType(input.pageType, { services, city: input.city });

  // ---------- Schema + target words ----------
  const schemaType = SCHEMA_TYPES[input.pageType];
  const targetWords = TARGET_WORDS[input.pageType];

  // ---------- EEAT notes ----------
  const eeatNotes = eeatForIndustry(input.industry, input.pageType);

  // ---------- AI angle ----------
  const aiAngle = aiAngleForType(input.pageType, { primary, where });

  // ---------- SERP intent ----------
  const serpIntent = SERP_INTENT[input.pageType];

  // ---------- Local trust signals ----------
  const localTrustSignals = localSignalsForIndustry(input.industry, input.pageType);

  // ---------- AI visibility questions ----------
  const aiVisibilityQuestions = aiQuestionsForType(input.pageType, { primary, business, where, services });

  // ---------- Topical cluster ----------
  const topicalCluster = topicalCluster_(primary, input.pageType);

  // ---------- Conversion CTA ----------
  const conversionCta = ctaForType(input.pageType, { business, where });

  return {
    seoTitle, metaDescription, h1, outline,
    primaryKeyword: primary, secondaryKeywords, entities, faqs, internalLinks,
    schemaType, targetWords, eeatNotes, aiAngle, serpIntent,
    localTrustSignals, aiVisibilityQuestions, topicalCluster, conversionCta,
    engine: "heuristic"
  };
}

// ---------- helpers ----------

type Ctx = { primary: string; business: string; where: string; services: string[] };

function trim(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + "…";
}
function uniq<T>(arr: T[]): T[] { return [...new Set(arr)]; }
function cap(s: string): string { return s.replace(/\b\w/g, (c) => c.toUpperCase()); }

function metaForType(type: PageType, ctx: Ctx): string {
  switch (type) {
    case "homepage":
      return `${ctx.business} — ${ctx.services.slice(0, 3).join(", ") || "trusted local services"} serving ${ctx.where}. Licensed, insured, and rated 4.9★ by neighbors. Call today for a free quote.`;
    case "service":
      return `Need ${ctx.primary}? ${ctx.business} delivers fast, transparent ${ctx.primary} across ${ctx.where}. Same-day service available. Get an upfront quote in 60 seconds.`;
    case "city":
      return `${ctx.business} is your local ${ctx.services[0] || "service"} expert in ${ctx.where}. Same-day appointments, transparent pricing, licensed crews. Book online today.`;
    case "county":
      return `Serving every town in ${ctx.where}: ${ctx.business} covers ${ctx.services.slice(0, 2).join(" and ") || "the full service line"} with same-day response. Get pricing now.`;
    case "blog":
      return `${ctx.primary} — what you actually need to know in 2026, written by ${ctx.business}'s team. Quick answer first, then the full deep dive with examples and links.`;
    case "comparison":
      return `${ctx.primary}: an honest, side-by-side comparison from ${ctx.business}. Pricing, features, real-world fit, and a clear verdict on which is better for ${ctx.where}.`;
    case "faq":
      return `Answers to the most common ${ctx.primary} questions in ${ctx.where}, sourced from ${ctx.business}'s own jobs and customer questions over the last 12 months.`;
  }
}

function outlineForType(type: PageType, ctx: Ctx): string[] {
  switch (type) {
    case "homepage":
      return [
        `Who we are: ${ctx.business} in 60 seconds`,
        `Services we offer (linking out to each service page)`,
        `Why ${ctx.where} chooses us — proof block`,
        `How it works — 3-step process`,
        `Service area + neighborhoods covered`,
        `Customer reviews + recent jobs`,
        `Pricing transparency`,
        `FAQs`,
        `Book / call CTA`
      ];
    case "service":
      return [
        `What is ${ctx.primary}? (one-paragraph passage answer)`,
        `Signs you need ${ctx.primary} right now`,
        `Our process — what to expect`,
        `Pricing for ${ctx.primary} in ${ctx.where}`,
        `Why ${ctx.business} (licenses, certifications, years in business)`,
        `Service area: ${ctx.where} and surrounding`,
        `Recent jobs / case studies`,
        `Reviews + ratings`,
        `FAQs`,
        `Book / call CTA`
      ];
    case "city":
      return [
        `${ctx.primary} in ${ctx.where} — quick answer`,
        `Why ${ctx.where} homeowners call ${ctx.business}`,
        `Neighborhoods we serve in ${ctx.where}`,
        `Local pricing for ${ctx.where}`,
        `Recent ${ctx.where} jobs (with photos + addresses by block)`,
        `Local certifications + permits we hold`,
        `Reviews from ${ctx.where} customers`,
        `FAQs specific to ${ctx.where}`,
        `Book / call CTA`
      ];
    case "county":
      return [
        `${ctx.primary} across ${ctx.where} — quick answer`,
        `Cities we serve in ${ctx.where}`,
        `Response times by city`,
        `County-specific permits, codes, or regulations we handle`,
        `Recent jobs across ${ctx.where}`,
        `Why one company for the whole county is faster + cheaper`,
        `FAQs about service in ${ctx.where}`,
        `Book / call CTA`
      ];
    case "blog":
      return [
        `TL;DR — direct one-paragraph answer (AI-citable)`,
        `Why this matters in 2026`,
        `Step-by-step: how to ${ctx.primary}`,
        `Common mistakes to avoid`,
        `When to DIY vs. when to call a pro`,
        `Real example from our work in ${ctx.where}`,
        `FAQs`,
        `Related guides (internal links)`,
        `CTA — get a free quote`
      ];
    case "comparison":
      return [
        `TL;DR verdict (one-paragraph passage answer)`,
        `Side-by-side comparison table`,
        `Where Option A wins`,
        `Where Option B wins`,
        `Pricing comparison`,
        `Best for: ${ctx.where} buyers in 3 personas`,
        `Our recommendation + caveats`,
        `FAQs`,
        `CTA — talk to ${ctx.business}`
      ];
    case "faq":
      return [
        `Top 5 ${ctx.primary} questions, answered in 1 sentence each`,
        `Pricing FAQs`,
        `Process + timing FAQs`,
        `Service-area FAQs (specific to ${ctx.where})`,
        `Warranty / guarantee FAQs`,
        `Still have a question? CTA`
      ];
  }
}

function secondaryForType(type: PageType, ctx: Omit<Ctx, "business">): string[] {
  const base = [
    `${ctx.primary} near me`,
    `${ctx.primary} ${ctx.where.toLowerCase()}`,
    `best ${ctx.primary}`,
    `${ctx.primary} cost`,
    `${ctx.primary} reviews`
  ];
  if (type === "service" || type === "city" || type === "county") base.push(`${ctx.primary} same day`, `licensed ${ctx.primary}`);
  if (type === "comparison") base.push(`${ctx.primary} alternatives`, `${ctx.primary} vs`);
  if (type === "blog" || type === "faq") base.push(`how to ${ctx.primary}`, `what is ${ctx.primary}`);
  return base;
}

function faqsForType(type: PageType, ctx: Ctx): string[] {
  switch (type) {
    case "service":
    case "city":
    case "county":
      return [
        `How much does ${ctx.primary} cost in ${ctx.where}?`,
        `How fast can ${ctx.business} arrive in ${ctx.where}?`,
        `Are you licensed and insured?`,
        `Do you offer free quotes?`,
        `What warranty do you offer?`,
        `What's included in ${ctx.primary}?`
      ];
    case "homepage":
      return [
        `What areas does ${ctx.business} serve?`,
        `Do you offer same-day appointments?`,
        `How long has ${ctx.business} been in business?`,
        `Are you licensed and insured?`,
        `How do I get a quote?`
      ];
    case "blog":
    case "faq":
      return [
        `What is ${ctx.primary}?`,
        `How long does ${ctx.primary} take?`,
        `How much does ${ctx.primary} cost?`,
        `Can I do ${ctx.primary} myself?`,
        `When should I call a pro for ${ctx.primary}?`
      ];
    case "comparison":
      return [
        `Which is better for small budgets?`,
        `Which lasts longer?`,
        `Is one safer than the other?`,
        `Which is easier to maintain?`,
        `What do most ${ctx.where} homeowners pick?`
      ];
  }
}

function internalLinksForType(type: PageType, ctx: { services: string[]; city: string | null }): string[] {
  const links: string[] = [];
  for (const s of ctx.services.slice(0, 4)) {
    links.push("/" + s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  }
  if (ctx.city) links.push("/" + ctx.city.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  if (type === "service") links.push("/pricing", "/reviews");
  if (type === "city" || type === "county") links.push("/service-area", "/reviews");
  if (type === "blog" || type === "faq") links.push("/guides", "/contact");
  if (type === "homepage") links.push("/about", "/contact");
  return uniq(links).slice(0, 6);
}

function eeatForIndustry(industry: string | null, type: PageType): string {
  const author = "Add author byline with credentials (license number, years in trade, certifications). Link to /about/team.";
  const sources = "Cite at least 2 authoritative sources for any stat. Use real photos from the job, not stock.";
  const freshness = "Add a visible \"Last updated\" date. Re-verify pricing and codes every 90 days.";
  const proof = type === "homepage" || type === "service" || type === "city" || type === "county"
    ? "Include 3 verified reviews with reviewer names and dates. Display license number + insurance proof in the footer."
    : "Cite primary sources for every claim. Add expert quotes where possible.";
  const ind = industry ? `Industry-specific (${industry}): demonstrate hands-on experience with at least one anecdote tied to a real customer.` : "";
  return [author, sources, freshness, proof, ind].filter(Boolean).join(" ");
}

function aiAngleForType(type: PageType, ctx: { primary: string; where: string }): string {
  switch (type) {
    case "homepage":
      return "Lead with a 1-2 sentence answer to \"Who is " + ctx.where + "'s top provider?\" Add Organization + Service schema with sameAs links to GBP, Yelp, BBB.";
    case "service":
    case "city":
    case "county":
      return `Open with a single-paragraph passage answer to "${ctx.primary} in ${ctx.where}". Include 3 numbered "Quick Facts" (price range, response time, license #). Add FAQ + Service schema. Submit URL to llms.txt + IndexNow.`;
    case "blog":
      return `Front-load a TL;DR passage. Use H2 questions verbatim from People-Also-Ask. Add Article + FAQ schema. Mark up author with Person schema linked to their /about/team page.`;
    case "comparison":
      return `Open with a one-sentence verdict. Add a side-by-side table early. Wrap in Article + ItemList schema. AI surfaces love comparison tables for direct citation.`;
    case "faq":
      return `Every question is an H2 with a one-sentence direct answer below it. FAQPage schema is mandatory. Highest AI-citation page-type — keep answers under 60 words each.`;
  }
}

function localSignalsForIndustry(industry: string | null, type: PageType): string[] {
  const base = [
    "License number visible in footer + masthead",
    "Years in business (e.g. \"Serving since 2008\")",
    "Insurance proof (general liability + workers comp)",
    "Google Business Profile rating + count badge",
    "BBB rating + accreditation badge",
    "Real photos of the local team, not stock",
    "Address + service-area map embed",
    "Same-day response promise with time block (\"8am-8pm, 7 days\")"
  ];
  if (industry) {
    const ind = industry.toLowerCase();
    if (ind.includes("medical") || ind.includes("dental") || ind.includes("health")) base.push("State medical board ID", "Provider NPI", "HIPAA notice link");
    if (ind.includes("legal")) base.push("State bar number", "Years admitted to bar", "Avvo / Super Lawyers rating");
    if (ind.includes("plumb") || ind.includes("hvac") || ind.includes("electric") || ind.includes("home services")) base.push("Trade-specific license #", "Manufacturer certifications", "Manufacturer warranties offered");
    if (ind.includes("real estate")) base.push("MLS membership", "Local board affiliation");
  }
  // For city/county pages, neighborhood specificity matters
  if (type === "city" || type === "county") base.push("Named neighborhoods + zip codes served");
  return uniq(base).slice(0, 10);
}

function aiQuestionsForType(type: PageType, ctx: Ctx): string[] {
  switch (type) {
    case "homepage":
    case "service":
    case "city":
    case "county":
      return [
        `Who is the best ${ctx.primary} in ${ctx.where}?`,
        `Top rated ${ctx.primary} near me`,
        `${ctx.primary} ${ctx.where.toLowerCase()} reviews`,
        `Same day ${ctx.primary} in ${ctx.where}`,
        `${ctx.primary} pricing in ${ctx.where}`
      ];
    case "blog":
    case "faq":
      return [
        `What is ${ctx.primary}?`,
        `How to ${ctx.primary}`,
        `${ctx.primary} step by step`,
        `Common mistakes when ${ctx.primary}`,
        `${ctx.primary} vs alternatives`
      ];
    case "comparison":
      return [
        `${ctx.primary} comparison`,
        `Which ${ctx.primary} is best for ${ctx.where}?`,
        `${ctx.primary} pros and cons`,
        `${ctx.primary} pricing comparison`
      ];
  }
}

function topicalCluster_(primary: string, type: PageType): string {
  const stem = primary.split(/\s+/).slice(0, 2).join(" ");
  const stemTitle = cap(stem);
  switch (type) {
    case "homepage":
    case "service":
      return `${stemTitle} services hub`;
    case "city":
    case "county":
      return `${stemTitle} — local pages cluster`;
    case "blog":
    case "faq":
      return `${stemTitle} education cluster`;
    case "comparison":
      return `${stemTitle} comparison + alternatives cluster`;
  }
}

function ctaForType(type: PageType, ctx: { business: string; where: string }): string {
  switch (type) {
    case "homepage":   return `"Call ${ctx.business}" + "Book online" buttons sticky on mobile. Above-fold form: 3 fields (name, phone, service).`;
    case "service":    return `"Get a free quote in 60 seconds" form + click-to-call. Repeat CTA every 3 sections. End-of-page large CTA block with reviews.`;
    case "city":       return `"Book in ${ctx.where}" + click-to-call. Show response-time promise next to button. Add live calendar widget if possible.`;
    case "county":     return `City selector that filters the booking form. Repeat city-CTA after each city block.`;
    case "blog":       return `Soft CTA mid-page (related guide), hard CTA at end (free quote / consultation). Newsletter opt-in in sidebar.`;
    case "comparison": return `"Talk to ${ctx.business} — get our honest recommendation" → form. Pre-fill from which option they were leaning toward.`;
    case "faq":        return `"Still have a question?" form at the end. Phone + email both visible.`;
  }
}

/** Convert a generated brief into a Markdown document (used by the Copy button). */
export function briefToMarkdown(brief: GeneratedBrief, title: string): string {
  const join = (arr: string[], prefix = "- ") =>
    arr.length === 0 ? "_(none)_" : arr.map((x) => `${prefix}${x}`).join("\n");
  return [
    `# ${title}`,
    `\n## SEO essentials`,
    `**SEO title:** ${brief.seoTitle}`,
    `**Meta description:** ${brief.metaDescription}`,
    `**H1:** ${brief.h1}`,
    `**Schema:** ${brief.schemaType}`,
    `**Target words:** ${brief.targetWords}`,
    `**Topical cluster:** ${brief.topicalCluster}`,
    `**SERP intent:** ${brief.serpIntent}`,
    `\n## Keywords`,
    `**Primary:** ${brief.primaryKeyword}`,
    `**Secondary:**\n${join(brief.secondaryKeywords)}`,
    `\n## H2 outline`,
    join(brief.outline, "1. ").replace(/^1\. /gm, (_) => "1. "),
    `\n## Entities to include`,
    join(brief.entities),
    `\n## FAQs`,
    join(brief.faqs),
    `\n## Internal links`,
    join(brief.internalLinks),
    `\n## EEAT notes`,
    brief.eeatNotes,
    `\n## AI visibility angle`,
    brief.aiAngle,
    `\n## Local trust signals`,
    join(brief.localTrustSignals),
    `\n## AI visibility questions (test these)`,
    join(brief.aiVisibilityQuestions),
    `\n## Conversion CTA`,
    brief.conversionCta
  ].join("\n");
}
