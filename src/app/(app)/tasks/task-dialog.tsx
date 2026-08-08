"use client";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, PRIORITIES, STATUSES, type ProjectOpt, type TaskRow } from "./task-board";

export function TaskDialog({
  open, onOpenChange, onSubmit, initial, projects, activeProjectId
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSubmit: (fd: FormData) => void | Promise<void>;
  initial: TaskRow | null;
  projects: ProjectOpt[];
  activeProjectId: string | null;
}) {
  const [pending, start] = useTransition();
  const isEdit = !!initial;

  // Sentinel for the "no project" choice — Radix Select forbids empty
  // string values, so we ship a real string and convert it back to null
  // server-side. See parseForm() in src/app/actions/tasks.ts.
  const NO_PROJECT = "__none__";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // Normalize the sentinel to an empty string before submitting so the
    // server action's existing null-coercion handles it.
    if (fd.get("projectId") === NO_PROJECT) fd.set("projectId", "");
    start(async () => { await onSubmit(fd); });
  }

  const defaultProject = initial?.projectId ?? activeProjectId ?? projects[0]?.id ?? NO_PROJECT;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            All fields persist to <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">public.tasks</code> · audited via activity_logs.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input id="title" name="title" required defaultValue={initial?.title} placeholder="Add FAQ schema to /emergency-plumber-austin" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" rows={3} defaultValue={initial?.description ?? ""}
                placeholder="What needs to happen + the why." />
            </div>
            <div className="space-y-2">
              <Label>Project</Label>
              <Select name="projectId" defaultValue={defaultProject}>
                <SelectTrigger><SelectValue placeholder="No project" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PROJECT}>No project</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
                        {p.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select name="category" defaultValue={initial?.category ?? "Technical SEO"}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select name="status" defaultValue={initial?.status ?? "backlog"}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select name="priority" defaultValue={initial?.priority ?? "medium"}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate">Due date</Label>
              <Input id="dueDate" name="dueDate" type="date" defaultValue={initial?.dueDate ? initial.dueDate.slice(0, 10) : ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="assignedTo">Assigned to</Label>
              <Input id="assignedTo" name="assignedTo" defaultValue={initial?.assignedTo ?? ""} placeholder="User UUID or leave blank" />
              <p className="text-[10px] text-muted-foreground">Wire to teammates dropdown once Supabase auth is connected.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="impactScore">Impact (1-10)</Label>
              <Input id="impactScore" name="impactScore" type="number" min="1" max="10" defaultValue={initial?.impactScore ?? 5} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="effortScore">Effort (1-10)</Label>
              <Input id="effortScore" name="effortScore" type="number" min="1" max="10" defaultValue={initial?.effortScore ?? 5} />
            </div>
            <div className="col-span-2 space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" name="notes" rows={3} defaultValue={initial?.notes ?? ""}
                placeholder="Blockers, dependencies, follow-ups, post-mortem notes…" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={pending} className="gap-2 min-w-[140px]">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
