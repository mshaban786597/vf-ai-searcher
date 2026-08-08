"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Wand2, Loader2, X, Search, Sparkles, Swords, FileText, ChevronRight, Plus, Zap, Check
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getAutomatedSuggestions, type AutomatedSuggestion } from "@/app/actions/task-automation";
import { bulkCreateTasks } from "@/app/actions/tasks";

const SOURCE_META: Record<AutomatedSuggestion["source"], { label: string; icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  keyword:    { label: "Keyword gap",        icon: Search,    cls: "border-cyan-500/40 bg-cyan-500/10 text-cyan-200" },
  ai_test:    { label: "AI visibility gap",  icon: Sparkles,  cls: "border-violet-500/40 bg-violet-500/10 text-violet-200" },
  competitor: { label: "Competitor signal",  icon: Swords,    cls: "border-rose-500/40 bg-rose-500/10 text-rose-200" },
  content:    { label: "Content pipeline",   icon: FileText,  cls: "border-amber-500/40 bg-amber-500/10 text-amber-200" }
};

export function AutomationPanel({
  projectId, onClose, existingProjectName
}: {
  projectId: string;
  onClose: () => void;
  existingProjectName?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [pending, start] = useTransition();
  const [suggestions, setSuggestions] = useState<AutomatedSuggestion[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAutomatedSuggestions(projectId)
      .then((s) => { if (!cancelled) { setSuggestions(s); setPicked(new Set(s.map((_, i) => i))); } })
      .catch((err) => toast.error("Failed to load suggestions", { description: err?.message }))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [projectId]);

  const filtered = suggestions
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => sourceFilter === "all" || s.source === sourceFilter);

  function toggle(idx: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      return next;
    });
  }
  function toggleAll() {
    if (filtered.every(({ i }) => picked.has(i))) {
      setPicked((prev) => {
        const next = new Set(prev);
        for (const { i } of filtered) next.delete(i);
        return next;
      });
    } else {
      setPicked((prev) => {
        const next = new Set(prev);
        for (const { i } of filtered) next.add(i);
        return next;
      });
    }
  }

  function commit() {
    const chosen = [...picked].map((i) => suggestions[i]).filter(Boolean);
    if (chosen.length === 0) {
      toast.error("Pick at least one suggestion.");
      return;
    }
    start(async () => {
      try {
        const count = await bulkCreateTasks(projectId, chosen.map((s) => ({
          title: s.title,
          description: s.description,
          category: s.category,
          priority: s.priority,
          impactScore: s.impactScore,
          effortScore: s.effortScore
        })));
        toast.success(`Created ${count} task${count === 1 ? "" : "s"}`, { description: "Dropped on the Backlog column." });
        onClose();
        router.refresh();
      } catch (err: any) {
        toast.error("Bulk create failed", { description: err?.message });
      }
    });
  }

  const allPickedInFilter = filtered.length > 0 && filtered.every(({ i }) => picked.has(i));
  const counts: Record<string, number> = { all: suggestions.length };
  for (const s of suggestions) counts[s.source] = (counts[s.source] ?? 0) + 1;

  return (
    <Card className="mb-4 relative overflow-hidden border-brand-500/30">
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl" />
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base"><Wand2 className="h-4 w-4 text-amber-300" /> Generate tasks from gaps</CardTitle>
            <CardDescription className="text-xs">
              Scans {existingProjectName ? <span className="font-semibold text-foreground">{existingProjectName}</span> : "the active project"} for striking-distance keywords, missing AI citations, competitor opportunities, and stale content. Pick the ones to ship.
            </CardDescription>
          </div>
          <Button size="icon" variant="ghost" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* source filter chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "keyword", "ai_test", "competitor", "content"] as const).map((k) => {
            const active = sourceFilter === k;
            const label = k === "all" ? "All" : SOURCE_META[k].label;
            const Icon = k === "all" ? Wand2 : SOURCE_META[k].icon;
            return (
              <button
                key={k} type="button" onClick={() => setSourceFilter(k)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                  active ? "border-brand-500/50 bg-brand-500/10 text-foreground" : "border-border bg-secondary/40 text-muted-foreground hover:border-brand-500/40"
                )}
              >
                <Icon className="h-3 w-3" />
                {label}
                <Badge variant="muted" className="text-[9px]">{counts[k] ?? 0}</Badge>
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-2">
            {!loading && filtered.length > 0 && (
              <Button variant="ghost" size="sm" onClick={toggleAll} className="gap-1.5">
                <Check className="h-3.5 w-3.5" /> {allPickedInFilter ? "Clear" : "Pick all"}
              </Button>
            )}
            <Button onClick={commit} disabled={pending || picked.size === 0} className="gap-2">
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Create {picked.size} task{picked.size === 1 ? "" : "s"}
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="rounded-md border border-dashed border-border/60 px-3 py-8 text-center text-xs text-muted-foreground">
            <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin" /> Scanning project signals…
          </p>
        ) : suggestions.length === 0 ? (
          <p className="rounded-md border border-dashed border-border/60 px-3 py-8 text-center text-xs text-muted-foreground">
            Nothing to suggest — your keywords / AI tests / content / competitors don't show actionable gaps right now.
          </p>
        ) : filtered.length === 0 ? (
          <p className="rounded-md border border-dashed border-border/60 px-3 py-8 text-center text-xs text-muted-foreground">No suggestions in this category.</p>
        ) : (
          <ul className="space-y-2">
            {filtered.map(({ s, i }) => {
              const meta = SOURCE_META[s.source];
              const Icon = meta.icon;
              const checked = picked.has(i);
              return (
                <li key={i}>
                  <label className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                    checked ? "border-brand-500/40 bg-brand-500/5" : "border-border/40 bg-secondary/20 hover:bg-secondary/40"
                  )}>
                    <input
                      type="checkbox" checked={checked} onChange={() => toggle(i)}
                      className="mt-1 h-4 w-4 accent-brand-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className={cn("gap-1 text-[10px]", meta.cls)}>
                          <Icon className="h-3 w-3" /> {meta.label}
                        </Badge>
                        <Badge variant="muted" className="text-[10px]">{s.category}</Badge>
                        <Badge
                          variant={s.priority === "critical" ? "destructive" : s.priority === "high" ? "warning" : s.priority === "medium" ? "info" : "muted"}
                          className="text-[10px] capitalize"
                        >{s.priority}</Badge>
                        <Badge variant="muted" className="text-[10px] gap-1">
                          <Zap className="h-2.5 w-2.5" /> I{s.impactScore} · E{s.effortScore}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground italic">from "{s.sourceLabel}"</span>
                      </div>
                      <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium leading-snug">
                        <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-brand-300" />{s.title}
                      </p>
                      <p className="mt-0.5 ml-4 text-[11px] text-muted-foreground">{s.description}</p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
