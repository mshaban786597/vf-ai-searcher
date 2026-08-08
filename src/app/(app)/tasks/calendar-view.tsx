"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, AlertTriangle, Calendar as CalendarIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import type { TaskRow } from "./task-board";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarView({
  tasks, onEdit
}: {
  tasks: TaskRow[];
  onEdit: (t: TaskRow) => void;
}) {
  const today = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const grid = useMemo(() => buildMonthGrid(cursor), [cursor]);
  const dueTasks = useMemo(() => tasks.filter((t) => t.dueDate != null), [tasks]);

  function tasksOn(d: Date): TaskRow[] {
    const iso = isoDate(d);
    return dueTasks.filter((t) => t.dueDate && isoDate(new Date(t.dueDate)) === iso);
  }

  const upcoming = useMemo(() => {
    const start = today; const end = new Date(); end.setDate(end.getDate() + 14);
    return dueTasks
      .filter((t) => {
        if (!t.dueDate) return false;
        const d = new Date(t.dueDate);
        return d >= startOfDay(start) && d <= end && t.status !== "completed";
      })
      .sort((a, b) => +new Date(a.dueDate!) - +new Date(b.dueDate!));
  }, [dueTasks, today]);

  const overdue = useMemo(() =>
    dueTasks.filter((t) => t.dueDate && new Date(t.dueDate) < startOfDay(today) && t.status !== "completed")
            .sort((a, b) => +new Date(a.dueDate!) - +new Date(b.dueDate!)),
  [dueTasks, today]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Calendar */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarIcon className="h-4 w-4 text-cyan-300" />
              {cursor.toLocaleString("en-US", { month: "long", year: "numeric" })}
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs"
                      onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}>
                Today
              </Button>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <CardDescription className="text-xs">Click a task chip to edit. Calendar is a read view today — drag-scheduling ships next.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1 text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
            {WEEKDAY_LABELS.map((d) => (
              <div key={d} className="px-2 py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map(({ date, inMonth }, i) => {
              const dayTasks = tasksOn(date);
              const isToday = isoDate(date) === isoDate(today);
              return (
                <div key={i} className={cn(
                  "min-h-[88px] rounded-md border border-border/40 bg-secondary/10 p-1.5 flex flex-col gap-1 transition-colors",
                  !inMonth && "opacity-40",
                  isToday && "border-brand-500/50 bg-brand-500/5 ring-1 ring-brand-500/30"
                )}>
                  <div className="flex items-center justify-between">
                    <span className={cn("text-[10px] tabular-nums", isToday && "font-bold text-brand-200")}>
                      {date.getDate()}
                    </span>
                    {dayTasks.length > 0 && <span className="text-[9px] text-muted-foreground tabular-nums">{dayTasks.length}</span>}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {dayTasks.slice(0, 2).map((t) => {
                      const isOverdue = t.dueDate && new Date(t.dueDate) < startOfDay(today) && t.status !== "completed";
                      return (
                        <button
                          key={t.id}
                          onClick={() => onEdit(t)}
                          className={cn(
                            "truncate rounded-sm px-1.5 py-0.5 text-left text-[10px] transition-colors",
                            t.status === "completed" ? "bg-emerald-500/15 text-emerald-200/80 line-through" :
                            isOverdue ? "bg-rose-500/15 text-rose-200" :
                            t.priority === "critical" ? "bg-rose-500/15 text-rose-200" :
                            t.priority === "high" ? "bg-amber-500/15 text-amber-200" :
                            "bg-brand-500/15 text-brand-200"
                          )}
                          title={t.title}
                        >
                          {t.title}
                        </button>
                      );
                    })}
                    {dayTasks.length > 2 && (
                      <span className="text-[9px] text-muted-foreground">+ {dayTasks.length - 2} more</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Side rail */}
      <div className="space-y-4">
        {overdue.length > 0 && (
          <Card className="border-rose-500/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm text-rose-300">
                <AlertTriangle className="h-4 w-4" /> Overdue ({overdue.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {overdue.slice(0, 6).map((t) => (
                <button key={t.id} onClick={() => onEdit(t)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-rose-500/20 bg-rose-500/5 px-2.5 py-1.5 text-xs hover:bg-rose-500/10">
                  <span className="truncate">{t.title}</span>
                  <span className="shrink-0 text-[10px] text-rose-300">{formatDate(t.dueDate!)}</span>
                </button>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm"><CalendarIcon className="h-4 w-4 text-cyan-300" /> Next 14 days</CardTitle>
            <CardDescription className="text-xs">Upcoming due dates across all projects.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {upcoming.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing on the calendar in the next 2 weeks. Quiet stretch — ship something proactive.</p>
            ) : (
              upcoming.slice(0, 10).map((t) => (
                <button key={t.id} onClick={() => onEdit(t)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-border/40 bg-secondary/20 px-2.5 py-1.5 text-xs hover:bg-secondary/40">
                  <span className="flex items-center gap-1.5 truncate">
                    <Badge
                      variant={t.priority === "critical" ? "destructive" : t.priority === "high" ? "warning" : t.priority === "medium" ? "info" : "muted"}
                      className="shrink-0 text-[9px] capitalize"
                    >{t.priority}</Badge>
                    <span className="truncate">{t.title}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{formatDate(t.dueDate!)}</span>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function buildMonthGrid(cursor: Date): Array<{ date: Date; inMonth: boolean }> {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const startWeekday = first.getDay(); // 0 = Sun
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - startWeekday);

  const cells: Array<{ date: Date; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    cells.push({ date: d, inMonth: d.getMonth() === cursor.getMonth() });
  }
  return cells;
}
function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
