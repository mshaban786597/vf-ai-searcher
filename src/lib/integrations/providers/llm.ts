// =====================================================================
// Unified LLM provider abstraction.
// Caller-facing shape:
//
//   const r = await chatComplete("openai", ctx, { prompt, system, jsonMode });
//   r.data.text   // model output (or mock text when no key)
//   r.mocked      // true when no credentials were found
//
// Each provider is implemented in its own file for clarity, and a tiny
// dispatcher in this file picks the right one + applies the standard
// mock fallback via callProvider.
// =====================================================================

import "server-only";
import { callProvider, httpJson } from "../base";
import { mockLLMResponse, type MockLLMResponse } from "../mock";
import type { IntegrationResult, ProviderId, RunContext } from "../types";

export type LLMProviderId = Extract<ProviderId, "openai" | "anthropic" | "perplexity" | "gemini" | "deepseek">;

export interface LLMRequest {
  prompt: string;
  system?: string;
  jsonMode?: boolean;
  maxTokens?: number;
  temperature?: number;
}

export type LLMResult = MockLLMResponse;

/** Top-level dispatcher: pick the provider, run the call with mock fallback. */
export async function chatComplete(
  provider: LLMProviderId,
  ctx: RunContext,
  req: LLMRequest
): Promise<IntegrationResult<LLMResult>> {
  return callProvider(
    provider, ctx, "chat_complete",
    (creds) => providerCall(provider, creds, req),
    () => mockLLMResponse(req.prompt, provider + ":mock")
  );
}

/** First-available cascade: returns the first provider that succeeds. */
export async function chatCompleteFirstAvailable(
  order: LLMProviderId[],
  ctx: RunContext,
  req: LLMRequest
): Promise<IntegrationResult<LLMResult>> {
  // Try each provider in order; if all are mocked, the last (heuristic-y) mock
  // is what gets returned.
  let last: IntegrationResult<LLMResult> | null = null;
  for (const p of order) {
    const r = await chatComplete(p, ctx, req);
    if (!r.mocked && r.ok) return r;
    last = r;
  }
  return last ?? chatComplete(order[0], ctx, req);
}

// =====================================================================
// Per-provider real-API implementations
// =====================================================================

async function providerCall(
  provider: LLMProviderId,
  creds: Record<string, string>,
  req: LLMRequest
): Promise<LLMResult> {
  switch (provider) {
    case "openai":     return openaiCall(creds, req);
    case "anthropic":  return anthropicCall(creds, req);
    case "perplexity": return perplexityCall(creds, req);
    case "gemini":     return geminiCall(creds, req);
    case "deepseek":   return deepseekCall(creds, req);
  }
}

// ----- OpenAI -----
async function openaiCall(creds: Record<string, string>, req: LLMRequest): Promise<LLMResult> {
  const model = creds.model || "gpt-4o-mini";
  const body: Record<string, unknown> = {
    model,
    messages: [
      ...(req.system ? [{ role: "system", content: req.system }] : []),
      { role: "user", content: req.prompt }
    ],
    temperature: req.temperature ?? 0.3,
    max_tokens: req.maxTokens ?? 1200
  };
  if (req.jsonMode) body.response_format = { type: "json_object" };

  const res = await httpJson<any>("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${creds.apiKey}` },
    body: JSON.stringify(body)
  });
  const text = res?.choices?.[0]?.message?.content ?? "";
  return {
    text, model,
    promptTokens: res?.usage?.prompt_tokens ?? Math.ceil(req.prompt.length / 4),
    completionTokens: res?.usage?.completion_tokens ?? Math.ceil(text.length / 4)
  };
}

// ----- Anthropic -----
async function anthropicCall(creds: Record<string, string>, req: LLMRequest): Promise<LLMResult> {
  const model = creds.model || "claude-3-5-sonnet-latest";
  const body = {
    model,
    max_tokens: req.maxTokens ?? 1200,
    temperature: req.temperature ?? 0.3,
    system: req.system,
    messages: [{ role: "user", content: req.prompt }]
  };
  const res = await httpJson<any>("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": creds.apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify(body)
  });
  const text = (res?.content ?? []).map((b: any) => b?.text ?? "").join("");
  return {
    text, model,
    promptTokens: res?.usage?.input_tokens ?? Math.ceil(req.prompt.length / 4),
    completionTokens: res?.usage?.output_tokens ?? Math.ceil(text.length / 4)
  };
}

// ----- Perplexity -----
async function perplexityCall(creds: Record<string, string>, req: LLMRequest): Promise<LLMResult> {
  const model = creds.model || "sonar-medium-online";
  const res = await httpJson<any>("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${creds.apiKey}` },
    body: JSON.stringify({
      model,
      messages: [
        ...(req.system ? [{ role: "system", content: req.system }] : []),
        { role: "user", content: req.prompt }
      ],
      temperature: req.temperature ?? 0.3,
      max_tokens: req.maxTokens ?? 1200
    })
  });
  const text = res?.choices?.[0]?.message?.content ?? "";
  return {
    text, model,
    promptTokens: res?.usage?.prompt_tokens ?? Math.ceil(req.prompt.length / 4),
    completionTokens: res?.usage?.completion_tokens ?? Math.ceil(text.length / 4)
  };
}

// ----- Gemini -----
async function geminiCall(creds: Record<string, string>, req: LLMRequest): Promise<LLMResult> {
  const model = creds.model || "gemini-1.5-flash";
  const params = new URLSearchParams({ key: creds.apiKey });
  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: [{ text: req.prompt }] }],
    generationConfig: { temperature: req.temperature ?? 0.3, maxOutputTokens: req.maxTokens ?? 1200 }
  };
  if (req.system) body.systemInstruction = { parts: [{ text: req.system }] };
  if (req.jsonMode) (body.generationConfig as any).response_mime_type = "application/json";

  const res = await httpJson<any>(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?${params.toString()}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
  );
  const text = (res?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? "").join("");
  return {
    text, model,
    promptTokens: res?.usageMetadata?.promptTokenCount ?? Math.ceil(req.prompt.length / 4),
    completionTokens: res?.usageMetadata?.candidatesTokenCount ?? Math.ceil(text.length / 4)
  };
}

// ----- DeepSeek (OpenAI-compatible) -----
async function deepseekCall(creds: Record<string, string>, req: LLMRequest): Promise<LLMResult> {
  const model = creds.model || "deepseek-chat";
  const body: Record<string, unknown> = {
    model,
    messages: [
      ...(req.system ? [{ role: "system", content: req.system }] : []),
      { role: "user", content: req.prompt }
    ],
    temperature: req.temperature ?? 0.3,
    max_tokens: req.maxTokens ?? 1200
  };
  if (req.jsonMode) body.response_format = { type: "json_object" };

  const res = await httpJson<any>("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${creds.apiKey}` },
    body: JSON.stringify(body)
  });
  const text = res?.choices?.[0]?.message?.content ?? "";
  return {
    text, model,
    promptTokens: res?.usage?.prompt_tokens ?? Math.ceil(req.prompt.length / 4),
    completionTokens: res?.usage?.completion_tokens ?? Math.ceil(text.length / 4)
  };
}
