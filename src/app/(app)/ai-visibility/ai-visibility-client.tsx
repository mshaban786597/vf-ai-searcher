"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Pencil, Trash2, MessageSquare, CheckCircle2, XCircle, Play,
  FlaskConical, History, BarChart3, Activity, Loader2, Quote,
  Globe, MapPin, Target, Filter, Search as SearchIcon, X, Sparkles
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createAiTest, updateAiTest, deleteAiTest, deleteAiResult } from "@/app/actions/ai-tests";
import { cn, formatDate } from "@/lib/utils";

export type TestRow = {
  id: string;
  projectId: string;
  prompt: string;
  platforms: string[];
  cadence: string;
  enabled: boolean;
  tags: string[];
  targetLocation: string | null;
  intent: string;
  priority: string;
  notes: string | null;
  lastRunAt: string | null;
  resultCount: number;
  brandHits: number;
};

export type ResultRow = {
  id: string;
  testId: string;
  projectId: string;
  platform: string;
  brandMentioned: boolean;
  position: number | null;
  citedUrls: string[];
  competitorsMentioned: string[];
  sentiment: string;
  missingEntities: string[];
  actions: string[];
  rawAnswer: string | null;
  checkedAt: string;
};

const PLATFORMS = ["chatgpt", "perplexity", "gemini", "claude", "ai_overview"] as const;
const PLATFORM_META: Record<string, { label: string; color: string }> = {
  chatgpt:     { label: "ChatGPT",     color: "#10a37f" },
  perplexity:  { label: "Perplexity",  color: "#20808d" },
  gemini:      { label: "Gemini",      color: "#4285f4" },
  claude:      { label: "Claude",      color: "#cc785c" },
  ai_overview: { label: "AI Overview", color: "#a855f7" }
};
const INTENTS = ["informational", "commercial", "transactional", "navigational", "local"];
const PRIORITIES = ["low", "medium", "high", "critical"];
const CADENCES = ["manual", "daily", "weekly", "monthly"];

export function AIVisibilityClient({
  projectId,
  projectName,
  projectDomain,
  tests,
  results
}: {
  projectId: string;
  projectName: string;
  projectDomain: string;
  tests: TestRow[];
  results: ResultRow[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [testOpen, setTestOpen] = useState(false);
  const [editTest, setEditTest] = useState<TestRow | null>(null);

  const [q, setQ] = useState("");
  const [intentFilter, setIntentFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const filteredTests = useMemo(() => tests.filter((t) => {
    if (intentFilter !== "all" && t.intent !== intentFilter) return false;
    if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
    if (q) {
      const hay = (t.prompt + " " + (t.targetLocation ?? "") + " " + t.tags.join(" ")).toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  }), [tests, q, intentFilter, priorityFilter]);

  const resultsByTest = useMemo(() => {
    const map = new Map<string, ResultRow[]>();
    for (const r of results) {
      const arr = map.get(r.testId) ?? [];
      arr.push(r);
      map.set(r.testId, arr);
    }
    return map;
  }, [results]);

  async function onTestSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("projectId", projectId);
    start(async () => {
      try {
        if (editTest) await updateAiTest(editTest.id, fd);
        else await createAiTest(fd);
        toast.success(editTest ? "Question updated" : "Question added");
        setTestOpen(false); setEditTest(null);
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  async function onTestDelete(id: string) {
    if (!confirm("Delete this question and all its results?")) return;
    start(async () => {
      try {
        await deleteAiTest(id);
        toast.success("Deleted");
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  async function onResultDelete(id: string) {
    if (!confirm("Delete this run?")) return;
    start(async () => {
      try { await deleteAiResult(id); toast.success("Deleted"); router.refresh(); }
      catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  const hasActiveFilter = q || intentFilter !== "all" || priorityFilter !== "all";

  return (
    <Tabs defaultValue="questions">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="questions"><FlaskConical className="mr-1.5 h-3.5 w-3.5" /> Questions ({tests.length})</TabsTrigger>
          <TabsTrigger value="results"><History className="mr-1.5 h-3.5 w-3.5" /> Results ({results.length})</TabsTrigger>
          <TabsTrigger value="dashboard"><BarChart3 className="mr-1.5 h-3.5 w-3.5" /> Dashboard</TabsTrigger>
        </TabsList>
        <Dialog open={testOpen} onOpenChange={(o) => { setTestOpen(o); if (!o) setEditTest(null); }}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Add question</Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{editTest ? "Edit question" : "Add a question to track"}</DialogTitle>
              <DialogDescription>
                A question is a prompt people might ask an AI surface. Each run on each platform creates a separate Result row.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={onTestSubmit} className="grid gap-4">
              <div className="space-y-2">
                <Label htmlFor="prompt">Question / prompt *</Label>
                <Textarea id="prompt" name="prompt" required rows={2} defaultValue={editTest?.prompt}
                  placeholder="best gutter company in Panama City FL" />
                <p className="text-[10px] text-muted-foreground">Write the question exactly as a customer would ask an AI.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Platforms to test</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PLATFORMS.map((p) => {
                      const checked = editTest ? editTest.platforms.includes(p) : true;
                      return (
                        <label key={p} className="flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background/50 px-2 py-1.5 text-xs">
                          <input type="checkbox" name="platforms" value={p} defaultChecked={checked} className="h-3.5 w-3.5 accent-brand-500" />
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: PLATFORM_META[p].color }} />
                          {PLATFORM_META[p].label}
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Frequency</Label>
                  <Select name="cadence" defaultValue={editTest?.cadence ?? "manual"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{CADENCES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
                  </Select>
                  <label className="mt-2 flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input bg-background/50 px-3 text-sm">
                    <input type="checkbox" name="enabled" defaultChecked={editTest?.enabled ?? true} className="h-4 w-4 accent-brand-500" />
                    Enabled
                  </label>
                </div>
                <div className="space-y-2">
                  <Label>Intent</Label>
                  <Select name="intent" defaultValue={editTest?.intent ?? "commercial"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{INTENTS.map((i) => <SelectItem key={i} value={i} className="capitalize">{i}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select name="priority" defaultValue={editTest?.priority ?? "medium"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="targetLocation">Target location</Label>
                  <Input id="targetLocation" name="targetLocation" defaultValue={editTest?.targetLocation ?? ""} placeholder="Panama City, FL" />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="tags">Tags (comma separated)</Label>
                  <Input id="tags" name="tags" defaultValue={editTest?.tags.join(", ")} placeholder="emergency, money keyword, local" />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea id="notes" name="notes" rows={2} defaultValue={editTest?.notes ?? ""}
                    placeholder="Why this question matters, what a winning answer would look like..." />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setTestOpen(false); setEditTest(null); }}>Cancel</Button>
                <Button type="submit" disabled={pending} className="gap-2">
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editTest ? "Save" : "Add question"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* ============ QUESTIONS TAB ============ */}
      <TabsContent value="questions">
        <Card className="mb-4">
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search prompt, location, tag..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={intentFilter} onValueChange={setIntentFilter}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Intent" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All intents</SelectItem>
                  {INTENTS.map((i) => <SelectItem key={i} value={i} className="capitalize">{i}</SelectItem>)}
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
                <Button variant="ghost" size="sm" className="gap-1" onClick={() => { setQ(""); setIntentFilter("all"); setPriorityFilter("all"); }}>
                  <X className="h-3.5 w-3.5" /> Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {filteredTests.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted-foreground">
            {tests.length === 0 ? <>No questions yet. Click <strong>Add question</strong> to track your first AI prompt.</>
              : <><Filter className="mx-auto mb-2 h-5 w-5 opacity-50" /> No questions match these filters.</>}
          </Card>
        ) : (
          <div className="grid gap-3">
            {filteredTests.map((t) => {
              const runs = resultsByTest.get(t.id) ?? [];
              return (
                <Card key={t.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="flex items-start gap-2 text-base font-medium leading-snug">
                          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
                          <span>{t.prompt}</span>
                        </CardTitle>
                        <CardDescription className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                          <Badge variant={t.priority === "critical" ? "destructive" : t.priority === "high" ? "warning" : t.priority === "medium" ? "info" : "muted"} className="capitalize">{t.priority}</Badge>
                          <Badge variant="muted" className="capitalize">{t.intent}</Badge>
                          <Badge variant="outline" className="capitalize">{t.cadence}</Badge>
                          {t.enabled ? <Badge variant="success">Enabled</Badge> : <Badge variant="muted">Paused</Badge>}
                          {t.targetLocation && <Badge variant="outline" className="gap-1"><MapPin className="h-3 w-3" /> {t.targetLocation}</Badge>}
                          <span className="text-muted-foreground">·</span>
                          <span>{runs.length} runs · {t.brandHits} brand hits</span>
                          {t.lastRunAt && <span>· last {formatDate(t.lastRunAt)}</span>}
                        </CardDescription>
                        {t.tags.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {t.tags.map((tg, i) => <Badge key={i} variant="outline" className="text-[10px]">{tg}</Badge>)}
                          </div>
                        )}
                        {t.notes && (
                          <p className="mt-2 flex items-start gap-1.5 rounded-md border border-border/40 bg-secondary/20 p-2 text-xs text-muted-foreground">
                            <Quote className="mt-0.5 h-3 w-3 shrink-0 opacity-50" /> {t.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button asChild size="sm" className="gap-1">
                          <Link href={`/ai-visibility/${t.id}/run`}><Play className="h-3.5 w-3.5" /> Run test</Link>
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => { setEditTest(t); setTestOpen(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="text-rose-300" onClick={() => onTestDelete(t.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {t.platforms.map((p) => {
                        const last = runs.find((r) => r.platform === p);
                        return (
                          <Link
                            key={p}
                            href={`/ai-visibility/${t.id}/run?platform=${p}`}
                            className={cn(
                              "group inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors",
                              last
                                ? last.brandMentioned
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                                : "border-border bg-secondary/30 text-muted-foreground hover:border-brand-500/40"
                            )}
                          >
                            {last
                              ? (last.brandMentioned ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />)
                              : <Play className="h-3 w-3" />}
                            {PLATFORM_META[p].label}
                            {last?.position && <span className="tabular-nums opacity-80">#{last.position}</span>}
                          </Link>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </TabsContent>

      {/* ============ RESULTS TAB ============ */}
      <TabsContent value="results">
        {results.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted-foreground">
            No runs logged yet. Open a question and click <strong>Run test</strong>.
          </Card>
        ) : (
          <Card>
            <div className="divide-y divide-border/40">
              {results.map((r) => {
                const test = tests.find((t) => t.id === r.testId);
                return (
                  <div key={r.id} className="p-4 transition-colors hover:bg-secondary/20">
                    <div className="flex flex-wrap items-start gap-2">
                      <Badge variant="muted" className="capitalize">{PLATFORM_META[r.platform]?.label ?? r.platform}</Badge>
                      {r.brandMentioned ? (
                        <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3 w-3" /> Mentioned {r.position ? `#${r.position}` : ""}</Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Missing</Badge>
                      )}
                      <Badge variant={r.sentiment === "positive" ? "success" : r.sentiment === "negative" ? "destructive" : "secondary"} className="capitalize">{r.sentiment}</Badge>
                      <span className="ml-auto flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">{formatDate(r.checkedAt)}</span>
                        <Button asChild size="sm" variant="ghost"><Link href={`/ai-visibility/${r.testId}/run?platform=${r.platform}`}>Re-run</Link></Button>
                        <Button size="sm" variant="ghost" className="text-rose-300" onClick={() => onResultDelete(r.id)}>Delete</Button>
                      </span>
                    </div>
                    {test && <p className="mt-2 text-sm font-medium leading-snug">{test.prompt}</p>}
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        {r.citedUrls.length > 0 && <Chips title="Cited URLs" items={r.citedUrls} variant="info" />}
                        {r.competitorsMentioned.length > 0 && <Chips title="Competitors mentioned" items={r.competitorsMentioned} variant="warning" />}
                      </div>
                      <div className="space-y-2">
                        {r.missingEntities.length > 0 && <Chips title="Missing entities" items={r.missingEntities} variant="destructive" />}
                        {r.actions.length > 0 && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Recommended actions</p>
                            <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                              {r.actions.map((a, i) => <li key={i} className="flex gap-1.5"><span className="text-brand-300">→</span>{a}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </TabsContent>

      {/* ============ DASHBOARD TAB ============ */}
      <TabsContent value="dashboard">
        <DashboardView tests={tests} results={results} projectDomain={projectDomain} projectName={projectName} />
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------------
// Aggregated dashboard
// ---------------------------------------------------------------------
function DashboardView({
  tests, results, projectDomain, projectName: _projectName
}: {
  tests: TestRow[]; results: ResultRow[]; projectDomain: string; projectName: string;
}) {
  const totalQuestions = tests.length;
  const totalRuns = results.length;
  const brandHits = results.filter((r) => r.brandMentioned).length;
  const competitorHitsTotal = results.reduce((s, r) => s + r.competitorsMentioned.length, 0);
  const sourceCitations = results.filter((r) =>
    r.citedUrls.some((u) => u.toLowerCase().includes(projectDomain.toLowerCase()))
  ).length;

  const brandRate = totalRuns ? Math.round((brandHits / totalRuns) * 100) : 0;
  const competitorRate = totalRuns ? Math.round((competitorHitsTotal / totalRuns) * 100) : 0;
  const sourceRate = totalRuns ? Math.round((sourceCitations / totalRuns) * 100) : 0;

  // Platform-wise visibility
  const platformStats = (Object.keys(PLATFORM_META) as (keyof typeof PLATFORM_META)[]).map((p) => {
    const runs = results.filter((r) => r.platform === p);
    const hits = runs.filter((r) => r.brandMentioned).length;
    return { id: p as string, ...PLATFORM_META[p as string], runs: runs.length, hits, pct: runs.length ? Math.round((hits / runs.length) * 100) : 0 };
  });

  // Top missing entities + actions
  const topMissing = topFrequent(results.flatMap((r) => r.missingEntities)).slice(0, 8);
  const topActions = topFrequent(results.flatMap((r) => r.actions)).slice(0, 6);
  const topCompetitors = topFrequent(results.flatMap((r) => r.competitorsMentioned)).slice(0, 6);

  if (totalRuns === 0) {
    return (
      <Card className="p-10 text-center text-sm text-muted-foreground">
        <BarChart3 className="mx-auto mb-2 h-6 w-6 opacity-50" />
        Run your first test on any question to see your AI visibility dashboard.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi icon={FlaskConical} label="Questions tested" value={totalQuestions} hint={`${totalRuns} runs total`} />
        <Kpi icon={Sparkles}    label="Brand mention rate" value={`${brandRate}%`} hint={`${brandHits}/${totalRuns} runs`} tone={brandRate >= 60 ? "good" : brandRate >= 30 ? "warn" : "bad"} />
        <Kpi icon={Target}      label="Competitor mention rate" value={`${competitorRate}%`} hint={`${competitorHitsTotal} mentions total`} tone="warn" />
        <Kpi icon={Globe}       label="Source citation rate" value={`${sourceRate}%`} hint={`${projectDomain} cited`} tone={sourceRate >= 30 ? "good" : "warn"} />
      </div>

      {/* Platform-wise visibility */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm"><Activity className="h-4 w-4 text-violet-300" /> Platform-wise visibility</CardTitle>
          <CardDescription>Brand mention rate by AI surface.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {platformStats.map((p) => (
            <div key={p.id}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.color, boxShadow: `0 0 6px ${p.color}` }} />
                  <span className="font-medium">{p.label}</span>
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {p.hits}/{p.runs || 0} · <span className="font-medium text-foreground">{p.pct}%</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full transition-all" style={{ width: `${p.pct}%`, background: p.color, boxShadow: `0 0 8px ${p.color}88` }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Top missing + actions + competitors */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><XCircle className="h-4 w-4 text-rose-300" /> Top missing entities</CardTitle>
            <CardDescription>Entities the brand isn't yet associated with in AI answers.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {topMissing.length === 0
              ? <p className="text-xs text-muted-foreground">No gaps recorded yet.</p>
              : topMissing.map((m, i) => <FreqRow key={i} label={m.value} count={m.count} variant="destructive" />)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><Sparkles className="h-4 w-4 text-amber-300" /> Top recommended optimizations</CardTitle>
            <CardDescription>The actions our analyzer keeps proposing.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {topActions.length === 0
              ? <p className="text-xs text-muted-foreground">No actions yet.</p>
              : topActions.map((m, i) => <FreqRow key={i} label={m.value} count={m.count} variant="warning" />)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><Target className="h-4 w-4 text-cyan-300" /> Most-cited competitors</CardTitle>
            <CardDescription>Who AI surfaces are picking over you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {topCompetitors.length === 0
              ? <p className="text-xs text-muted-foreground">No competitor mentions captured.</p>
              : topCompetitors.map((m, i) => <FreqRow key={i} label={m.value} count={m.count} variant="info" />)}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------
function Kpi({
  icon: Icon, label, value, hint, tone
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string | number; hint?: string;
  tone?: "good" | "warn" | "bad";
}) {
  const valueCls = tone === "good" ? "text-emerald-300" : tone === "warn" ? "text-amber-300" : tone === "bad" ? "text-rose-300" : "";
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className={cn("text-3xl font-semibold tabular-nums leading-none", valueCls)}>{value}</p>
      {hint && <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>}
    </Card>
  );
}

function FreqRow({ label, count, variant }: { label: string; count: number; variant: "destructive" | "warning" | "info" }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-secondary/20 px-2.5 py-1.5 text-xs">
      <span className="truncate">{label}</span>
      <Badge variant={variant} className="shrink-0 text-[10px] tabular-nums">×{count}</Badge>
    </div>
  );
}

function Chips({ title, items, variant }: { title: string; items: string[]; variant: "info" | "warning" | "destructive" }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {items.map((u, i) => <Badge key={i} variant={variant} className="text-[10px]">{u}</Badge>)}
      </div>
    </div>
  );
}

function topFrequent(items: string[]): { value: string; count: number }[] {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = it.trim();
    if (!k) continue;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count }));
}
