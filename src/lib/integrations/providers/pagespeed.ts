import "server-only";
import { callProvider, httpJson } from "../base";
import { mockPageSpeed, type MockPageSpeed } from "../mock";
import type { IntegrationResult, RunContext } from "../types";

type Strategy = "mobile" | "desktop";

/** Run Google PageSpeed Insights v5 against a URL. */
export async function analyzePageSpeed(
  ctx: RunContext,
  args: { url: string; strategy?: Strategy }
): Promise<IntegrationResult<MockPageSpeed>> {
  const strategy: Strategy = args.strategy ?? "mobile";
  return callProvider(
    "pagespeed", ctx, "lighthouse",
    async (creds) => {
      const params = new URLSearchParams({
        url: args.url,
        strategy,
        category: "performance"
      });
      if (creds.apiKey) params.set("key", creds.apiKey);
      const json = await httpJson<any>(
        `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params.toString()}`,
        { method: "GET", timeoutMs: 60_000 }
      );

      // ----- Lighthouse perf score -----
      const perfRaw = json?.lighthouseResult?.categories?.performance?.score;
      const performance = typeof perfRaw === "number" ? Math.round(perfRaw * 100) : 0;

      // ----- Lighthouse audits (lab) -----
      const audits = json?.lighthouseResult?.audits ?? {};
      const lcpLab  = audits["largest-contentful-paint"]?.numericValue;
      const clsLab  = audits["cumulative-layout-shift"]?.numericValue;
      const fcpLab  = audits["first-contentful-paint"]?.numericValue;
      const ttfbLab = audits["server-response-time"]?.numericValue;

      // ----- CrUX field data (if present) -----
      const lo = json?.loadingExperience?.metrics ?? {};
      const lcpField  = lo["LARGEST_CONTENTFUL_PAINT_MS"]?.percentile;
      const clsField  = lo["CUMULATIVE_LAYOUT_SHIFT_SCORE"]?.percentile;
      const inpField  = lo["INTERACTION_TO_NEXT_PAINT"]?.percentile ?? lo["EXPERIMENTAL_INTERACTION_TO_NEXT_PAINT"]?.percentile;
      const fcpField  = lo["FIRST_CONTENTFUL_PAINT_MS"]?.percentile;

      const lcpSec = (lcpField ?? lcpLab ?? 0) / 1000;
      const cls    = clsField != null ? clsField / 100 : (clsLab ?? 0);
      const inpMs  = inpField ?? 0;
      const fcpSec = (fcpField ?? fcpLab ?? 0) / 1000;
      const ttfbSec = (ttfbLab ?? 0) / 1000;

      const rate = (good: boolean, warn: boolean): "good" | "needs-improvement" | "poor" =>
        good ? "good" : warn ? "needs-improvement" : "poor";

      return {
        strategy,
        performance,
        lcp:  { value: Number(lcpSec.toFixed(2)), rating: rate(lcpSec <= 2.5, lcpSec <= 4) },
        cls:  { value: Number(cls.toFixed(3)),    rating: rate(cls <= 0.1, cls <= 0.25) },
        inp:  { value: Math.round(inpMs),         rating: rate(inpMs <= 200, inpMs <= 500) },
        fcp:  { value: Number(fcpSec.toFixed(2)), rating: rate(fcpSec <= 1.8, fcpSec <= 3) },
        ttfb: { value: Number(ttfbSec.toFixed(2)), rating: rate(ttfbSec <= 0.8, ttfbSec <= 1.8) }
      } as MockPageSpeed;
    },
    () => mockPageSpeed(args.url, strategy)
  );
}
