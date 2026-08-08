import "server-only";
import { resolveCredentials } from "./resolver";
import { logIntegrationFailure, logIntegrationSuccess } from "./logger";
import type { IntegrationResult, ProviderId, RunContext } from "./types";

/**
 * Wrap a real provider call with: credential resolution, mock fallback,
 * timing, and success/failure logging.
 *
 *   const result = await callProvider("pagespeed", ctx, "lighthouse",
 *     async (creds) => fetch(...).then(...),
 *     () => mockData()
 *   );
 */
export async function callProvider<T>(
  providerId: ProviderId,
  ctx: RunContext,
  capability: string,
  realCall: (creds: Record<string, string>) => Promise<T>,
  mockFn: () => T
): Promise<IntegrationResult<T>> {
  const t0 = Date.now();
  const resolved = await resolveCredentials(providerId, ctx);

  // No credentials anywhere — return mock without logging an error
  if (resolved.source === "none") {
    return {
      ok: true, provider: providerId, mocked: true, source: "none",
      data: mockFn(), durationMs: Date.now() - t0
    };
  }

  try {
    const data = await realCall(resolved.creds);
    const durationMs = Date.now() - t0;
    await logIntegrationSuccess(providerId, ctx, { capability, durationMs });
    return { ok: true, provider: providerId, mocked: false, source: resolved.source, data, durationMs };
  } catch (err) {
    const durationMs = Date.now() - t0;
    await logIntegrationFailure(providerId, ctx, err, { capability });
    // Graceful fallback: return empty data so the caller's UI doesn't crash.
    return {
      ok: false,
      provider: providerId, mocked: true, source: resolved.source,
      data: mockFn(),
      error: { message: err instanceof Error ? err.message : String(err) },
      durationMs
    };
  }
}

/** Thin helper around fetch that throws on non-2xx with the response body. */
export async function httpJson<T>(input: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = 20_000, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(input, { ...rest, signal: controller.signal });
    const text = await res.text();
    if (!res.ok) {
      let body = text;
      try { body = JSON.stringify(JSON.parse(text)); } catch { /* keep raw */ }
      throw new Error(`HTTP ${res.status} ${res.statusText} — ${body.slice(0, 500)}`);
    }
    try { return JSON.parse(text) as T; } catch { return text as unknown as T; }
  } finally {
    clearTimeout(timer);
  }
}
