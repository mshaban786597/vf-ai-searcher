import "server-only";
import { callProvider, httpJson } from "../base";
import { mockKeywordVolume, type MockKeywordVolume } from "../mock";
import type { RunContext, IntegrationResult } from "../types";

/**
 * Ubersuggest (Neil Patel) — keyword data via their token API.
 *
 * Endpoint (token from your Ubersuggest account → API access):
 *   https://api.ubersuggest.com/?token={apiKey}&action=keyword_ideas&keyword={kw}&country={country}
 *
 * Response (keyword_ideas): [{ keyword, volume, cpc, competition, ... }]
 * Any non-2xx / shape mismatch → honest empty result (never fabricated data).
 */
interface UberKeywordIdea {
  keyword?: string;
  volume?: number;
  cpc?: number;
  competition?: number;
}

export async function getKeywordIdeas(
  ctx: RunContext,
  args: { keyword: string; country?: string }
): Promise<IntegrationResult<MockKeywordVolume[]>> {
  return callProvider(
    "ubersuggest", ctx, "keyword_ideas",
    async (creds) => {
      const params = new URLSearchParams({
        token: creds.apiKey,
        action: "keyword_ideas",
        keyword: args.keyword,
        country: (args.country ?? "us").toLowerCase()
      });
      const json = await httpJson<unknown>(`https://api.ubersuggest.com/?${params.toString()}`, {
        method: "GET",
        timeoutMs: 20000
      });
      const rows = Array.isArray(json) ? (json as UberKeywordIdea[]) : [];
      return rows
        .filter((r) => r?.keyword)
        .slice(0, 25)
        .map((r) => ({
          keyword: r.keyword as string,
          location: args.country ?? "US",
          searchVolume: r.volume ?? 0,
          cpc: r.cpc ?? 0,
          competition: r.competition ?? 0,
          monthly: []
        }));
    },
    () => [mockKeywordVolume(args.keyword, args.country ?? "US")]
  );
}
