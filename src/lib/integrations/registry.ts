// =====================================================================
// Provider registry — declarative metadata + env-var conventions.
// Used by the Settings UI and by resolveCredentials().
// =====================================================================

import type { ProviderDef } from "./types";

export const PROVIDERS: ProviderDef[] = [
  {
    id: "dataforseo",
    label: "DataForSEO",
    category: "data",
    description: "Keyword volume, SERP scraping, rank tracking, competitor analysis.",
    capabilities: ["Keyword volume", "Rank tracking", "SERP competitors", "Bing/YouTube SERP"],
    credentialFields: [
      { name: "login",    label: "Login",    type: "text",     envFallback: ["DATAFORSEO_LOGIN"] },
      { name: "password", label: "Password", type: "password", envFallback: ["DATAFORSEO_PASSWORD"] }
    ],
    docs: "https://docs.dataforseo.com",
    realHttp: true
  },
  {
    id: "pagespeed",
    label: "Google PageSpeed Insights",
    category: "data",
    description: "Lab + field Core Web Vitals — LCP, CLS, INP, performance score.",
    capabilities: ["Lighthouse", "CrUX field data", "Mobile + desktop", "LCP / CLS / INP / FCP / TTFB"],
    credentialFields: [
      { name: "apiKey", label: "API key", type: "password", envFallback: ["GOOGLE_PAGESPEED_API_KEY", "GOOGLE_API_KEY"],
        helper: "Optional. Without a key the public endpoint is rate-limited (~25/day per IP)." }
    ],
    docs: "https://developers.google.com/speed/docs/insights/v5/get-started",
    realHttp: true
  },
  {
    id: "gsc",
    label: "Google Search Console",
    category: "search",
    description: "Clicks, impressions, CTR, average position, indexed pages.",
    capabilities: ["Search Analytics", "URL Inspection", "Sitemaps", "Indexation"],
    credentialFields: [
      { name: "refreshToken", label: "OAuth refresh token", type: "password", envFallback: ["GSC_REFRESH_TOKEN"] },
      { name: "clientId",     label: "OAuth client id",     type: "text",     envFallback: ["GSC_CLIENT_ID", "GOOGLE_CLIENT_ID"] },
      { name: "clientSecret", label: "OAuth client secret", type: "password", envFallback: ["GSC_CLIENT_SECRET", "GOOGLE_CLIENT_SECRET"] }
    ],
    docs: "https://developers.google.com/webmaster-tools",
    oauthHint: "Requires a one-time OAuth setup. Generate a refresh token with the webmasters.readonly scope.",
    realHttp: false
  },
  {
    id: "gbp",
    label: "Google Business Profile",
    category: "local",
    description: "Reviews, calls, profile views, photo views, direction requests.",
    capabilities: ["Reviews", "Insights metrics", "Posts", "Q&A"],
    credentialFields: [
      { name: "refreshToken", label: "OAuth refresh token", type: "password", envFallback: ["GBP_REFRESH_TOKEN"] },
      { name: "clientId",     label: "OAuth client id",     type: "text",     envFallback: ["GBP_CLIENT_ID", "GOOGLE_CLIENT_ID"] },
      { name: "clientSecret", label: "OAuth client secret", type: "password", envFallback: ["GBP_CLIENT_SECRET", "GOOGLE_CLIENT_SECRET"] },
      { name: "accountId",    label: "GBP account id",      type: "text",     envFallback: ["GBP_ACCOUNT_ID"] }
    ],
    docs: "https://developers.google.com/my-business",
    oauthHint: "Requires GBP API allowlist approval + OAuth (business.manage scope).",
    realHttp: false
  },
  {
    id: "openai",
    label: "OpenAI",
    category: "llm",
    description: "AI analyzer engine, content brief generator, report summaries.",
    capabilities: ["Chat completion", "Structured output", "Function calling", "Vision"],
    credentialFields: [
      { name: "apiKey", label: "API key", type: "password", envFallback: ["OPENAI_API_KEY"] },
      { name: "model",  label: "Default model", type: "text", helper: "Defaults to gpt-4o-mini." }
    ],
    docs: "https://platform.openai.com/docs",
    realHttp: true
  },
  {
    id: "anthropic",
    label: "Anthropic Claude",
    category: "llm",
    description: "AI analyzer engine, content brief generator, report summaries.",
    capabilities: ["Messages API", "Structured output", "Long-context reasoning", "Vision"],
    credentialFields: [
      { name: "apiKey", label: "API key", type: "password", envFallback: ["ANTHROPIC_API_KEY"] },
      { name: "model",  label: "Default model", type: "text", helper: "Defaults to claude-3-5-sonnet-latest." }
    ],
    docs: "https://docs.anthropic.com",
    realHttp: true
  },
  {
    id: "perplexity",
    label: "Perplexity",
    category: "llm",
    description: "Search-grounded LLM. Useful for AI visibility test automation.",
    capabilities: ["Chat completion", "Search grounding", "Source citations"],
    credentialFields: [
      { name: "apiKey", label: "API key", type: "password", envFallback: ["PERPLEXITY_API_KEY"] },
      { name: "model",  label: "Default model", type: "text", helper: "Defaults to sonar-medium-online." }
    ],
    docs: "https://docs.perplexity.ai",
    realHttp: true
  },
  {
    id: "gemini",
    label: "Google Gemini",
    category: "llm",
    description: "Google's multimodal LLM. Strong on long context + structured output.",
    capabilities: ["generateContent", "JSON mode", "Vision", "Long context"],
    credentialFields: [
      { name: "apiKey", label: "API key", type: "password", envFallback: ["GEMINI_API_KEY", "GOOGLE_API_KEY"] },
      { name: "model",  label: "Default model", type: "text", helper: "Defaults to gemini-1.5-flash." }
    ],
    docs: "https://ai.google.dev",
    realHttp: true
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    category: "llm",
    description: "OpenAI-compatible LLM. Cheap, strong reasoning — good default for AI visibility tests + content briefs.",
    capabilities: ["Chat completion", "JSON mode", "Reasoning (deepseek-reasoner)"],
    credentialFields: [
      { name: "apiKey", label: "API key", type: "password", envFallback: ["DEEPSEEK_API_KEY"] },
      { name: "model",  label: "Default model", type: "text", helper: "Defaults to deepseek-chat." }
    ],
    docs: "https://platform.deepseek.com/api-docs",
    realHttp: true
  },
  {
    id: "ubersuggest",
    label: "Ubersuggest",
    category: "data",
    description: "Keyword ideas, search volume, CPC, competition (Neil Patel).",
    capabilities: ["Keyword ideas", "Search volume", "CPC", "Competition"],
    credentialFields: [
      { name: "apiKey", label: "API token", type: "password", envFallback: ["UBERSUGGEST_API_KEY"] },
      { name: "country", label: "Country code", type: "text", helper: "Defaults to us. e.g. us, gb, ca, au, pk." }
    ],
    docs: "https://app.neilpatel.com",
    realHttp: true
  }
];

export const PROVIDER_BY_ID: Record<string, ProviderDef> = Object.fromEntries(
  PROVIDERS.map((p) => [p.id, p])
);
