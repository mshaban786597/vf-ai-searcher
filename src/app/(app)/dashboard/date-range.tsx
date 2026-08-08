"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Calendar, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getRanges, type RangeId } from "./date-range-config";

// Re-export so existing client-side imports of these names from this file
// keep working without churn.
export { RANGES, rangeStart, findRange, getRanges } from "./date-range-config";
export type { RangeId, DateRange } from "./date-range-config";

export function DateRangeSelector({ value }: { value: RangeId }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  function pick(id: RangeId) {
    const sp = new URLSearchParams(params?.toString() ?? "");
    sp.set("range", id);
    start(() => router.push(`/dashboard?${sp.toString()}`, { scroll: false }));
  }

  const items = getRanges();

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/40 p-1">
      <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-muted-foreground" />
      {items.map((r) => (
        <Button
          key={r.id}
          size="sm"
          variant="ghost"
          onClick={() => pick(r.id as RangeId)}
          className={cn(
            "h-7 px-2.5 text-xs",
            value === r.id && "bg-card text-foreground shadow-sm"
          )}
        >
          {r.label}
        </Button>
      ))}
      {pending && <Loader2 className="ml-1 mr-2 h-3.5 w-3.5 animate-spin text-muted-foreground" />}
    </div>
  );
}
