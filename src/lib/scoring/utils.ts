import type { ScoreComponent, ScoreGrade, ScoreKey, ScoreResult } from "./types";

export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

export function gradeFor(score: number): ScoreGrade {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

/** Combine weighted components into a 0-100 weighted average. */
export function weighted(components: Pick<ScoreComponent, "value" | "weight">[]): number {
  const totalW = components.reduce((s, c) => s + c.weight, 0) || 1;
  const sum = components.reduce((s, c) => s + clamp(c.value) * c.weight, 0);
  return Math.round(clamp(sum / totalW));
}

/** Build the standard ScoreResult envelope from components. */
export function buildResult(input: {
  key: ScoreKey;
  label: string;
  components: ScoreComponent[];
  explanation: string;
  recommendation: string;
}): ScoreResult {
  // Auto-round + clamp every component value so callers can pass raw math.
  const components = input.components.map((c) => ({ ...c, value: Math.round(clamp(c.value)) }));
  const score = weighted(components);
  return {
    key: input.key,
    label: input.label,
    score,
    grade: gradeFor(score),
    components,
    explanation: input.explanation,
    recommendation: input.recommendation
  };
}

/** Log-scaled volume score: 50 → 42, 500 → 67, 5 000 → 92, 50 000 → 100. */
export function volumeScore(searchVolume: number): number {
  return clamp(Math.log10((searchVolume || 1) + 1) * 25);
}

/** Pick the component with the lowest score — the highest-leverage place to improve. */
export function weakestComponent(components: ScoreComponent[]): ScoreComponent | null {
  if (components.length === 0) return null;
  return [...components].sort((a, b) => a.value - b.value)[0];
}

/** Pick the component with the highest score — useful for "what's working" text. */
export function strongestComponent(components: ScoreComponent[]): ScoreComponent | null {
  if (components.length === 0) return null;
  return [...components].sort((a, b) => b.value - a.value)[0];
}

/** Format a 0-1 weight as a "35%" string for UI. */
export function weightPct(w: number): string {
  return `${Math.round(w * 100)}%`;
}
