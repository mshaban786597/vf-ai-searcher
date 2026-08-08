import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function parseJsonArray<T = string>(v: string | null | undefined, fallback: T[] = []): T[] {
  if (!v) return fallback;
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function parseJsonObject<T = Record<string, unknown>>(v: string | null | undefined, fallback: T): T {
  if (!v) return fallback;
  try {
    const parsed = JSON.parse(v);
    return typeof parsed === "object" && parsed !== null ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function stringifyArray(arr: string | string[] | undefined | null): string {
  if (Array.isArray(arr)) return JSON.stringify(arr);
  if (typeof arr === "string") {
    const split = arr.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    return JSON.stringify(split);
  }
  return "[]";
}

export function formatNumber(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function scoreColor(score: number): string {
  if (score >= 80) return "text-emerald-400";
  if (score >= 60) return "text-amber-400";
  if (score >= 40) return "text-orange-400";
  return "text-rose-400";
}

export function scoreRing(score: number): string {
  if (score >= 80) return "stroke-emerald-400";
  if (score >= 60) return "stroke-amber-400";
  if (score >= 40) return "stroke-orange-400";
  return "stroke-rose-400";
}

/**
 * Numeric Keyword Opportunity score (0-100). Thin wrapper around the rich
 * scorer in src/lib/scoring/keyword-opportunity.ts so older callers that
 * only want the number don't have to refactor.
 *
 * Component weights are documented on that scorer.
 */
export function opportunityScore(k: {
  intent?: string;
  searchVolume?: number;
  difficulty?: number;
  currentRank?: number | null;
  aiPotential?: number;
  targetUrl?: string | null;
  contentStatus?: string;
  priority?: string;
}): number {
  // Lazy import to avoid pulling server-only scoring graphs into client bundles.
  // (utils.ts is imported widely, including from client components.)
  // The scorer module has no server-only dependencies — safe to call here.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { scoreKeywordOpportunity } = require("./scoring/keyword-opportunity") as typeof import("./scoring/keyword-opportunity");
  return scoreKeywordOpportunity({
    id: "ad-hoc",
    keyword: "",
    intent: k.intent ?? "informational",
    searchVolume: k.searchVolume ?? 0,
    difficulty: k.difficulty ?? 0,
    currentRank: k.currentRank ?? null,
    aiPotential: k.aiPotential ?? 50,
    targetUrl: k.targetUrl ?? null,
    contentStatus: k.contentStatus ?? "none",
    priority: k.priority
  }).score;
}
