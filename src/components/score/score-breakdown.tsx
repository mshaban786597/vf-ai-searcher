"use client";
import { Info, ChevronRight, Lightbulb } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { cn, scoreColor } from "@/lib/utils";
import type { ScoreResult } from "@/lib/scoring/types";

const GRADE_CLS: Record<string, string> = {
  A: "text-emerald-300", B: "text-cyan-300", C: "text-amber-300",
  D: "text-orange-300", F: "text-rose-300"
};

/**
 * Click target that surfaces the full ScoreResult breakdown in a popover:
 * weighted components with progress bars + evidence + tip per component +
 * overall explanation + the highest-leverage recommendation.
 */
export function ScoreBreakdown({
  result,
  trigger,
  side = "bottom"
}: {
  result: ScoreResult;
  trigger?: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="Score breakdown"
          >
            <Info className="h-3 w-3" />
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent side={side} className="w-[360px]">
        <header className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{result.label}</p>
            <p className={cn("text-2xl font-semibold tabular-nums leading-none", scoreColor(result.score))}>
              {result.score}<span className="text-xs text-muted-foreground">/100</span>
            </p>
          </div>
          <span className={cn("inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-secondary/60 text-sm font-bold", GRADE_CLS[result.grade])}>
            {result.grade}
          </span>
        </header>

        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{result.explanation}</p>

        <div className="space-y-2.5 border-t border-border/40 pt-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Components</p>
          {result.components.map((c) => (
            <div key={c.key}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="font-medium">{c.label}</span>
                  <Badge variant="muted" className="text-[9px] tabular-nums">{Math.round(c.weight * 100)}%</Badge>
                </span>
                <span className={cn("tabular-nums font-semibold", scoreColor(c.value))}>{c.value}</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-secondary">
                <div className={cn(
                  "h-full rounded-full",
                  c.value >= 80 ? "bg-emerald-400" : c.value >= 60 ? "bg-amber-400" : c.value >= 40 ? "bg-orange-400" : "bg-rose-400"
                )} style={{ width: `${c.value}%` }} />
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">{c.evidence}</p>
              {c.tip && (
                <p className="mt-0.5 flex items-start gap-1 text-[10px] text-brand-300">
                  <ChevronRight className="mt-0.5 h-2.5 w-2.5 shrink-0" /> {c.tip}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5">
          <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
            <Lightbulb className="h-3 w-3" /> Top recommendation
          </p>
          <p className="text-xs leading-relaxed text-amber-100/90">{result.recommendation}</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Standalone compact display — used inside score cards. Adds an Info icon
 *  next to the label that opens the breakdown popover.  */
export function ScoreInfoIcon({ result }: { result: ScoreResult }) {
  return (
    <ScoreBreakdown
      result={result}
      trigger={
        <button
          type="button"
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:text-foreground"
          aria-label={`${result.label} breakdown`}
        >
          <Info className="h-3 w-3" />
        </button>
      }
    />
  );
}
