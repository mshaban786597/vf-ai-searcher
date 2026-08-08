"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, KanbanSquare, List, Calendar as CalendarIcon, Wand2, X, Search, Filter
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { createTask, updateTask, deleteTask, moveTask, completeTask } from "@/app/actions/tasks";
import { TaskDialog } from "./task-dialog";
import { KanbanView } from "./kanban-view";
import { TableView } from "./table-view";
import { CalendarView } from "./calendar-view";
import { AutomationPanel } from "./automation-panel";

export const CATEGORIES = [
  "Technical SEO", "Content", "Local SEO", "AEO", "GEO",
  "Backlinks", "Schema", "GBP", "CRO", "Reporting"
];
export const PRIORITIES = ["low", "medium", "high", "critical"];
export const STATUSES = [
  { id: "backlog",     label: "Backlog" },
  { id: "priority",    label: "Priority" },
  { id: "in_progress", label: "In Progress" },
  { id: "review",      label: "Review" },
  { id: "completed",   label: "Completed" }
];

export type TaskRow = {
  id: string;
  projectId: string | null;
  projectName: string | null;
  projectColor: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  priority: string;
  dueDate: string | null;
  category: string;
  assignedTo: string | null;
  status: string;
  impactScore: number;
  effortScore: number;
  updatedAt: string;
};

export type ProjectOpt = { id: string; name: string; color: string };

export function TaskBoard({
  tasks,
  projects,
  activeProjectId
}: {
  tasks: TaskRow[];
  projects: ProjectOpt[];
  activeProjectId: string | null;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const [automationOpen, setAutomationOpen] = useState(false);

  const [q, setQ] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>(activeProjectId ?? "all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const filtered = useMemo(() => tasks.filter((t) => {
    if (projectFilter !== "all" && t.projectId !== projectFilter) return false;
    if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
    if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
    if (q) {
      const hay = [t.title, t.description ?? "", t.notes ?? "", t.assignedTo ?? "", t.category, t.projectName ?? ""].join(" ").toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  }), [tasks, q, projectFilter, categoryFilter, priorityFilter]);

  async function onSubmit(fd: FormData) {
    start(async () => {
      try {
        if (editing) {
          await updateTask(editing.id, fd);
          toast.success("Task updated");
        } else {
          await createTask(fd);
          toast.success("Task created");
        }
        setDialogOpen(false); setEditing(null);
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  async function onDelete(id: string) {
    if (!confirm("Delete task?")) return;
    start(async () => {
      try { await deleteTask(id); toast.success("Deleted"); router.refresh(); }
      catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  async function onMove(id: string, status: string) {
    start(async () => {
      try { await moveTask(id, status); router.refresh(); }
      catch (err: any) { toast.error("Move failed", { description: err?.message }); }
    });
  }

  async function onComplete(id: string) {
    start(async () => {
      try { await completeTask(id); toast.success("Marked complete"); router.refresh(); }
      catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  function openEdit(t: TaskRow) { setEditing(t); setDialogOpen(true); }
  function openCreate() { setEditing(null); setDialogOpen(true); }

  const hasActiveFilter = q || projectFilter !== "all" || categoryFilter !== "all" || priorityFilter !== "all";
  const automationProjectId = projectFilter !== "all" ? projectFilter : activeProjectId;

  return (
    <Tabs defaultValue="kanban">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="kanban"><KanbanSquare className="mr-1.5 h-3.5 w-3.5" /> Kanban</TabsTrigger>
          <TabsTrigger value="table"><List className="mr-1.5 h-3.5 w-3.5" /> Table</TabsTrigger>
          <TabsTrigger value="calendar"><CalendarIcon className="mr-1.5 h-3.5 w-3.5" /> Calendar</TabsTrigger>
        </TabsList>
        <div className="flex items-center gap-2">
          <Button
            variant="outline" className="gap-2"
            onClick={() => setAutomationOpen((o) => !o)}
            disabled={!automationProjectId}
            title={automationProjectId ? "Generate tasks from gaps" : "Pick a project first"}
          >
            <Wand2 className="h-4 w-4" /> {automationOpen ? "Hide" : "Generate from gaps"}
          </Button>
          <Button onClick={openCreate} className="gap-2"><Plus className="h-4 w-4" /> New task</Button>
        </div>
      </div>

      {/* Filter bar */}
      <Card className="mb-4">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search title, description, notes, assignee..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Project" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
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
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                {PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}
              </SelectContent>
            </Select>
            {hasActiveFilter && (
              <Button variant="ghost" size="sm" className="gap-1" onClick={() => {
                setQ(""); setProjectFilter("all"); setCategoryFilter("all"); setPriorityFilter("all");
              }}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
            <Badge variant="muted" className="text-[10px]">
              <Filter className="mr-1 h-3 w-3" /> {filtered.length} of {tasks.length}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Automation panel */}
      {automationOpen && automationProjectId && (
        <AutomationPanel
          projectId={automationProjectId}
          onClose={() => setAutomationOpen(false)}
          existingProjectName={projects.find((p) => p.id === automationProjectId)?.name}
        />
      )}

      <TabsContent value="kanban">
        <KanbanView
          tasks={filtered}
          onMove={onMove}
          onEdit={openEdit}
          onDelete={onDelete}
          onComplete={onComplete}
        />
      </TabsContent>
      <TabsContent value="table">
        <TableView tasks={filtered} onEdit={openEdit} onDelete={onDelete} onComplete={onComplete} />
      </TabsContent>
      <TabsContent value="calendar">
        <CalendarView tasks={filtered} onEdit={openEdit} />
      </TabsContent>

      <TaskDialog
        open={dialogOpen}
        onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditing(null); }}
        onSubmit={onSubmit}
        initial={editing}
        projects={projects}
        activeProjectId={activeProjectId}
      />
    </Tabs>
  );
}
