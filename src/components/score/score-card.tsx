import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowDownRight, ArrowUpRight, LucideIcon, Minus } from "lucide-react";
import { cn, scoreColor } from "@/lib/utils";
import { ScoreInfoIcon } from "./score-breakdown";
import type { ScoreResult } from "@/lib/scoring/types";

export function ScoreCard({
  label,
  value,
  delta,
  hint,
  icon: Icon,
  accent = "brand",
  breakdown
}: {
  label: string;
  value: number;
  delta?: number;
  hint?: string;
  icon?: LucideIcon;
  accent?: "brand" | "cyan" | "emerald" | "amber" | "rose" | "violet";
  /** Optional rich breakdown — surfaces an info icon that opens a popover. */
  breakdown?: ScoreResult;
}) {
  const accentMap: Record<string, string> = {
    brand: "from-brand-500/20 text-brand-200",
    cyan: "from-cyan-500/20 text-cyan-200",
    emerald: "from-emerald-500/20 text-emerald-200",
    amber: "from-amber-500/20 text-amber-200",
    rose: "from-rose-500/20 text-rose-200",
    violet: "from-violet-500/20 text-violet-200"
  };
  return (
    <Card className="relative overflow-hidden p-5 shine">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
            {breakdown && <ScoreInfoIcon result={breakdown} />}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={cn("text-3xl font-semibold tabular-nums", scoreColor(value))}>{value}</span>
            <span className="text-xs text-muted-foreground">/100</span>
          </div>
        </div>
        {Icon && (
          <div className={cn("grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br to-transparent ring-1 ring-border", accentMap[accent])}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <Progress value={value} className="mt-3 h-1.5" />
      <div className="mt-3 flex items-center justify-between text-xs">
        {delta != null ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5",
              delta > 0
                ? "bg-emerald-500/10 text-emerald-300"
                : delta < 0
                ? "bg-rose-500/10 text-rose-300"
                : "bg-muted text-muted-foreground"
            )}
          >
            {delta > 0 ? <ArrowUpRight className="h-3 w-3" /> : delta < 0 ? <ArrowDownRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
            {delta > 0 ? `+${delta}` : delta} pts
          </span>
        ) : <span />}
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </div>
    </Card>
  );
}
