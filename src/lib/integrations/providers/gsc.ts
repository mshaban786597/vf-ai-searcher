import "server-only";
import { callProvider } from "../base";
import { mockGSCSummary, type MockGSCSummary } from "../mock";
import type { IntegrationResult, RunContext } from "../types";

/**
 * Search Console requires Google OAuth 2.0 — the refresh-token flow.
 * Wiring the OAuth dance is out-of-scope for this build; we keep the
 * interface stable and return empty data until the OAuth setup is done.
 *
 * To enable real calls:
 *   1. Create a GCP project, enable Search Console API.
 *   2. OAuth consent (webmasters.readonly), get a refresh token.
 *   3. Put GSC_REFRESH_TOKEN + GSC_CLIENT_ID + GSC_CLIENT_SECRET in env,
 *      OR save them on the agency's integration row.
 *   4. Replace the realCall body below with the access-token exchange +
 *      `POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query`.
 */
export async function getSearchAnalyticsSummary(
  ctx: RunContext,
  args: { siteUrl: string; startDate: string; endDate: string }
): Promise<IntegrationResult<MockGSCSummary>> {
  return callProvider(
    "gsc", ctx, "search_analytics",
    async (_creds) => {
      // TODO: implement OAuth refresh + GSC searchAnalytics.query call.
      throw new Error("GSC OAuth flow not wired in this build. No credentials configured — no data available.");
    },
    () => mockGSCSummary(args.siteUrl)
  );
}
