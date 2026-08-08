"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Wand2, Sparkles, Plus, ChevronRight, TrendingUp, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { previewGaps, runGapFinder } from "@/app/actions/gap-finder";
import { cn } from "@/lib/utils";

type ParsedGap = {
  source: string;
  kind: "strength" | "weakness";
  category: string;
  priority: string;
  taskTitle: string;
  taskDescription: string;
};

export function GapFinderPanel({ competitorId, competitorLabel }: { competitorId: string; competitorLabel: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [previewing, setPreviewing] = useState(false);
  const [strengths, setStrengths] = useState("");
  const [weaknesses, setWeaknesses] = useState("");
  const [preview, setPreview] = useState<ParsedGap[] | null>(null);

  async function onPreview() {
    if (!strengths.trim() && !weaknesses.trim()) {
      toast.error("Add at least one strength or weakness first.");
      return;
    }
    setPreviewing(true);
    try {
      const gaps = await previewGaps({ strengths, weaknesses });
      setPreview(gaps);
      if (gaps.length === 0) toast.info("Nothing to preview yet.");
    } catch (err: any) {
      toast.error("Preview failed", { description: err?.message });
    } finally { setPreviewing(false); }
  }

  function onRun() {
    if (!strengths.trim() && !weaknesses.trim()) {
      toast.error("Add at least one strength or weakness first.");
      return;
    }
    start(async () => {
      try {
        const result = await runGapFinder({ competitorId, strengths, weaknesses });
        toast.success(`Created ${result.tasksCreated} task${result.tasksCreated === 1 ? "" : "s"}`, {
          description: "Tasks added to the Backlog column of the Task Board.",
          action: { label: "Open board", onClick: () => router.push("/tasks") }
        });
        setStrengths(""); setWeaknesses(""); setPreview(null);
        router.refresh();
      } catch (err: any) {
        toast.error("Failed", { description: err?.message });
      }
    });
  }

  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-amber-500/10 blur-2xl" />
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm"><Wand2 className="h-4 w-4 text-amber-300" /> Gap Finder</CardTitle>
        <CardDescription className="text-xs">
          List what <span className="font-semibold text-foreground">{competitorLabel}</span> does well and where they're weak.
          The Gap Finder turns each line into a tagged, prioritized task on the Backlog.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="strengths" className="flex items-center gap-1.5">
              <TrendingUp className="h-3 w-3 text-emerald-300" /> Their strengths
              <span className="ml-1 text-[10px] text-muted-foreground">(things to match or beat)</span>
            </Label>
            <Textarea
              id="strengths" rows={5}
              value={strengths} onChange={(e) => setStrengths(e.target.value)}
              placeholder={`One per line, e.g.\nMore city pages than us\nBetter Google reviews count\nCited in ChatGPT for our money keyword\nLonger blog posts (~2,500 words)\nFAQ schema on every page`}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="weaknesses" className="flex items-center gap-1.5">
              <AlertTriangle className="h-3 w-3 text-rose-300" /> Their weaknesses
              <span className="ml-1 text-[10px] text-muted-foreground">(wedges to exploit)</span>
            </Label>
            <Textarea
              id="weaknesses" rows={5}
              value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)}
              placeholder={`One per line, e.g.\nNo city pages for North Austin\nMissing FAQPage schema\nThin GBP — no posts or services list\nNo comparison pages`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] text-muted-foreground">
            Each parsed line creates one Task linked to this project, prefixed <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">[vs {competitorLabel}]</code>.
            Lines are also stored as Strengths → Opportunities / Weaknesses on this competitor.
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onPreview} disabled={previewing || pending} className="gap-1.5">
              {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Preview
            </Button>
            <Button type="button" onClick={onRun} disabled={pending} className="gap-1.5">
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Generate tasks
            </Button>
          </div>
        </div>

        {preview && preview.length > 0 && (
          <div className="rounded-xl border border-border bg-secondary/20 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Preview · {preview.length} task{preview.length === 1 ? "" : "s"} will be created
            </p>
            <ul className="space-y-2">
              {preview.map((g, i) => (
                <li key={i} className="rounded-md border border-border/40 bg-background/40 p-3">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge variant={g.kind === "strength" ? "success" : "destructive"} className="text-[10px] capitalize">
                      {g.kind}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">{g.category}</Badge>
                    <Badge
                      variant={g.priority === "critical" ? "destructive" : g.priority === "high" ? "warning" : g.priority === "medium" ? "info" : "muted"}
                      className={cn("text-[10px] capitalize")}
                    >{g.priority}</Badge>
                    <span className="text-[10px] text-muted-foreground italic truncate">"{g.source}"</span>
                  </div>
                  <p className="flex items-start gap-1.5 text-xs font-medium leading-snug">
                    <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-brand-300" /> {g.taskTitle}
                  </p>
                  <p className="mt-0.5 ml-4 text-[11px] text-muted-foreground">{g.taskDescription}</p>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Looks good?</span>
              <Link href="/tasks" className="text-brand-300 hover:underline">Open the Task Board →</Link>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
