// =====================================================================
// Honest "not configured" fallbacks — NO fake data.
//
// Previously this file fabricated deterministic numbers (keyword volume,
// SERP positions, PageSpeed scores, GSC/GBP metrics, LLM text) whenever a
// provider had no credentials. That produced fake data in the UI.
//
// Now every factory returns EMPTY/zero values. The app renders genuine
// empty states; `mocked: true` from callProvider tells the UI why. Real
// numbers appear only when a real API key is configured.
// =====================================================================

import "server-only";

// ----- DataForSEO -----

export interface MockKeywordVolume {
  keyword: string; location: string;
  searchVolume: number; cpc: number; competition: number;
  monthly: Array<{ year: number; month: number; volume: number }>;
}
export function mockKeywordVolume(keyword: string, location = "United States"): MockKeywordVolume {
  return { keyword, location, searchVolume: 0, cpc: 0, competition: 0, monthly: [] };
}

export interface MockRankResult {
  keyword: string; domain: string; location: string;
  rank: number | null; previousRank: number | null; url: string | null;
}
export function mockRankResult(domain: string, keyword: string, location = "United States"): MockRankResult {
  return { keyword, domain, location, rank: null, previousRank: null, url: null };
}

export interface MockSerpItem {
  position: number; domain: string; url: string; title: string;
}
export function mockSerp(_keyword: string, _count = 10): MockSerpItem[] {
  return [];
}

// ----- PageSpeed -----

export interface MockPageSpeed {
  strategy: "mobile" | "desktop";
  performance: number;
  lcp: { value: number; rating: "good" | "needs-improvement" | "poor" };
  cls: { value: number; rating: "good" | "needs-improvement" | "poor" };
  inp: { value: number; rating: "good" | "needs-improvement" | "poor" };
  fcp: { value: number; rating: string };
  ttfb: { value: number; rating: string };
}
export function mockPageSpeed(_url: string, strategy: "mobile" | "desktop"): MockPageSpeed {
  return {
    strategy,
    performance: 0,
    lcp: { value: 0, rating: "poor" },
    cls: { value: 0, rating: "poor" },
    inp: { value: 0, rating: "poor" },
    fcp: { value: 0, rating: "poor" },
    ttfb: { value: 0, rating: "poor" }
  };
}

// ----- GSC -----

export interface MockGSCSummary {
  clicks: number; impressions: number; ctr: number; position: number;
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
}
export function mockGSCSummary(_domain: string): MockGSCSummary {
  return { clicks: 0, impressions: 0, ctr: 0, position: 0, topQueries: [] };
}

// ----- GBP -----

export interface MockGBPMetrics {
  reviews: { count: number; averageRating: number; newThisMonth: number };
  callsThisMonth: number;
  websiteClicksThisMonth: number;
  directionRequestsThisMonth: number;
  searchViewsThisMonth: number;
  mapViewsThisMonth: number;
}
export function mockGBPMetrics(_domain: string): MockGBPMetrics {
  return {
    reviews: { count: 0, averageRating: 0, newThisMonth: 0 },
    callsThisMonth: 0,
    websiteClicksThisMonth: 0,
    directionRequestsThisMonth: 0,
    searchViewsThisMonth: 0,
    mapViewsThisMonth: 0
  };
}

// ----- LLM completions -----

export interface MockLLMResponse {
  text: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
}
export function mockLLMResponse(prompt: string, model = "mock"): MockLLMResponse {
  return {
    text: "",
    model,
    promptTokens: 0,
    completionTokens: 0
  };
}
