"use client";
import { useState } from "react";
import {
  Pencil, Trash2, CheckCircle2, Calendar, Zap, ChevronLeft, ChevronRight,
  Lightbulb, AlertOctagon, ListChecks, Activity, BookOpen, GripVertical
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import { STATUSES, type TaskRow } from "./task-board";

const COLUMN_META: Record<string, { tint: string; icon: React.ComponentType<{ className?: string }> }> = {
  backlog:     { tint: "from-muted-foreground/10", icon: Lightbulb },
  priority:    { tint: "from-rose-500/15",         icon: AlertOctagon },
  in_progress: { tint: "from-amber-500/15",        icon: Activity },
  review:      { tint: "from-cyan-500/15",         icon: ListChecks },
  completed:   { tint: "from-emerald-500/15",      icon: BookOpen }
};

export function KanbanView({
  tasks, onMove, onEdit, onDelete, onComplete
}: {
  tasks: TaskRow[];
  onMove: (id: string, status: string) => void;
  onEdit: (t: TaskRow) => void;
  onDelete: (id: string) => void;
  onComplete: (id: string) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  function onDragStart(e: React.DragEvent<HTMLDivElement>, t: TaskRow) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/task-id", t.id);
    e.dataTransfer.setData("text/task-status", t.status);
    setDragging(t.id);
  }
  function onDragEnd() {
    setDragging(null);
    setDragOver(null);
  }
  function onColumnDragOver(e: React.DragEvent<HTMLDivElement>, status: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOver !== status) setDragOver(status);
  }
  function onColumnDrop(e: React.DragEvent<HTMLDivElement>, status: string) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/task-id");
    const from = e.dataTransfer.getData("text/task-status");
    setDragging(null);
    setDragOver(null);
    if (!id || from === status) return;
    onMove(id, status);
  }

  return (
    <div className="grid gap-3 lg:grid-cols-5">
      {STATUSES.map((col) => {
        const items = tasks.filter((t) => t.status === col.id);
        const meta = COLUMN_META[col.id];
        const Icon = meta.icon;
        const isOver = dragOver === col.id;
        return (
          <div
            key={col.id}
            onDragOver={(e) => onColumnDragOver(e, col.id)}
            onDragLeave={() => setDragOver((s) => s === col.id ? null : s)}
            onDrop={(e) => onColumnDrop(e, col.id)}
            className={cn(
              "glass rounded-2xl border p-3 bg-gradient-to-b to-transparent flex flex-col min-h-[420px] transition-all",
              meta.tint,
              isOver
                ? "border-brand-500/60 ring-2 ring-brand-500/30 scale-[1.01]"
                : "border-border/40"
            )}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                <Icon className="h-3 w-3 text-muted-foreground" /> {col.label}
              </p>
              <Badge variant="muted" className="text-[10px]">{items.length}</Badge>
            </div>
            <div className="space-y-2 flex-1">
              {items.length === 0 && (
                <div className={cn(
                  "rounded-lg border border-dashed px-3 py-8 text-center text-[10px] text-muted-foreground transition-colors",
                  isOver ? "border-brand-500/60 bg-brand-500/5 text-brand-200" : "border-border/40"
                )}>
                  {isOver ? "Drop here" : "Empty"}
                </div>
              )}
              {items.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  onDragStart={(e) => onDragStart(e, t)}
                  onDragEnd={onDragEnd}
                  isDragging={dragging === t.id}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onComplete={onComplete}
                  onMove={onMove}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TaskCard({
  task, onDragStart, onDragEnd, isDragging, onEdit, onDelete, onComplete, onMove
}: {
  task: TaskRow;
  onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  isDragging: boolean;
  onEdit: (t: TaskRow) => void;
  onDelete: (id: string) => void;
  onComplete: (id: string) => void;
  onMove: (id: string, status: string) => void;
}) {
  const idx = STATUSES.findIndex((c) => c.id === task.status);
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "completed";
  const ie = impactEffortMeta(task.impactScore, task.effortScore);

  return (
    <Card
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group !rounded-lg !p-0 overflow-hidden cursor-grab active:cursor-grabbing transition-all",
        isDragging && "opacity-50 rotate-1"
      )}
    >
      <div className="p-3 pb-2">
        <div className="mb-1.5 flex items-start justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <GripVertical className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            <Badge variant="muted" className="text-[9px] uppercase tracking-wider">{task.category}</Badge>
          </div>
          <Badge
            variant={task.priority === "critical" ? "destructive" : task.priority === "high" ? "warning" : task.priority === "medium" ? "info" : "muted"}
            className="text-[9px] capitalize"
          >{task.priority}</Badge>
        </div>
        <p className="text-sm font-medium leading-snug">{task.title}</p>
        {task.description && <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{task.description}</p>}

        {task.projectName && (
          <div className="mt-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: task.projectColor ?? "#6366f1" }} />
            {task.projectName}
          </div>
        )}

        {/* Impact / Effort */}
        <div className="mt-2 flex items-center gap-1.5">
          <span className={cn(
            "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-medium",
            ie.cls
          )} title={ie.title}>
            <Zap className="h-2.5 w-2.5" />
            I{task.impactScore} · E{task.effortScore}
            <span className="ml-0.5 opacity-80">· {ie.label}</span>
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
          {task.assignedTo && <span className="truncate">@{task.assignedTo.slice(0, 8)}</span>}
          {task.dueDate && (
            <span className={cn("flex items-center gap-1", overdue && "text-rose-300 font-medium")}>
              <Calendar className="h-2.5 w-2.5" /> {formatDate(task.dueDate)}{overdue && " · overdue"}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-1 border-t border-border/40 px-2 py-1.5 opacity-60 transition-opacity group-hover:opacity-100">
        <div className="flex gap-0.5">
          {idx > 0 && (
            <Button size="icon" variant="ghost" className="h-6 w-6" title="Move back"
                    onClick={() => onMove(task.id, STATUSES[idx - 1].id)}>
              <ChevronLeft className="h-3 w-3" />
            </Button>
          )}
          {idx < STATUSES.length - 1 && (
            <Button size="icon" variant="ghost" className="h-6 w-6" title="Move forward"
                    onClick={() => onMove(task.id, STATUSES[idx + 1].id)}>
              <ChevronRight className="h-3 w-3" />
            </Button>
          )}
          {task.status !== "completed" && (
            <Button size="icon" variant="ghost" className="h-6 w-6 text-emerald-300" title="Mark complete"
                    onClick={() => onComplete(task.id)}>
              <CheckCircle2 className="h-3 w-3" />
            </Button>
          )}
        </div>
        <div className="flex gap-0.5">
          <Button size="icon" variant="ghost" className="h-6 w-6" title="Edit" onClick={() => onEdit(task)}>
            <Pencil className="h-3 w-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-6 w-6 text-rose-300" title="Delete" onClick={() => onDelete(task.id)}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Impact vs effort → 4-quadrant categorization for the badge. */
export function impactEffortMeta(impact: number, effort: number) {
  const highImpact = impact >= 7;
  const lowEffort  = effort <= 4;
  if (highImpact && lowEffort)   return { label: "Quick Win",    cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200", title: "High impact, low effort — do this first." };
  if (highImpact && !lowEffort)  return { label: "Big Bet",      cls: "border-amber-500/40 bg-amber-500/10 text-amber-200",      title: "High impact, high effort — plan carefully." };
  if (!highImpact && lowEffort)  return { label: "Filler",       cls: "border-cyan-500/40 bg-cyan-500/10 text-cyan-200",         title: "Low impact, low effort — do when you have slack." };
  return                                  { label: "Time Sink",   cls: "border-rose-500/40 bg-rose-500/10 text-rose-200",         title: "Low impact, high effort — defer or kill." };
}
