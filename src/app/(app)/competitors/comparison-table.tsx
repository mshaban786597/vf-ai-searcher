"use client";
import Link from "next/link";
import { BarChart3, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, scoreColor } from "@/lib/utils";
import type { CompetitorRowUI, ComparisonProjectMetrics } from "./competitors-tabs";

type Metric = {
  key:
    | "domainAuthority" | "indexedContentCount" | "topicalCoverage"
    | "localPagesCount" | "reviewsCount" | "aiMentionRate"
    | "contentDepthScore" | "schemaQuality" | "gbpOptimizationScore";
  label: string;
  unit?: "score" | "count" | "percent";
  description: string;
};

const METRICS: Metric[] = [
  { key: "domainAuthority",      label: "Domain authority", unit: "score",   description: "0-100 estimate. Use a third-party tool (Moz DA, Ahrefs DR) and enter the value." },
  { key: "indexedContentCount",  label: "Indexed content",  unit: "count",   description: "Number of pages indexed in Google (site: search)." },
  { key: "topicalCoverage",      label: "Topical coverage", unit: "percent", description: "How fully the site covers the topic (0-100)." },
  { key: "localPagesCount",      label: "Local pages",      unit: "count",   description: "Number of city/county/service-area pages." },
  { key: "reviewsCount",         label: "Reviews",          unit: "count",   description: "Google reviews count (placeholder — wire up via GBP later)." },
  { key: "aiMentionRate",        label: "AI mention rate",  unit: "percent", description: "% of AI Visibility runs where this brand was mentioned." },
  { key: "contentDepthScore",    label: "Content depth",    unit: "score",   description: "Average page depth/quality (0-100)." },
  { key: "schemaQuality",        label: "Schema quality",   unit: "score",   description: "% of money pages with proper schema markup." },
  { key: "gbpOptimizationScore", label: "GBP optimization", unit: "score",   description: "How fully optimized the Google Business Profile is (0-100)." }
];

export function ComparisonTable({
  own, competitors
}: {
  own: ComparisonProjectMetrics;
  competitors: CompetitorRowUI[];
}) {
  // Build the row set: own brand first, then each competitor
  type Col = {
    id: string; label: string; domain: string;
    isOwn: boolean; brandColor: string;
    metrics: Record<Metric["key"], number | null>;
    href?: string;
  };

  const ownCol: Col = {
    id: "own", label: own.label, domain: own.domain,
    isOwn: true, brandColor: own.brandColor,
    metrics: {
      domainAuthority:      own.domainAuthority,
      indexedContentCount:  own.indexedContentCount,
      topicalCoverage:      own.topicalCoverage,
      localPagesCount:      own.localPagesCount,
      reviewsCount:         own.reviewsCount,
      aiMentionRate:        own.aiMentionRate,
      contentDepthScore:    own.contentDepthScore,
      schemaQuality:        own.schemaQuality,
      gbpOptimizationScore: own.gbpOptimizationScore
    }
  };

  const compCols: Col[] = competitors.map((c) => {
    const m = c.comparisonMetrics ?? {};
    return {
      id: c.id, label: c.name ?? c.domain, domain: c.domain,
      isOwn: false, brandColor: "#94a3b8",
      href: `/competitors/${c.id}`,
      metrics: {
        domainAuthority:      m.domainAuthority      ?? c.estimatedAuthority ?? null,
        indexedContentCount:  m.indexedContentCount  ?? null,
        topicalCoverage:      m.topicalCoverage      ?? null,
        localPagesCount:      m.localPagesCount      ?? null,
        reviewsCount:         m.reviewsCount         ?? null,
        aiMentionRate:        m.aiMentionRate        ?? null,
        contentDepthScore:    m.contentDepthScore    ?? null,
        schemaQuality:        m.schemaQuality        ?? null,
        gbpOptimizationScore: m.gbpOptimizationScore ?? null
      }
    };
  });

  const cols: Col[] = [ownCol, ...compCols];

  // For each metric, find the winning value (highest is better for every metric here)
  const winners: Record<Metric["key"], { value: number; ids: string[] }> = {} as any;
  for (const m of METRICS) {
    const vals = cols.map((c) => ({ id: c.id, v: c.metrics[m.key] })).filter((x) => x.v != null) as { id: string; v: number }[];
    if (vals.length === 0) { winners[m.key] = { value: -1, ids: [] }; continue; }
    const max = Math.max(...vals.map((x) => x.v));
    winners[m.key] = { value: max, ids: vals.filter((x) => x.v === max).map((x) => x.id) };
  }

  if (competitors.length === 0) {
    return (
      <Card className="p-10 text-center text-sm text-muted-foreground">
        <BarChart3 className="mx-auto mb-2 h-6 w-6 opacity-50" />
        Add at least one competitor to start comparing.
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><BarChart3 className="h-4 w-4 text-cyan-300" /> Project vs competitors</CardTitle>
        <CardDescription>
          Your project metrics are derived live from this app's data. Competitor metrics are user-entered snapshots — edit them on each competitor's detail page.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium sticky left-0 bg-secondary/30 z-10">Metric</th>
                {cols.map((c) => (
                  <th key={c.id} className="px-4 py-3 text-center font-medium">
                    <div className="flex flex-col items-center gap-1">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ background: c.brandColor }} />
                        {c.isOwn ? (
                          <span className="font-semibold text-foreground">{c.label}</span>
                        ) : (
                          <Link href={c.href!} className="font-medium hover:text-brand-300 transition-colors">{c.label}</Link>
                        )}
                      </span>
                      <span className="text-[9px] normal-case text-muted-foreground">
                        {c.isOwn ? <Badge variant="info" className="text-[9px]">our project</Badge> : <span className="font-mono">{c.domain}</span>}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {METRICS.map((m) => (
                <tr key={m.key} className="border-b border-border/40 hover:bg-secondary/20">
                  <td className="px-4 py-3 sticky left-0 bg-background/95 backdrop-blur-sm">
                    <div className="flex items-start gap-1.5">
                      <span className="font-medium">{m.label}</span>
                      <span className="group/tip relative">
                        <Info className="mt-0.5 h-3 w-3 text-muted-foreground cursor-help" />
                        <span className="pointer-events-none absolute left-4 top-0 z-20 w-64 rounded-md border border-border bg-popover px-2 py-1.5 text-[10px] text-muted-foreground opacity-0 shadow-lg transition-opacity group-hover/tip:opacity-100">
                          {m.description}
                        </span>
                      </span>
                    </div>
                  </td>
                  {cols.map((c) => {
                    const val = c.metrics[m.key];
                    const isWinner = val != null && winners[m.key].ids.includes(c.id) && winners[m.key].ids.length < cols.length;
                    return (
                      <td key={c.id} className="px-4 py-3 text-center">
                        <Cell value={val} unit={m.unit} winner={isWinner} isOwn={c.isOwn} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border/40 px-4 py-3 text-[10px] text-muted-foreground">
          Highest value per metric is highlighted. Hover the info icon next to a metric for its definition.
          Edit competitor metrics on their detail page; project metrics auto-update as you ship content + log AI runs.
        </p>
      </CardContent>
    </Card>
  );
}

function Cell({
  value, unit, winner, isOwn
}: {
  value: number | null;
  unit?: "score" | "count" | "percent";
  winner: boolean;
  isOwn: boolean;
}) {
  if (value == null) {
    return <span className="text-[11px] text-muted-foreground italic">—</span>;
  }
  const display = unit === "percent" ? `${value}%` : value.toLocaleString();
  const useScoreColor = unit === "score" || unit === "percent";
  return (
    <span className={cn(
      "inline-flex items-center justify-center gap-1.5 tabular-nums font-semibold",
      useScoreColor && scoreColor(value),
      winner && "px-2 py-0.5 rounded-md ring-1 ring-emerald-400/60 bg-emerald-500/10",
      isOwn && !winner && "text-foreground"
    )}>
      {display}
      {winner && <span className="text-[9px] uppercase tracking-wider text-emerald-300">{isOwn ? "lead" : "lead"}</span>}
    </span>
  );
}
