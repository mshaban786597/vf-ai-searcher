// Plain (non-"use client") module — safe to import from both server
// components and client components.
//
// Why split this out: when a Server Component imports a named export
// from a "use client" module, Next.js' RSC bundler replaces the export
// with a client-reference proxy. Array methods like .find() / .map()
// then throw at runtime ("RANGES.find is not a function").
//
// Keep the data + pure helpers here, and the React component in
// date-range.tsx ("use client").

export interface DateRange {
  id: string;
  label: string;
  days: number | null;  // null = "all time"
}

export const RANGES: DateRange[] = [
  { id: "7d",  label: "7 Days",   days: 7 },
  { id: "30d", label: "30 Days",  days: 30 },
  { id: "90d", label: "90 Days",  days: 90 },
  { id: "all", label: "All time", days: null }
];

export type RangeId = "7d" | "30d" | "90d" | "all";

/** Defensive accessor — guarantees an array even if a bundler swap ever
 *  resurfaces the original bug. */
export function getRanges(): DateRange[] {
  return Array.isArray(RANGES) ? RANGES : [];
}

/** Look up a range by id; falls back to the 30d default. */
export function findRange(id: string | undefined): DateRange {
  const list = getRanges();
  return list.find((r) => r.id === id) ?? list.find((r) => r.id === "30d") ?? list[0];
}

/** Returns the Date the range starts at (or null for "all time"). */
export function rangeStart(id: string | undefined): Date | null {
  const r = findRange(id);
  if (!r || r.days == null) return null;
  return new Date(Date.now() - r.days * 86400000);
}
