import "server-only";
import { callProvider } from "../base";
import { mockGBPMetrics, type MockGBPMetrics } from "../mock";
import type { IntegrationResult, RunContext } from "../types";

/**
 * Google Business Profile API requires:
 *   - Allowlist approval from Google,
 *   - OAuth 2.0 with `business.manage` scope,
 *   - Account + Location IDs.
 *
 * Wire the access-token exchange + GET /v4/accounts/{accountId}/locations/{locationId}/reports
 * once those are in place. Until then, this returns empty data until credentials are set
 * so the Local SEO scoring + reports stay populated.
 */
export async function getGBPInsights(
  ctx: RunContext,
  args: { locationId: string; identifier?: string }
): Promise<IntegrationResult<MockGBPMetrics>> {
  return callProvider(
    "gbp", ctx, "insights",
    async (_creds) => {
      throw new Error("GBP OAuth not wired in this build. No credentials configured — no data available.");
    },
    () => mockGBPMetrics(args.identifier ?? args.locationId)
  );
}
