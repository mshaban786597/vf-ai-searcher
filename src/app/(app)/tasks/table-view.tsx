"use client";
import { useState } from "react";
import { Pencil, Trash2, CheckCircle2, Calendar, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import { STATUSES, type TaskRow } from "./task-board";
import { impactEffortMeta } from "./kanban-view";

type SortKey = "priority" | "impact" | "effort" | "due" | "updated";

export function TableView({
  tasks, onEdit, onDelete, onComplete
}: {
  tasks: TaskRow[];
  onEdit: (t: TaskRow) => void;
  onDelete: (id: string) => void;
  onComplete: (id: string) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "priority", dir: "desc" });

  const PRIORITY_WEIGHT: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
  const STATUS_ORDER: Record<string, number> = Object.fromEntries(STATUSES.map((s, i) => [s.id, i]));

  const sorted = [...tasks].sort((a, b) => {
    const dir = sort.dir === "asc" ? 1 : -1;
    switch (sort.key) {
      case "priority": return ((PRIORITY_WEIGHT[a.priority] ?? 0) - (PRIORITY_WEIGHT[b.priority] ?? 0)) * dir;
      case "impact":   return (a.impactScore - b.impactScore) * dir;
      case "effort":   return (a.effortScore - b.effortScore) * dir;
      case "due":
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return (+new Date(a.dueDate) - +new Date(b.dueDate)) * dir;
      case "updated":  return (+new Date(a.updatedAt) - +new Date(b.updatedAt)) * dir;
    }
  });

  function flip(key: SortKey) {
    setSort((s) => s.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" });
  }
  const Sortable = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <button onClick={() => flip(k)} className={cn("flex items-center gap-1 hover:text-foreground transition-colors", className)}>
      {label}
      {sort.key === k && <span className="text-foreground">{sort.dir === "desc" ? "▼" : "▲"}</span>}
    </button>
  );

  return (
    <Card>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Task</th>
                <th className="px-4 py-3 text-left font-medium">Project</th>
                <th className="px-4 py-3 text-left font-medium">Category</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium"><Sortable k="priority" label="Priority" /></th>
                <th className="px-4 py-3 text-center font-medium"><Sortable k="impact" label="Impact" className="mx-auto" /></th>
                <th className="px-4 py-3 text-center font-medium"><Sortable k="effort" label="Effort" className="mx-auto" /></th>
                <th className="px-4 py-3 text-left font-medium">Assignee</th>
                <th className="px-4 py-3 text-right font-medium"><Sortable k="due" label="Due" className="ml-auto" /></th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-sm text-muted-foreground">No tasks match these filters.</td></tr>
              )}
              {sorted.map((t) => {
                const overdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "completed";
                const ie = impactEffortMeta(t.impactScore, t.effortScore);
                return (
                  <tr key={t.id} className={cn("border-b border-border/40 transition-colors hover:bg-secondary/30", t.status === "completed" && "opacity-60")}>
                    <td className="px-4 py-3 max-w-[320px]">
                      <p className="font-medium">{t.title}</p>
                      {t.description && <p className="line-clamp-1 text-[11px] text-muted-foreground">{t.description}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {t.projectName ? (
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.projectColor ?? "#6366f1" }} />
                          {t.projectName}
                        </span>
                      ) : <span className="text-[10px] text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3"><Badge variant="muted" className="text-[10px]">{t.category}</Badge></td>
                    <td className="px-4 py-3"><Badge variant="outline" className="capitalize text-[10px]">{(STATUS_ORDER[t.status] != null) ? t.status.replace("_", " ") : t.status}</Badge></td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={t.priority === "critical" ? "destructive" : t.priority === "high" ? "warning" : t.priority === "medium" ? "info" : "muted"}
                        className="capitalize text-[10px]"
                      >{t.priority}</Badge>
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums">
                      <span className={cn("inline-flex items-center gap-1", ie.cls.split(" ").find((c) => c.startsWith("text-")))}>
                        <Zap className="h-2.5 w-2.5" /> {t.impactScore}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums">{t.effortScore}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{t.assignedTo ?? "—"}</td>
                    <td className={cn("px-4 py-3 text-right text-xs tabular-nums", overdue && "text-rose-300 font-medium")}>
                      {t.dueDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-2.5 w-2.5" /> {formatDate(t.dueDate)}{overdue && " · overdue"}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-0.5">
                        {t.status !== "completed" && (
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-300" title="Mark complete"
                                  onClick={() => onComplete(t.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit" onClick={() => onEdit(t)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-300" title="Delete" onClick={() => onDelete(t.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border/40 px-4 py-3 text-[10px] text-muted-foreground">
          {sorted.length} task{sorted.length === 1 ? "" : "s"} · sorted by {sort.key} {sort.dir === "desc" ? "↓" : "↑"} · click any column to re-sort.
        </p>
      </CardContent>
    </Card>
  );
}
