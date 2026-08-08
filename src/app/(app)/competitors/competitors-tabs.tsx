"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Pencil, Trash2, Globe, Loader2, Eye, ListIcon, BarChart3, Filter, Search, X
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createCompetitor, deleteCompetitor, updateCompetitor } from "@/app/actions/competitors";
import { formatDate, formatNumber } from "@/lib/utils";
import { ComparisonTable } from "./comparison-table";

export type CompetitorRowUI = {
  id: string;
  projectId: string;
  domain: string;
  name: string | null;
  location: string | null;
  mainServices: string[];
  estimatedAuthority: number;
  estimatedTraffic: number;
  topPages: string[];
  keywordGaps: string[];
  contentGaps: string[];
  localGaps: string[];
  aiVisibilityGaps: string[];
  weaknesses: string[];
  opportunities: string[];
  comparisonMetrics: Record<string, number>;
  backlinkNotes: string | null;
  updatedAt: string;
};

export type ComparisonProjectMetrics = {
  label: string;
  domain: string;
  brandColor: string;
  domainAuthority: number | null;
  indexedContentCount: number;
  topicalCoverage: number;
  localPagesCount: number;
  reviewsCount: number | null;
  aiMentionRate: number;
  contentDepthScore: number;
  schemaQuality: number;
  gbpOptimizationScore: number;
};

export function CompetitorsTabs({
  projectId,
  ownMetrics,
  competitors
}: {
  projectId: string;
  ownMetrics: ComparisonProjectMetrics;
  competitors: CompetitorRowUI[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CompetitorRowUI | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("all");

  const locations = useMemo(() => {
    const s = new Set<string>();
    for (const c of competitors) if (c.location) s.add(c.location);
    return [...s].sort();
  }, [competitors]);

  const filtered = useMemo(() => {
    return competitors.filter((c) => {
      if (location !== "all" && c.location !== location) return false;
      if (q) {
        const hay = (c.domain + " " + (c.name ?? "") + " " + (c.location ?? "") + " " + c.mainServices.join(" ")).toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [competitors, q, location]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("projectId", projectId);
    start(async () => {
      try {
        if (editing) {
          await updateCompetitor(editing.id, fd);
          toast.success("Competitor updated");
        } else {
          const row = await createCompetitor(fd);
          toast.success("Competitor added", {
            description: row.domain,
            action: { label: "Open", onClick: () => router.push(`/competitors/${row.id}`) }
          });
        }
        setOpen(false); setEditing(null);
        router.refresh();
      } catch (err: any) { toast.error("Failed to save", { description: err?.message }); }
    });
  }

  async function onDelete(row: CompetitorRowUI) {
    if (!confirm(`Remove "${row.name ?? row.domain}"?`)) return;
    setDeletingId(row.id);
    start(async () => {
      try {
        await deleteCompetitor(row.id);
        toast.success("Removed");
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
      finally { setDeletingId(null); }
    });
  }

  return (
    <Tabs defaultValue="list">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="list"><ListIcon className="mr-1.5 h-3.5 w-3.5" /> List ({competitors.length})</TabsTrigger>
          <TabsTrigger value="comparison"><BarChart3 className="mr-1.5 h-3.5 w-3.5" /> Comparison</TabsTrigger>
        </TabsList>

        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Add competitor</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit competitor" : "Add competitor"}</DialogTitle>
              <DialogDescription>Captured to Postgres. Open the detail page to manage gaps + run the Gap Finder.</DialogDescription>
            </DialogHeader>
            <CompetitorForm initial={editing ?? undefined} onSubmit={onSubmit} pending={pending} onCancel={() => { setOpen(false); setEditing(null); }} />
          </DialogContent>
        </Dialog>
      </div>

      <TabsContent value="list">
        <Card className="mb-4">
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search by domain, name, location, services..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="h-9 rounded-md border border-input bg-background/50 px-3 text-sm"
            >
              <option value="all">All locations</option>
              {locations.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            {(q || location !== "all") && (
              <Button variant="ghost" size="sm" className="gap-1" onClick={() => { setQ(""); setLocation("all"); }}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </CardContent>
        </Card>

        {filtered.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted-foreground">
            {competitors.length === 0 ? "No competitors tracked yet. Click Add competitor to begin." : (
              <><Filter className="mx-auto mb-2 h-5 w-5 opacity-50" /> No competitors match these filters.</>
            )}
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Competitor</th>
                      <th className="px-4 py-3 text-left font-medium">Location</th>
                      <th className="px-4 py-3 text-left font-medium">Main services</th>
                      <th className="px-4 py-3 text-left font-medium">Authority</th>
                      <th className="px-4 py-3 text-right font-medium">Est. traffic</th>
                      <th className="px-4 py-3 text-center font-medium">Gaps</th>
                      <th className="px-4 py-3 text-right font-medium">Updated</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => {
                      const totalGaps =
                        c.keywordGaps.length + c.contentGaps.length +
                        c.localGaps.length + c.aiVisibilityGaps.length;
                      return (
                        <tr key={c.id} className="border-b border-border/40 align-top hover:bg-secondary/30">
                          <td className="px-4 py-3">
                            <Link href={`/competitors/${c.id}`} className="block group">
                              <p className="font-medium group-hover:text-brand-300 transition-colors">{c.name ?? c.domain}</p>
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Globe className="h-2.5 w-2.5" /> {c.domain}
                              </span>
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{c.location ?? "—"}</td>
                          <td className="px-4 py-3 max-w-[220px]">
                            <div className="flex flex-wrap gap-1">
                              {c.mainServices.slice(0, 4).map((s, i) => <Badge key={i} variant="outline" className="text-[10px]">{s}</Badge>)}
                              {c.mainServices.length > 4 && <span className="text-[10px] text-muted-foreground">+{c.mainServices.length - 4}</span>}
                              {c.mainServices.length === 0 && <span className="text-[10px] text-muted-foreground">—</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3 w-[160px]">
                            <div className="flex items-center gap-2">
                              <span className="w-7 text-right text-sm font-semibold tabular-nums">{c.estimatedAuthority}</span>
                              <Progress value={c.estimatedAuthority} className="flex-1 h-1.5" />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-xs">{c.estimatedTraffic ? formatNumber(c.estimatedTraffic) : "—"}</td>
                          <td className="px-4 py-3 text-center">
                            {totalGaps > 0
                              ? <Badge variant="warning" className="text-[10px]">{totalGaps} gaps</Badge>
                              : <span className="text-[10px] text-muted-foreground">—</span>}
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-muted-foreground">{formatDate(c.updatedAt)}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-0.5">
                              <Button asChild size="icon" variant="ghost" className="h-7 w-7" title="View">
                                <Link href={`/competitors/${c.id}`}><Eye className="h-3.5 w-3.5" /></Link>
                              </Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit" onClick={() => { setEditing(c); setOpen(true); }}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon" variant="ghost"
                                className="h-7 w-7 text-rose-300 hover:text-rose-200"
                                onClick={() => onDelete(c)} disabled={deletingId === c.id} title="Delete"
                              >
                                {deletingId === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </TabsContent>

      <TabsContent value="comparison">
        <ComparisonTable own={ownMetrics} competitors={competitors} />
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------------
// Add/Edit competitor form (used in the dialog)
// ---------------------------------------------------------------------
function CompetitorForm({
  initial, onSubmit, pending, onCancel
}: {
  initial?: CompetitorRowUI;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="name">Competitor name</Label>
          <Input id="name" name="name" defaultValue={initial?.name ?? ""} placeholder="Competitor Co." />
        </div>
        <div className="space-y-2">
          <Label htmlFor="domain">Domain *</Label>
          <Input id="domain" name="domain" required defaultValue={initial?.domain ?? ""} placeholder="competitor.com" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input id="location" name="location" defaultValue={initial?.location ?? ""} placeholder="Austin, TX" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="estimatedTraffic">Estimated traffic / mo</Label>
          <Input id="estimatedTraffic" name="estimatedTraffic" type="number" min="0" defaultValue={initial?.estimatedTraffic ?? 0} />
        </div>
        <div className="col-span-2 space-y-2">
          <Label htmlFor="mainServices">Main services (comma separated)</Label>
          <Input id="mainServices" name="mainServices" defaultValue={initial?.mainServices.join(", ") ?? ""} placeholder="Emergency plumbing, Water heater install, Drain cleaning" />
        </div>
        <div className="col-span-2 space-y-2">
          <Label htmlFor="estimatedAuthority">Authority score (0-100)</Label>
          <Input id="estimatedAuthority" name="estimatedAuthority" type="number" min="0" max="100" defaultValue={initial?.estimatedAuthority ?? 0} />
        </div>
        <div className="col-span-2 space-y-2">
          <Label htmlFor="topPages">Top pages (one per line)</Label>
          <Textarea id="topPages" name="topPages" rows={3} defaultValue={initial?.topPages.join("\n") ?? ""} className="font-mono text-xs" />
        </div>
        <div className="col-span-2 space-y-2">
          <Label htmlFor="backlinkNotes">Backlink / citation notes</Label>
          <Textarea id="backlinkNotes" name="backlinkNotes" rows={2} defaultValue={initial?.backlinkNotes ?? ""} />
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Gaps, weaknesses, opportunities, and comparison metrics are managed on the competitor's detail page.
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending} className="gap-2">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {initial ? "Save" : "Add competitor"}
        </Button>
      </DialogFooter>
    </form>
  );
}
