"use client";
import { useEffect, useState, useTransition } from "react";
import {
  Activity, Loader2, RefreshCw, FolderKanban, Search, Sparkles, FileText,
  Swords, KanbanSquare, FileBarChart2, Settings as SettingsIcon, Globe, Plus,
  Pencil, Trash2, ArrowRightLeft, Send
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import { getRecentActivity, type ActivityFeedItem } from "@/app/actions/activity";

const ENTITY_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  project: FolderKanban, keyword: Search, ai_test: Sparkles, ai_result: Sparkles,
  content_item: FileText, content_brief: FileText, competitor: Swords,
  task: KanbanSquare, report: FileBarChart2, report_section: FileBarChart2,
  agency: SettingsIcon, integration: Globe
};

const ACTION_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  created: Plus, updated: Pencil, deleted: Trash2,
  status_changed: ArrowRightLeft, moved: ArrowRightLeft,
  exported: Send, synced: RefreshCw
};

const ACTION_CLS: Record<string, string> = {
  created: "text-emerald-300", updated: "text-cyan-300",
  deleted: "text-rose-300", status_changed: "text-amber-300",
  moved: "text-amber-300", exported: "text-violet-300", synced: "text-brand-300"
};

export function ActivityLogPanel() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ActivityFeedItem[]>([]);
  const [pending, start] = useTransition();
  const [loadedOnce, setLoadedOnce] = useState(false);

  function refresh() {
    start(async () => {
      try {
        const r = await getRecentActivity(40);
        setItems(r);
        setLoadedOnce(true);
      } catch { setItems([]); }
    });
  }

  // Lazy-load on first open
  useEffect(() => { if (open && !loadedOnce) refresh(); }, [open, loadedOnce]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="icon" variant="ghost" aria-label="Activity log" title="Activity log (recent changes)">
          <Activity className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="!w-[420px] p-0">
        <SheetHeader className="border-b border-border">
          <div className="flex items-center justify-between gap-3">
            <div>
              <SheetTitle className="flex items-center gap-2"><Activity className="h-4 w-4 text-emerald-300" /> Activity log</SheetTitle>
              <SheetDescription>Every change anyone has made — pulled from the activity_logs table.</SheetDescription>
            </div>
            <Button size="icon" variant="ghost" onClick={refresh} disabled={pending} title="Refresh">
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </SheetHeader>

        <div className="h-[calc(100vh-88px)] overflow-y-auto">
          {!loadedOnce && pending && (
            <div className="grid place-items-center py-16 text-xs text-muted-foreground">
              <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" /> Loading recent activity…
            </div>
          )}
          {loadedOnce && items.length === 0 && (
            <div className="grid place-items-center py-16 text-center text-xs text-muted-foreground">
              <Activity className="mx-auto mb-2 h-5 w-5 opacity-50" />
              No activity yet. Make a change anywhere in the app and it will appear here.
            </div>
          )}
          <ul className="divide-y divide-border/40">
            {items.map((it) => {
              const EntityIcon = ENTITY_ICON[it.entityType] ?? Activity;
              const ActIcon = ACTION_ICON[it.action] ?? Activity;
              return (
                <li key={it.id} className="px-4 py-3 hover:bg-secondary/30">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary/60">
                      <EntityIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs">
                        <span className={cn("font-medium capitalize", ACTION_CLS[it.action])}>{it.action.replace("_", " ")}</span>
                        <span className="text-muted-foreground"> · </span>
                        <span className="font-medium text-foreground/90">{it.entityType.replace("_", " ")}</span>
                      </p>
                      <ActIcon className={cn("hidden", ACTION_CLS[it.action])} />
                      {Object.keys(it.changes).length > 0 && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground font-mono">
                          {Object.entries(it.changes).slice(0, 3).map(([k, v]) => `${k}: ${formatChange(v)}`).join(" · ")}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        {it.projectName && (
                          <span className="inline-flex items-center gap-1">
                            <span className="h-1 w-1 rounded-full" style={{ background: it.projectColor ?? "#6366f1" }} />
                            {it.projectName}
                          </span>
                        )}
                        {it.userName && <span>· {it.userName}</span>}
                        <span>· {formatDate(it.createdAt)}</span>
                        <span className="opacity-60">{new Date(it.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {items.length > 0 && (
            <p className="border-t border-border/40 px-4 py-3 text-center text-[10px] text-muted-foreground">
              Showing {items.length} most recent · refresh for the latest
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function formatChange(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "string") return v.length > 40 ? v.slice(0, 39) + "…" : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try { return JSON.stringify(v).slice(0, 60); } catch { return "[obj]"; }
}

// Generic Badge unused placeholder kept to avoid tree-shake removing the import in some setups.
export const _activityBadge = Badge;
