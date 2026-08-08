"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus, Pencil, Trash2, Filter, Search as SearchIcon, ExternalLink,
  X, Loader2, Eye, ChevronRight, Sparkles
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  createKeyword, deleteKeyword, deleteKeywords, updateKeyword,
  fetchUbersuggestIdeas, type KeywordIdea
} from "@/app/actions/keywords";
import { cn, formatNumber, scoreColor } from "@/lib/utils";

export type ProjectOption = { id: string; name: string; color: string };

export type KeywordRow = {
  id: string;
  projectId: string;
  projectName: string;
  projectColor: string;
  keyword: string;
  intent: string;
  location: string | null;
  searchVolume: number;
  difficulty: number;
  cpc: number;
  priority: string;
  currentRank: number | null;
  previousRank: number | null;
  targetUrl: string | null;
  aiPotential: number;
  contentStatus: string;
  notes: string | null;
  updatedAt: string;
  opportunity: number;
};

const INTENTS = ["informational", "commercial", "transactional", "navigational", "local"];
const PRIORITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["none", "planned", "brief", "draft", "published"];
const RANK_BUCKETS = [
  { id: "all",      label: "All ranks" },
  { id: "top3",     label: "Top 3" },
  { id: "top10",    label: "Top 10" },
  { id: "11-20",    label: "11-20" },
  { id: "21-50",    label: "21-50" },
  { id: "50+",      label: "50+" },
  { id: "unranked", label: "Not ranking" }
];

export function KeywordsClient({
  keywords,
  projects,
  defaultProjectId
}: {
  keywords: KeywordRow[];
  projects: ProjectOption[];
  defaultProjectId: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<KeywordRow | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Ubersuggest import
  const [seed, setSeed] = useState("");
  const [ideas, setIdeas] = useState<KeywordIdea[]>([]);
  const [impMsg, setImpMsg] = useState<string | null>(null);
  const [impBusy, setImpBusy] = useState(false);
  const [kw, setKw] = useState("");
  const [vol, setVol] = useState(0);
  const [cpcVal, setCpcVal] = useState(0);

  useEffect(() => {
    if (editing) {
      setKw(editing.keyword);
      setVol(editing.searchVolume);
      setCpcVal(editing.cpc);
    } else {
      setKw(""); setVol(0); setCpcVal(0);
    }
    setIdeas([]); setImpMsg(null); setSeed("");
  }, [editing, open]);

  async function onImport() {
    if (!seed.trim()) return;
    setImpBusy(true);
    setImpMsg(null);
    try {
      const r = await fetchUbersuggestIdeas(seed);
      setIdeas(r.ideas);
      setImpMsg(r.message ?? (r.ideas.length ? `${r.ideas.length} ideas from Ubersuggest` : "No ideas returned."));
    } catch {
      setImpMsg("Ubersuggest import failed — try again.");
    } finally {
      setImpBusy(false);
    }
  }

  function pickIdea(i: KeywordIdea) {
    setKw(i.keyword);
    setVol(i.searchVolume);
    setCpcVal(i.cpc);
    setIdeas([]);
    setImpMsg(`Loaded "${i.keyword}" — save to add it.`);
  }

  const [q, setQ] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>(defaultProjectId ?? "all");
  const [intent, setIntent] = useState("all");
  const [priority, setPriority] = useState("all");
  const [location, setLocation] = useState("all");
  const [rank, setRank] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const locations = useMemo(() => {
    const s = new Set<string>();
    for (const k of keywords) if (k.location) s.add(k.location);
    return [...s].sort();
  }, [keywords]);

  const filtered = useMemo(() => {
    return keywords.filter((k) => {
      if (projectFilter !== "all" && k.projectId !== projectFilter) return false;
      if (intent !== "all" && k.intent !== intent) return false;
      if (priority !== "all" && k.priority !== priority) return false;
      if (location !== "all" && k.location !== location) return false;
      if (rank !== "all") {
        const r = k.currentRank;
        if (rank === "unranked" && r != null) return false;
        if (rank === "top3"  && (r == null || r > 3)) return false;
        if (rank === "top10" && (r == null || r > 10)) return false;
        if (rank === "11-20" && (r == null || r < 11 || r > 20)) return false;
        if (rank === "21-50" && (r == null || r < 21 || r > 50)) return false;
        if (rank === "50+"   && (r == null || r <= 50)) return false;
      }
      if (q) {
        const hay = (k.keyword + " " + (k.location ?? "") + " " + (k.targetUrl ?? "") + " " + k.projectName).toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [keywords, projectFilter, intent, priority, location, rank, q]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((k) => selected.has(k.id));
  const anyFilteredSelected = filtered.some((k) => selected.has(k.id));

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const k of filtered) next.delete(k.id);
      } else {
        for (const k of filtered) next.add(k.id);
      }
      return next;
    });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      try {
        if (editing) {
          await updateKeyword(editing.id, fd);
          toast.success("Keyword updated", { description: editing.keyword });
        } else {
          const r = await createKeyword(fd);
          toast.success("Keyword added", {
            description: `"${fd.get("keyword")}" → project hub`,
            action: { label: "Open", onClick: () => router.push(`/keywords/${r.id}`) }
          });
        }
        setOpen(false);
        setEditing(null);
        router.refresh();
      } catch (err: any) {
        toast.error("Failed to save", { description: err?.message ?? "Unexpected error" });
      }
    });
  }

  async function onDelete(row: KeywordRow) {
    if (!confirm(`Delete "${row.keyword}"?`)) return;
    setDeletingId(row.id);
    start(async () => {
      try {
        await deleteKeyword(row.id);
        toast.success("Deleted", { description: row.keyword });
        router.refresh();
      } catch (err: any) {
        toast.error("Failed to delete", { description: err?.message ?? "Unexpected error" });
      } finally {
        setDeletingId(null);
      }
    });
  }

  async function onBulkDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    if (!confirm(`Delete ${ids.length} keyword${ids.length > 1 ? "s" : ""}?\n\nThis cannot be undone.`)) return;
    setBulkDeleting(true);
    start(async () => {
      try {
        const count = await deleteKeywords(ids);
        toast.success(`Deleted ${count} keyword${count > 1 ? "s" : ""}`);
        setSelected(new Set());
        router.refresh();
      } catch (err: any) {
        toast.error("Bulk delete failed", { description: err?.message ?? "Unexpected error" });
      } finally {
        setBulkDeleting(false);
      }
    });
  }

  const hasActiveFilter =
    q || projectFilter !== "all" || intent !== "all" || priority !== "all" || location !== "all" || rank !== "all";

  const formProjectDefault = editing?.projectId ?? (projectFilter !== "all" ? projectFilter : defaultProjectId ?? projects[0]?.id);

  return (
    <div>
      {/* Filter bar */}
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search keyword, location, target URL, project..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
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
          <Select value={intent} onValueChange={setIntent}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Intent" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All intents</SelectItem>
              {INTENTS.map((i) => <SelectItem key={i} value={i} className="capitalize">{i}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              {PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={location} onValueChange={setLocation}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Location" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All locations</SelectItem>
              {locations.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={rank} onValueChange={setRank}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Rank" /></SelectTrigger>
            <SelectContent>
              {RANK_BUCKETS.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasActiveFilter && (
            <Button variant="ghost" size="sm" className="gap-1" onClick={() => {
              setQ(""); setProjectFilter("all"); setIntent("all"); setPriority("all"); setLocation("all"); setRank("all");
            }}>
              <X className="h-3.5 w-3.5" /> Clear
            </Button>
          )}

          {/* Add button */}
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setEditing(null); }}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="h-4 w-4" /> Add keyword</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? "Edit keyword" : "Add keyword"}</DialogTitle>
                <DialogDescription>
                  {editing ? "Saves a new previous_rank automatically when current rank changes." : "Captured to Postgres with full activity-log audit trail."}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={onSubmit} className="grid gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-2">
                    <Label>Project *</Label>
                    <Select name="projectId" defaultValue={formProjectDefault ?? undefined} required>
                      <SelectTrigger><SelectValue placeholder="Pick a project…" /></SelectTrigger>
                      <SelectContent>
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
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="keyword">Keyword *</Label>
                    <Input id="keyword" name="keyword" required value={kw} onChange={(e) => setKw(e.target.value)} placeholder="emergency plumber austin" />
                  </div>
                  {!editing && (
                    <div className="col-span-2 rounded-md border border-border/60 bg-secondary/20 p-3">
                      <Label className="mb-1.5 flex items-center gap-1.5 text-xs">
                        <Sparkles className="h-3 w-3 text-brand-300" /> Import from Ubersuggest
                      </Label>
                      <div className="flex gap-2">
                        <Input value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="Seed keyword, e.g. plumber austin" className="h-8 text-sm" />
                        <Button type="button" size="sm" onClick={onImport} disabled={impBusy} className="shrink-0">
                          {impBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                          Import
                        </Button>
                      </div>
                      {impMsg && <p className="mt-1.5 text-[11px] text-muted-foreground">{impMsg}</p>}
                      {ideas.length > 0 && (
                        <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
                          {ideas.slice(0, 15).map((i) => (
                            <button
                              key={i.keyword}
                              type="button"
                              onClick={() => pickIdea(i)}
                              className="flex w-full items-center justify-between gap-2 rounded border border-border/50 bg-background/50 px-2 py-1 text-left text-xs hover:border-brand-500/40 hover:bg-secondary/40"
                            >
                              <span className="truncate">{i.keyword}</span>
                              <span className="shrink-0 tabular-nums text-muted-foreground">
                                {i.searchVolume.toLocaleString()} vol · ${i.cpc.toFixed(2)} cpc
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Intent</Label>
                    <Select name="intent" defaultValue={editing?.intent ?? "informational"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{INTENTS.map((i) => <SelectItem key={i} value={i} className="capitalize">{i}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <Input id="location" name="location" defaultValue={editing?.location ?? ""} placeholder="Austin, TX" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="searchVolume">Volume</Label>
                    <Input id="searchVolume" name="searchVolume" type="number" min="0" value={vol} onChange={(e) => setVol(Number(e.target.value))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="difficulty">Difficulty (0-100)</Label>
                    <Input id="difficulty" name="difficulty" type="number" min="0" max="100" defaultValue={editing?.difficulty ?? 0} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cpc">CPC ($)</Label>
                    <Input id="cpc" name="cpc" type="number" step="0.01" min="0" value={cpcVal} onChange={(e) => setCpcVal(Number(e.target.value))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Priority</Label>
                    <Select name="priority" defaultValue={editing?.priority ?? "medium"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="currentRank">Current rank</Label>
                    <Input id="currentRank" name="currentRank" type="number" min="1" max="100" defaultValue={editing?.currentRank ?? ""} placeholder="(blank = not ranking)" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="aiPotential">AI potential (0-100)</Label>
                    <Input id="aiPotential" name="aiPotential" type="number" min="0" max="100" defaultValue={editing?.aiPotential ?? 50} />
                  </div>
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="targetUrl">Target URL</Label>
                    <Input id="targetUrl" name="targetUrl" defaultValue={editing?.targetUrl ?? ""} placeholder="/emergency-plumber-austin" />
                  </div>
                  <div className="space-y-2">
                    <Label>Content status</Label>
                    <Select name="contentStatus" defaultValue={editing?.contentStatus ?? "none"}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea id="notes" name="notes" rows={3} defaultValue={editing?.notes ?? ""} placeholder="Strategy notes, intent quirks, SERP observations..." />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); }}>Cancel</Button>
                  <Button type="submit" disabled={pending} className="gap-2">
                    {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editing ? "Save" : "Add keyword"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center justify-between gap-3 border-b border-brand-500/30 bg-brand-500/10 px-4 py-2.5">
          <p className="text-xs">
            <span className="font-medium">{selected.size}</span> selected
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-rose-300 hover:text-rose-200"
              onClick={onBulkDelete}
              disabled={bulkDeleting}
            >
              {bulkDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Delete selected
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-3 text-center font-medium w-8">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  ref={(el) => { if (el) el.indeterminate = !allFilteredSelected && anyFilteredSelected; }}
                  onChange={toggleAll}
                  className="h-3.5 w-3.5 cursor-pointer accent-brand-500"
                  aria-label="Select all on this page"
                />
              </th>
              <th className="px-4 py-3 text-left font-medium">Keyword</th>
              {projectFilter === "all" && <th className="px-4 py-3 text-left font-medium">Project</th>}
              <th className="px-4 py-3 text-left font-medium">Intent</th>
              <th className="px-4 py-3 text-left font-medium">Location</th>
              <th className="px-4 py-3 text-right font-medium">Volume</th>
              <th className="px-4 py-3 text-right font-medium">Diff</th>
              <th className="px-4 py-3 text-right font-medium">CPC</th>
              <th className="px-4 py-3 text-center font-medium">Rank</th>
              <th className="px-4 py-3 text-left font-medium">Target URL</th>
              <th className="px-4 py-3 text-center font-medium">Priority</th>
              <th className="px-4 py-3 text-center font-medium">AI</th>
              <th className="px-4 py-3 text-center font-medium">Status</th>
              <th className="px-4 py-3 text-center font-medium">Opp.</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={projectFilter === "all" ? 15 : 14} className="px-4 py-12 text-center text-sm text-muted-foreground">
                <Filter className="mx-auto mb-2 h-5 w-5 opacity-50" />
                {keywords.length === 0 ? "No keywords yet — add your first." : "No keywords match these filters."}
              </td></tr>
            )}
            {filtered.map((k) => (
              <tr
                key={k.id}
                className={cn(
                  "border-b border-border/40 transition-colors",
                  selected.has(k.id) ? "bg-brand-500/5" : "hover:bg-secondary/30"
                )}
              >
                <td className="px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={selected.has(k.id)}
                    onChange={() => toggleRow(k.id)}
                    className="h-3.5 w-3.5 cursor-pointer accent-brand-500"
                    aria-label={`Select ${k.keyword}`}
                  />
                </td>
                <td className="px-4 py-3">
                  <Link href={`/keywords/${k.id}`} className="group inline-flex items-center gap-1.5">
                    <span className="font-medium group-hover:text-brand-300 transition-colors">{k.keyword}</span>
                    <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </Link>
                </td>
                {projectFilter === "all" && (
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: k.projectColor }} />
                      <span className="truncate max-w-[140px]">{k.projectName}</span>
                    </span>
                  </td>
                )}
                <td className="px-4 py-3"><Badge variant="muted" className="capitalize text-[10px]">{k.intent}</Badge></td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{k.location ?? "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatNumber(k.searchVolume)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{k.difficulty}</td>
                <td className="px-4 py-3 text-right tabular-nums">${k.cpc.toFixed(2)}</td>
                <td className="px-4 py-3 text-center">
                  <div className="inline-flex items-center gap-1">
                    {k.currentRank == null ? (
                      <Badge variant="muted" className="text-[10px]">—</Badge>
                    ) : (
                      <Badge
                        variant={k.currentRank <= 3 ? "success" : k.currentRank <= 10 ? "info" : k.currentRank <= 20 ? "warning" : "destructive"}
                        className="text-[10px] tabular-nums"
                      >#{k.currentRank}</Badge>
                    )}
                    {k.previousRank != null && k.currentRank != null && k.currentRank !== k.previousRank && (
                      <span className={cn(
                        "text-[10px] tabular-nums",
                        k.previousRank - k.currentRank > 0 ? "text-emerald-400" : "text-rose-400"
                      )}>
                        {k.previousRank - k.currentRank > 0 ? "▲" : "▼"}
                        {Math.abs(k.previousRank - k.currentRank)}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 max-w-[180px]">
                  {k.targetUrl ? (
                    <a href={k.targetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-brand-300 hover:underline truncate">
                      <span className="truncate">{k.targetUrl}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  <Badge
                    variant={k.priority === "critical" ? "destructive" : k.priority === "high" ? "warning" : k.priority === "medium" ? "info" : "muted"}
                    className="capitalize text-[10px]"
                  >{k.priority}</Badge>
                </td>
                <td className="px-4 py-3 text-center tabular-nums">{k.aiPotential}</td>
                <td className="px-4 py-3 text-center">
                  <Badge variant="outline" className="capitalize text-[10px]">{k.contentStatus}</Badge>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={cn("font-semibold tabular-nums", scoreColor(k.opportunity))}>{k.opportunity}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-0.5">
                    <Button asChild size="icon" variant="ghost" className="h-7 w-7" title="View">
                      <Link href={`/keywords/${k.id}`}><Eye className="h-3.5 w-3.5" /></Link>
                    </Button>
                    <Button
                      size="icon" variant="ghost" className="h-7 w-7" title="Edit"
                      onClick={() => { setEditing(k); setOpen(true); }}
                    ><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button
                      size="icon" variant="ghost"
                      className="h-7 w-7 text-rose-300 hover:text-rose-200"
                      onClick={() => onDelete(k)}
                      disabled={deletingId === k.id}
                      title="Delete"
                    >
                      {deletingId === k.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>
          Showing {filtered.length} of {keywords.length}
          {hasActiveFilter && " (filtered)"}
        </span>
        <span>Opportunity = intent (15%) + (100 - difficulty) (20%) + log-volume (20%) + striking-distance rank (25%) + AI potential (10%) + page exists (10%)</span>
      </div>
    </div>
  );
}
