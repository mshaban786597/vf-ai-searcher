"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Pencil, Trash2, ChevronLeft, ChevronRight, Calendar, MapPin,
  User as UserIcon, Loader2, FileText, Lightbulb, BookOpen, Wand2, Quote
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteContent, moveContent, upsertContent } from "@/app/actions/content";
import { cn, formatDate } from "@/lib/utils";

export type BoardItem = {
  id: string;
  projectId: string;
  title: string;
  pageType: string;
  status: string;
  primaryKeyword: string | null;
  url: string | null;
  priority: string;
  assignedTo: string | null;
  dueDate: string | null;
  targetLocation: string | null;
  notes: string | null;
  briefVersion: number | null;
  schemaType: string | null;
};

const COLUMNS = [
  { id: "idea",      label: "Idea",         tint: "from-muted-foreground/10", dot: "bg-muted-foreground", icon: Lightbulb },
  { id: "brief",     label: "Brief Ready",  tint: "from-info/15",            dot: "bg-info",             icon: FileText },
  { id: "writing",   label: "Writing",      tint: "from-amber-500/15",        dot: "bg-amber-500",        icon: Wand2 },
  { id: "editing",   label: "Editing",      tint: "from-cyan-500/15",         dot: "bg-cyan-500",         icon: Pencil },
  { id: "published", label: "Published",    tint: "from-emerald-500/15",      dot: "bg-emerald-500",      icon: BookOpen },
  { id: "refresh",   label: "Needs Refresh", tint: "from-rose-500/15",        dot: "bg-rose-500",         icon: Quote }
];

const PAGE_TYPES: Array<{ id: string; label: string; hint: string }> = [
  { id: "homepage",   label: "Homepage",   hint: "Brand + services overview" },
  { id: "service",    label: "Service",    hint: "Single service deep-dive" },
  { id: "city",       label: "City page",  hint: "Service in a specific city" },
  { id: "county",     label: "County",     hint: "Service across a county" },
  { id: "blog",       label: "Blog",       hint: "Informational article" },
  { id: "faq",        label: "FAQ",        hint: "FAQ hub / FAQPage schema" },
  { id: "comparison", label: "Comparison", hint: "X vs Y / alternatives" }
];

const PRIORITIES = ["low", "medium", "high", "critical"];

export function ContentBoard({ projectId, items }: { projectId: string; items: BoardItem[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BoardItem | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const m = new Map<string, BoardItem[]>();
    for (const col of COLUMNS) m.set(col.id, []);
    for (const it of items) (m.get(it.status) ?? m.get("idea"))!.push(it);
    return m;
  }, [items]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("projectId", projectId);
    start(async () => {
      try {
        const row = await upsertContent(fd, editing?.id);
        toast.success(editing ? "Content updated" : "Content added", {
          description: editing ? `${editing.title}` : `Opening brief…`,
          ...(editing ? {} : { action: { label: "Open", onClick: () => router.push(`/content/${row.id}`) } })
        });
        setOpen(false); setEditing(null);
        if (!editing) router.push(`/content/${row.id}`);
        else router.refresh();
      } catch (err: any) { toast.error("Failed to save", { description: err?.message }); }
    });
  }

  async function onMove(id: string, status: string) {
    setMovingId(id);
    start(async () => {
      try {
        await moveContent(id, status);
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
      finally { setMovingId(null); }
    });
  }

  async function onDelete(id: string) {
    if (!confirm("Delete content item and all its brief versions?")) return;
    start(async () => {
      try {
        await deleteContent(id);
        toast.success("Deleted");
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  return (
    <>
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{items.length} pages in pipeline</p>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> New content</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit content item" : "New content item"}</DialogTitle>
              <DialogDescription>
                Captures the page metadata. Open the item to generate or save a full structured brief.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={onSubmit} className="grid gap-4">
              <div className="space-y-2">
                <Label htmlFor="title">Page title *</Label>
                <Input id="title" name="title" required defaultValue={editing?.title}
                  placeholder="Emergency Plumber Austin (24/7)" autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Page type *</Label>
                  <Select name="pageType" defaultValue={editing?.pageType ?? "service"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{PAGE_TYPES.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        <span className="flex items-center gap-2">
                          <span>{t.label}</span>
                          <span className="text-[10px] text-muted-foreground">{t.hint}</span>
                        </span>
                      </SelectItem>
                    ))}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select name="status" defaultValue={editing?.status ?? "idea"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{COLUMNS.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="url">Target URL</Label>
                  <Input id="url" name="url" defaultValue={editing?.url ?? ""} placeholder="/emergency-plumber-austin" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="primaryKeyword">Primary keyword</Label>
                  <Input id="primaryKeyword" name="primaryKeyword" defaultValue={editing?.primaryKeyword ?? ""} />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="secondaryKeywords">Secondary keywords (comma separated)</Label>
                  <Input id="secondaryKeywords" name="secondaryKeywords" placeholder="Used by the brief generator as seed values" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="targetLocation">Target location</Label>
                  <Input id="targetLocation" name="targetLocation" defaultValue={editing?.targetLocation ?? ""} placeholder="Austin, TX" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="targetWords">Target word count</Label>
                  <Input id="targetWords" name="targetWords" type="number" min="100" defaultValue="1500" placeholder="1500" />
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select name="priority" defaultValue={editing?.priority ?? "medium"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="assignedTo">Assigned to</Label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input id="assignedTo" name="assignedTo" defaultValue={editing?.assignedTo ?? ""} placeholder="Name or email" className="pl-9" />
                  </div>
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="dueDate">Due date</Label>
                  <Input id="dueDate" name="dueDate" type="date" defaultValue={editing?.dueDate ? editing.dueDate.slice(0, 10) : ""} />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea id="notes" name="notes" rows={3} defaultValue={editing?.notes ?? ""}
                    placeholder="Strategy notes, intent specifics, anything the writer/editor needs to know." />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); }}>Cancel</Button>
                <Button type="submit" disabled={pending} className="gap-2">
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? "Save changes" : "Create & open brief"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Kanban board */}
      <div className="grid gap-3 lg:grid-cols-6">
        {COLUMNS.map((col) => {
          const colItems = grouped.get(col.id) ?? [];
          const ColIcon = col.icon;
          return (
            <div key={col.id} className={cn(
              "glass rounded-2xl border border-border/40 p-3 bg-gradient-to-b to-transparent flex flex-col min-h-[400px]",
              col.tint
            )}>
              <div className="mb-3 flex items-center justify-between px-1">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                  <ColIcon className="h-3 w-3 text-muted-foreground" />
                  {col.label}
                </p>
                <Badge variant="muted" className="text-[10px]">{colItems.length}</Badge>
              </div>
              <div className="space-y-2 flex-1">
                {colItems.length === 0 && (
                  <p className="rounded-lg border border-dashed border-border/40 px-3 py-8 text-center text-[10px] text-muted-foreground">Empty</p>
                )}
                {colItems.map((it) => {
                  const idx = COLUMNS.findIndex((c) => c.id === it.status);
                  const moving = movingId === it.id;
                  return (
                    <Card key={it.id} className="group !rounded-lg !p-0 overflow-hidden">
                      <Link href={`/content/${it.id}`} className="block px-3 pt-3">
                        <div className="mb-1.5 flex items-start justify-between gap-2">
                          <Badge variant="muted" className="capitalize text-[9px]">{it.pageType}</Badge>
                          <div className="flex items-center gap-1.5">
                            {it.briefVersion != null && <Badge variant="outline" className="text-[9px]">brief v{it.briefVersion}</Badge>}
                            <Badge
                              variant={it.priority === "critical" ? "destructive" : it.priority === "high" ? "warning" : it.priority === "medium" ? "info" : "muted"}
                              className="text-[9px] capitalize"
                            >{it.priority}</Badge>
                          </div>
                        </div>
                        <p className="text-sm font-semibold leading-snug group-hover:text-brand-300 transition-colors">{it.title}</p>
                        {it.primaryKeyword && <p className="mt-0.5 text-[11px] text-brand-300">{it.primaryKeyword}</p>}
                        <div className="mt-2 flex flex-wrap gap-1">
                          {it.schemaType && <Badge variant="outline" className="text-[9px]">{it.schemaType}</Badge>}
                          {it.targetLocation && <Badge variant="secondary" className="text-[9px] gap-1"><MapPin className="h-2.5 w-2.5" /> {it.targetLocation}</Badge>}
                        </div>
                        {(it.dueDate || it.assignedTo) && (
                          <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                            {it.assignedTo && <span className="truncate flex items-center gap-1"><UserIcon className="h-2.5 w-2.5" /> {it.assignedTo}</span>}
                            {it.dueDate && <span className="flex items-center gap-1"><Calendar className="h-2.5 w-2.5" /> {formatDate(it.dueDate)}</span>}
                          </div>
                        )}
                      </Link>
                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-border/40 px-3 py-1.5 opacity-60 transition-opacity group-hover:opacity-100">
                        <div className="flex gap-0.5">
                          {idx > 0 && (
                            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onMove(it.id, COLUMNS[idx - 1].id)} disabled={moving} aria-label="Move back">
                              {moving ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronLeft className="h-3 w-3" />}
                            </Button>
                          )}
                          {idx < COLUMNS.length - 1 && (
                            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onMove(it.id, COLUMNS[idx + 1].id)} disabled={moving} aria-label="Move forward">
                              {moving ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronRight className="h-3 w-3" />}
                            </Button>
                          )}
                        </div>
                        <div className="flex gap-0.5">
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditing(it); setOpen(true); }}><Pencil className="h-3 w-3" /></Button>
                          <Button size="icon" variant="ghost" className="h-6 w-6 text-rose-300" onClick={() => onDelete(it.id)}><Trash2 className="h-3 w-3" /></Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
