"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Wand2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { createReportAutoPopulated } from "@/app/actions/reports";

export function NewReportForm({
  projectId, defaultMonth, defaultTitle, existingMonths
}: {
  projectId: string;
  defaultMonth: string;
  defaultTitle: string;
  existingMonths: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [month, setMonth] = useState(defaultMonth);
  const [title, setTitle] = useState(defaultTitle);

  const monthExists = existingMonths.includes(month);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (monthExists) return;
    start(async () => {
      try {
        const r = await createReportAutoPopulated({ projectId, month, title });
        toast.success("Report generated", { description: "Opening preview…" });
        router.push(`/reports/${r.id}`);
      } catch (err: any) {
        toast.error("Failed to generate report", { description: err?.message });
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="month">Report month</Label>
          <Input
            id="month" name="month" type="month"
            value={month} onChange={(e) => setMonth(e.target.value)}
            required
          />
          {monthExists && (
            <p className="flex items-center gap-1 text-[11px] text-amber-300">
              <AlertTriangle className="h-3 w-3" />
              A report for this month already exists. Open it from the Reports list or pick a different month.
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Report title</Label>
          <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-secondary/30 p-4">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">What will be auto-populated</p>
        <ul className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
          <li>· Executive Summary (with month-over-month deltas)</li>
          <li>· Score Snapshot (vs previous report)</li>
          <li>· Keyword Performance (top 3 / 10 / 20, winners + losers)</li>
          <li>· Content Progress (published, updated, briefs, refresh)</li>
          <li>· AI Visibility (mention + citation rates, missing entities)</li>
          <li>· Completed Work (tasks closed in the month)</li>
          <li>· Next Month Roadmap (top opportunities, bucketed)</li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="muted">All sections editable after generation.</Badge>
        <Button type="submit" disabled={pending || monthExists} className="gap-2 min-w-[180px]">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          Generate report
        </Button>
      </div>
    </form>
  );
}
