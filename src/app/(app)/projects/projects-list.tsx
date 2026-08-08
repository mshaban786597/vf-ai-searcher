"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Search, Filter, MapPin, Globe, Building2, Pencil, Trash2, Eye,
  LayoutGrid, List as ListIcon, X, Loader2, ArrowUpRight
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatDate, scoreColor } from "@/lib/utils";
import { deleteProject } from "@/app/actions/projects";

export type ProjectRow = {
  id: string;
  businessName: string;
  domain: string;
  country: string;
  state: string | null;
  city: string | null;
  industry: string | null;
  status: string;
  brandColor: string;
  updatedAt: string;
  counts: { keywords: number; aiResults: number; content: number; tasks: number; competitors: number };
  scores: { overall: number; organic: number; aeo: number };
};

export function ProjectsList({ rows }: { rows: ProjectRow[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [q, setQ] = useState("");
  const [industry, setIndustry] = useState("all");
  const [location, setLocation] = useState("all");
  const [status, setStatus] = useState("all");
  const [view, setView] = useState<"grid" | "table">("table");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const industries = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) if (r.industry) s.add(r.industry);
    return [...s].sort();
  }, [rows]);

  const locations = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) {
      if (r.city) s.add(`${r.city}${r.state ? ", " + r.state : ""}`);
      else if (r.state) s.add(r.state);
      else if (r.country) s.add(r.country);
    }
    return [...s].sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (industry !== "all" && r.industry !== industry) return false;
      if (location !== "all") {
        const loc = r.city ? `${r.city}${r.state ? ", " + r.state : ""}` : (r.state ?? r.country);
        if (loc !== location) return false;
      }
      if (needle) {
        const hay = [
          r.businessName, r.domain, r.industry ?? "", r.city ?? "",
          r.state ?? "", r.country
        ].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, q, status, industry, location]);

  async function onDelete(row: ProjectRow) {
    if (!confirm(`Delete "${row.businessName}"?\n\nThis removes all keywords, AI tests, content, competitors, tasks, and reports.`)) return;
    setDeletingId(row.id);
    start(async () => {
      try {
        await deleteProject(row.id);
        toast.success(`Deleted "${row.businessName}"`);
        router.refresh();
      } catch (err: any) {
        toast.error("Failed to delete", { description: err?.message ?? "Unexpected error" });
      } finally {
        setDeletingId(null);
      }
    });
  }

  const hasActiveFilter = q || industry !== "all" || location !== "all" || status !== "all";

  return (
    <>
      <Card className="mb-4">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by business name, domain, industry, city..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={industry} onValueChange={setIndustry}>
              <SelectTrigger className="w-[160px]">
                <Building2 className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="Industry" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All industries</SelectItem>
                {industries.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={location} onValueChange={setLocation}>
              <SelectTrigger className="w-[180px]">
                <MapPin className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All locations</SelectItem>
                {locations.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilter && (
              <Button variant="ghost" size="sm" className="gap-1" onClick={() => {
                setQ(""); setIndustry("all"); setLocation("all"); setStatus("all");
              }}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}

            <div className="ml-auto inline-flex rounded-lg border border-border bg-secondary/40 p-0.5">
              <Button size="sm" variant={view === "table" ? "secondary" : "ghost"} className="h-7 gap-1.5 px-2.5" onClick={() => setView("table")}>
                <ListIcon className="h-3.5 w-3.5" /> Table
              </Button>
              <Button size="sm" variant={view === "grid" ? "secondary" : "ghost"} className="h-7 gap-1.5 px-2.5" onClick={() => setView("grid")}>
                <LayoutGrid className="h-3.5 w-3.5" /> Grid
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          <Filter className="mx-auto mb-2 h-5 w-5 opacity-50" />
          No projects match these filters.
        </Card>
      ) : view === "table" ? (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Business</th>
                    <th className="px-4 py-3 text-left font-medium">Industry</th>
                    <th className="px-4 py-3 text-left font-medium">Location</th>
                    <th className="px-4 py-3 text-center font-medium">SEO</th>
                    <th className="px-4 py-3 text-center font-medium">AI Vis.</th>
                    <th className="px-4 py-3 text-center font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Updated</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const loc = [p.city, p.state, p.country].filter(Boolean).join(", ");
                    return (
                      <tr key={p.id} className="border-b border-border/40 transition-colors hover:bg-secondary/30">
                        <td className="px-4 py-3">
                          <Link href={`/projects/${p.id}`} className="flex items-center gap-2.5 group">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.brandColor, boxShadow: `0 0 8px ${p.brandColor}` }} />
                            <div className="min-w-0">
                              <p className="truncate font-medium group-hover:text-brand-300 transition-colors">{p.businessName}</p>
                              <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                <Globe className="h-2.5 w-2.5" /> {p.domain}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          {p.industry ? <Badge variant="secondary" className="text-[10px]">{p.industry}</Badge> : <span className="text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3" /> {loc || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <ScoreCell value={p.scores.organic} />
                        </td>
                        <td className="px-4 py-3">
                          <ScoreCell value={p.scores.aeo} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge
                            variant={p.status === "active" ? "success" : p.status === "paused" ? "warning" : "muted"}
                            className="text-[10px] capitalize"
                          >{p.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-muted-foreground">{formatDate(p.updatedAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-0.5">
                            <Button asChild size="icon" variant="ghost" className="h-7 w-7" title="View">
                              <Link href={`/projects/${p.id}`}><Eye className="h-3.5 w-3.5" /></Link>
                            </Button>
                            <Button asChild size="icon" variant="ghost" className="h-7 w-7" title="Edit">
                              <Link href={`/projects/${p.id}?tab=edit`}><Pencil className="h-3.5 w-3.5" /></Link>
                            </Button>
                            <Button
                              size="icon" variant="ghost"
                              className="h-7 w-7 text-rose-300 hover:text-rose-200"
                              onClick={() => onDelete(p)}
                              disabled={deletingId === p.id}
                              title="Delete"
                            >
                              {deletingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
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
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const loc = [p.city, p.state, p.country].filter(Boolean).join(", ");
            return (
              <Card key={p.id} className="group relative overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-1"
                  style={{ background: `linear-gradient(90deg, ${p.brandColor}, transparent)` }}
                />
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.brandColor, boxShadow: `0 0 10px ${p.brandColor}` }} />
                        <Link href={`/projects/${p.id}`} className="truncate hover:text-brand-300 transition-colors">{p.businessName}</Link>
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1.5 mt-1">
                        <Globe className="h-3 w-3" /> {p.domain}
                      </CardDescription>
                    </div>
                    <Button asChild size="icon" variant="ghost" className="opacity-0 transition-opacity group-hover:opacity-100">
                      <Link href={`/projects/${p.id}`}><ArrowUpRight className="h-4 w-4" /></Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {p.industry && <Badge variant="secondary" className="text-[10px]"><Building2 className="mr-1 h-3 w-3" /> {p.industry}</Badge>}
                    {loc && <Badge variant="outline" className="text-[10px]"><MapPin className="mr-1 h-3 w-3" /> {loc}</Badge>}
                    <Badge
                      variant={p.status === "active" ? "success" : p.status === "paused" ? "warning" : "muted"}
                      className="text-[10px] capitalize"
                    >{p.status}</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-border/40 pt-3">
                    <ScoreMini label="SEO" value={p.scores.organic} />
                    <ScoreMini label="AI Vis." value={p.scores.aeo} />
                  </div>

                  <div className="grid grid-cols-5 gap-2 border-t border-border/40 pt-3">
                    {[
                      { l: "KW", v: p.counts.keywords },
                      { l: "AI", v: p.counts.aiResults },
                      { l: "CT", v: p.counts.content },
                      { l: "CP", v: p.counts.competitors },
                      { l: "TK", v: p.counts.tasks }
                    ].map((s, i) => (
                      <div key={i} className="rounded-md bg-secondary/40 px-2 py-1.5 text-center">
                        <p className="text-xs font-semibold tabular-nums">{s.v}</p>
                        <p className="text-[9px] uppercase tracking-wider text-muted-foreground">{s.l}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-border/40 pt-3 text-[10px]">
                    <span className="text-muted-foreground">Updated {formatDate(p.updatedAt)}</span>
                    <div className="flex gap-0.5">
                      <Button asChild size="icon" variant="ghost" className="h-6 w-6"><Link href={`/projects/${p.id}`} title="View"><Eye className="h-3 w-3" /></Link></Button>
                      <Button asChild size="icon" variant="ghost" className="h-6 w-6"><Link href={`/projects/${p.id}?tab=edit`} title="Edit"><Pencil className="h-3 w-3" /></Link></Button>
                      <Button
                        size="icon" variant="ghost"
                        className="h-6 w-6 text-rose-300 hover:text-rose-200"
                        onClick={() => onDelete(p)}
                        disabled={deletingId === p.id}
                        title="Delete"
                      >
                        {deletingId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-center text-[10px] text-muted-foreground">
        Showing {filtered.length} of {rows.length} projects
        {hasActiveFilter && " (filtered)"}
      </p>
    </>
  );
}

function ScoreCell({ value }: { value: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      <span className={cn("w-7 text-right text-sm font-semibold tabular-nums", scoreColor(value))}>{value}</span>
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            value >= 80 ? "bg-emerald-400" : value >= 60 ? "bg-amber-400" : value >= 40 ? "bg-orange-400" : "bg-rose-400"
          )}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function ScoreMini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border/40 bg-secondary/30 p-2">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className={cn("text-sm font-semibold tabular-nums", scoreColor(value))}>{value}</span>
      </div>
      <Progress value={value} className="h-1" />
    </div>
  );
}
