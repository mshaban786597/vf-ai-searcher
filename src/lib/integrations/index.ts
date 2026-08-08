// =====================================================================
// Public surface of the integrations layer.
// =====================================================================

export type * from "./types";
export { PROVIDERS, PROVIDER_BY_ID } from "./registry";
export { resolveCredentials, isProviderAvailable } from "./resolver";
export { logIntegrationSuccess, logIntegrationFailure } from "./logger";
export { callProvider, httpJson } from "./base";

// Provider modules
export * as DataForSEO from "./providers/dataforseo";
export * as PageSpeed  from "./providers/pagespeed";
export * as GSC        from "./providers/gsc";
export * as GBP        from "./providers/gbp";
export * as LLM        from "./providers/llm";
export * as Ubersuggest from "./providers/ubersuggest";
