import "server-only";
import { callProvider, httpJson } from "../base";
import { mockKeywordVolume, mockRankResult, mockSerp,
  type MockKeywordVolume, type MockRankResult, type MockSerpItem } from "../mock";
import type { RunContext, IntegrationResult } from "../types";

// DataForSEO uses HTTP Basic auth.
function authHeader(login: string, password: string) {
  // btoa is available in the Edge + Node runtimes Next.js targets.
  const token = typeof Buffer !== "undefined"
    ? Buffer.from(`${login}:${password}`).toString("base64")
    : btoa(`${login}:${password}`);
  return `Basic ${token}`;
}

interface DfsResponse<T> { tasks?: Array<{ status_code?: number; status_message?: string; result?: T }> }

// ------- Keyword volume -------
export async function getKeywordVolume(
  ctx: RunContext, args: { keywords: string[]; locationName?: string }
): Promise<IntegrationResult<MockKeywordVolume[]>> {
  return callProvider(
    "dataforseo", ctx, "keyword_volume",
    async (creds) => {
      const body = [{
        keywords: args.keywords,
        location_name: args.locationName ?? "United States",
        language_code: "en"
      }];
      const json = await httpJson<DfsResponse<Array<any>>>(
        "https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",
        { method: "POST", headers: { "content-type": "application/json", authorization: authHeader(creds.login, creds.password) }, body: JSON.stringify(body) }
      );
      const rows = json.tasks?.[0]?.result ?? [];
      return rows.map((r: any) => ({
        keyword: r.keyword,
        location: args.locationName ?? "United States",
        searchVolume: r.search_volume ?? 0,
        cpc: r.cpc ?? 0,
        competition: r.competition ?? 0,
        monthly: (r.monthly_searches ?? []).map((m: any) => ({ year: m.year, month: m.month, volume: m.search_volume }))
      }));
    },
    () => args.keywords.map((k) => mockKeywordVolume(k, args.locationName ?? "United States"))
  );
}

// ------- Rank tracking (SERP organic position lookup) -------
export async function getRankTracking(
  ctx: RunContext, args: { domain: string; keyword: string; locationName?: string }
): Promise<IntegrationResult<MockRankResult>> {
  return callProvider(
    "dataforseo", ctx, "rank_tracking",
    async (creds) => {
      const body = [{
        keyword: args.keyword,
        location_name: args.locationName ?? "United States",
        language_code: "en",
        target: args.domain,
        depth: 100
      }];
      const json = await httpJson<DfsResponse<Array<any>>>(
        "https://api.dataforseo.com/v3/serp/google/organic/live/regular",
        { method: "POST", headers: { "content-type": "application/json", authorization: authHeader(creds.login, creds.password) }, body: JSON.stringify(body) }
      );
      const items: any[] = json.tasks?.[0]?.result?.[0]?.items ?? [];
      const hit = items.find((i) => (i?.domain ?? "").includes(args.domain));
      return {
        keyword: args.keyword, domain: args.domain,
        location: args.locationName ?? "United States",
        rank: hit?.rank_absolute ?? null,
        previousRank: null,
        url: hit?.url ?? null
      };
    },
    () => mockRankResult(args.domain, args.keyword, args.locationName)
  );
}

// ------- SERP competitors (top N organic results for a keyword) -------
export async function getSerpCompetitors(
  ctx: RunContext, args: { keyword: string; locationName?: string; depth?: number }
): Promise<IntegrationResult<MockSerpItem[]>> {
  return callProvider(
    "dataforseo", ctx, "serp_competitors",
    async (creds) => {
      const body = [{
        keyword: args.keyword,
        location_name: args.locationName ?? "United States",
        language_code: "en",
        depth: args.depth ?? 10
      }];
      const json = await httpJson<DfsResponse<Array<any>>>(
        "https://api.dataforseo.com/v3/serp/google/organic/live/regular",
        { method: "POST", headers: { "content-type": "application/json", authorization: authHeader(creds.login, creds.password) }, body: JSON.stringify(body) }
      );
      const items: any[] = json.tasks?.[0]?.result?.[0]?.items ?? [];
      return items
        .filter((i) => i.type === "organic")
        .slice(0, args.depth ?? 10)
        .map((i: any) => ({ position: i.rank_absolute, domain: i.domain, url: i.url, title: i.title }));
    },
    () => mockSerp(args.keyword, args.depth ?? 10)
  );
}
