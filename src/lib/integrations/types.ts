// =====================================================================
// Integrations — shared types
// =====================================================================

export type ProviderId =
  | "dataforseo"
  | "pagespeed"
  | "gsc"
  | "gbp"
  | "openai"
  | "anthropic"
  | "perplexity"
  | "gemini"
  | "deepseek"
  | "ubersuggest";

export type ProviderCategory = "data" | "search" | "local" | "llm";

export type CredentialFieldType = "text" | "password" | "json";

export interface CredentialField {
  name: string;
  label: string;
  type: CredentialFieldType;
  helper?: string;
  /** Env var(s) that override the per-agency DB credential. */
  envFallback?: string[];
}

export interface ProviderDef {
  id: ProviderId;
  label: string;
  category: ProviderCategory;
  description: string;
  capabilities: string[];
  /** Each field is one secret; if all envFallback vars are present, the
   *  provider is "available" without a per-agency DB row. */
  credentialFields: CredentialField[];
  /** Docs URL (for the Settings UI Learn-more link). */
  docs?: string;
  /** Whether the provider currently has a real HTTP call wired in this build
   *  (vs. mock-only). UI shows a small "Mock only" hint for non-wired ones. */
  realHttp: boolean;
  /** Per-provider hint about OAuth or other extra setup beyond pasting a key. */
  oauthHint?: string;
}

export type CredentialSource = "env" | "db" | "none";

export interface ResolvedCredentials {
  providerId: ProviderId;
  source: CredentialSource;
  creds: Record<string, string>;
}

export interface RunContext {
  agencyId: string;
  projectId?: string | null;
  userId?: string | null;
}

/** Standard result envelope every provider returns. Caller gets typed data
 *  on success, structured error on failure, and a `mocked` flag for UI. */
export interface IntegrationResult<T> {
  ok: boolean;
  provider: ProviderId;
  mocked: boolean;
  source: CredentialSource;
  data: T;
  error?: { message: string; status?: number; raw?: unknown };
  durationMs: number;
}

export interface ProviderStatus {
  provider: ProviderId;
  available: boolean;
  source: CredentialSource;
  lastSyncedAt: string | null;
  status: "connected" | "disconnected" | "error" | "pending";
  error: string | null;
}
