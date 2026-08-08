import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, Globe, MapPin, Building2, Search, Sparkles, FileText, Swords,
  KanbanSquare, CheckCircle2, XCircle, Settings as SettingsIcon, ExternalLink,
  Pencil
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { computeProjectScores } from "@/lib/scoring";
import { ScoreCard } from "@/components/score/score-card";
import { ProjectForm } from "../project-form";
import { cn, formatDate, formatNumber, opportunityScore } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TAB_VALUES = ["overview", "keywords", "ai", "content", "competitors", "tasks", "edit"] as const;
type TabValue = typeof TAB_VALUES[number];

const STATUS_BADGE: Record<string, "success" | "info" | "warning" | "muted" | "destructive" | "secondary"> = {
  active: "success", paused: "warning", archived: "muted"
};

export default async function ProjectDetail({
  params, searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab: TabValue = (TAB_VALUES as readonly string[]).includes(sp.tab ?? "")
    ? (sp.tab as TabValue)
    : "overview";

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      keywords: { orderBy: { updatedAt: "desc" } },
      aiTests:  { orderBy: { updatedAt: "desc" }, include: { results: { orderBy: { checkedAt: "desc" } } } },
      aiResults: { orderBy: { checkedAt: "desc" } },
      contentItems: { orderBy: { updatedAt: "desc" }, include: { briefs: { orderBy: { version: "desc" }, take: 1 } } },
      tasks: { orderBy: [{ status: "asc" }, { updatedAt: "desc" }] },
      competitorRows: { orderBy: { estimatedAuthority: "desc" } }
    }
  });
  if (!project) notFound();

  const scores = computeProjectScores({
    keywords: project.keywords,
    aiChecks: project.aiResults,
    content: project.contentItems,
    tasks: project.tasks,
    hasGbp: !!project.gbpUrl
  });

  const services = (project.mainServices as string[]) ?? [];
  const competitorDomains = (project.competitors as string[]) ?? [];
  const location = [project.city, project.state, project.country].filter(Boolean).join(", ");

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 gap-1 text-muted-foreground">
        <Link href="/projects"><ArrowLeft className="h-4 w-4" /> All projects</Link>
      </Button>

      <PageHeader
        title={project.businessName}
        description={project.notes ?? `Project hub for ${project.domain}`}
        icon={Globe}
        actions={
          <>
            <a href={`https://${project.domain}`} target="_blank" rel="noreferrer"
               className="inline-flex items-center gap-1 text-xs text-brand-300 hover:underline">
              {project.domain} <ExternalLink className="h-3 w-3" />
            </a>
            <Badge variant={STATUS_BADGE[project.status] ?? "muted"} className="capitalize">{project.status}</Badge>
            {project.industry && <Badge variant="secondary"><Building2 className="mr-1 h-3 w-3" /> {project.industry}</Badge>}
            {location && <Badge variant="outline"><MapPin className="mr-1 h-3 w-3" /> {location}</Badge>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 mb-6">
        <ScoreCard label="Overall"   value={scores.overall}   icon={Sparkles} accent="brand" />
        <ScoreCard label="Organic"   value={scores.organic}   icon={Search} />
        <ScoreCard label="Local"     value={scores.local}     icon={MapPin} accent="cyan" />
        <ScoreCard label="AEO"       value={scores.aeo}       accent="violet" />
        <ScoreCard label="GEO"       value={scores.geo}       accent="amber" />
        <ScoreCard label="Content"   value={scores.content}   accent="rose" />
      </div>

      <Tabs defaultValue={tab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="keywords">Keywords <Badge variant="muted" className="ml-1.5 text-[9px]">{project.keywords.length}</Badge></TabsTrigger>
          <TabsTrigger value="ai">AI Tests <Badge variant="muted" className="ml-1.5 text-[9px]">{project.aiTests.length}</Badge></TabsTrigger>
          <TabsTrigger value="content">Content <Badge variant="muted" className="ml-1.5 text-[9px]">{project.contentItems.length}</Badge></TabsTrigger>
          <TabsTrigger value="competitors">Competitors <Badge variant="muted" className="ml-1.5 text-[9px]">{project.competitorRows.length}</Badge></TabsTrigger>
          <TabsTrigger value="tasks">Tasks <Badge variant="muted" className="ml-1.5 text-[9px]">{project.tasks.length}</Badge></TabsTrigger>
          <TabsTrigger value="edit"><Pencil className="mr-1 h-3 w-3" /> Edit</TabsTrigger>
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <SummaryCard icon={Search} title="Keywords" value={project.keywords.length} href="/keywords" cta="Manage" />
            <SummaryCard icon={Sparkles} title="AI runs logged" value={project.aiResults.length} href="/ai-visibility" cta="Open tracker" hint={`${project.aiTests.length} active tests`} />
            <SummaryCard icon={FileText} title="Content items" value={project.contentItems.length} href="/content" cta="View pipeline" />
            <SummaryCard icon={Swords} title="Competitors" value={project.competitorRows.length} href="/competitors" cta="Compare" hint={competitorDomains.length > 0 ? `Quick refs: ${competitorDomains.slice(0, 2).join(", ")}` : undefined} />
            <SummaryCard icon={KanbanSquare} title="Tasks" value={project.tasks.length} href="/tasks" cta="Open board" hint={`${project.tasks.filter((t) => t.status === "completed").length} completed`} />
            <SummaryCard icon={SettingsIcon} title="GBP" value={project.gbpUrl ? "Linked" : "Missing"} href={project.gbpUrl ?? "?tab=edit"} cta={project.gbpUrl ? "Open profile" : "Add GBP"} ok={!!project.gbpUrl} />

            {services.length > 0 && (
              <Card className="lg:col-span-3">
                <CardHeader><CardTitle className="text-sm">Main services</CardTitle></CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {services.map((s, i) => <Badge key={i} variant="outline">{s}</Badge>)}
                </CardContent>
              </Card>
            )}

            {project.serviceArea && (
              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2"><MapPin className="h-4 w-4 text-cyan-300" /> Service area</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{project.serviceArea}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* KEYWORDS */}
        <TabsContent value="keywords">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Tracked keywords</CardTitle>
                  <CardDescription>Top by opportunity score. Manage all in the Keywords module.</CardDescription>
                </div>
                <Button asChild size="sm" variant="outline"><Link href="/keywords">Open keywords</Link></Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {project.keywords.length === 0 ? (
                <p className="px-6 py-10 text-center text-sm text-muted-foreground">No keywords tracked yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-medium">Keyword</th>
                        <th className="px-4 py-2.5 text-left font-medium">Intent</th>
                        <th className="px-4 py-2.5 text-right font-medium">Volume</th>
                        <th className="px-4 py-2.5 text-center font-medium">Rank</th>
                        <th className="px-4 py-2.5 text-center font-medium">Opp.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {project.keywords.slice(0, 20).map((k) => {
                        const opp = opportunityScore({ ...k, cpc: Number(k.cpc) } as any);
                        return (
                          <tr key={k.id} className="border-b border-border/40 hover:bg-secondary/30">
                            <td className="px-4 py-2.5">
                              <p className="font-medium">{k.keyword}</p>
                              {k.location && <p className="text-[10px] text-muted-foreground">{k.location}</p>}
                            </td>
                            <td className="px-4 py-2.5"><Badge variant="muted" className="capitalize text-[10px]">{k.intent}</Badge></td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(k.searchVolume)}</td>
                            <td className="px-4 py-2.5 text-center">
                              {k.currentRank == null ? (
                                <Badge variant="muted" className="text-[10px]">—</Badge>
                              ) : (
                                <Badge variant={k.currentRank <= 3 ? "success" : k.currentRank <= 10 ? "info" : k.currentRank <= 20 ? "warning" : "destructive"} className="text-[10px]">#{k.currentRank}</Badge>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-center tabular-nums font-semibold">{opp}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {project.keywords.length > 20 && (
                    <p className="border-t border-border/40 px-4 py-3 text-center text-[10px] text-muted-foreground">
                      Showing 20 of {project.keywords.length}. <Link href="/keywords" className="text-brand-300 hover:underline">View all →</Link>
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* AI TESTS */}
        <TabsContent value="ai">
          <div className="grid gap-3">
            {project.aiTests.length === 0 ? (
              <Card className="p-10 text-center text-sm text-muted-foreground">
                No AI visibility tests yet. <Link href="/ai-visibility" className="text-brand-300 hover:underline">Create one →</Link>
              </Card>
            ) : (
              project.aiTests.map((t) => {
                const platforms = (t.platforms as string[]) ?? [];
                const hits = t.results.filter((r) => r.brandMentioned).length;
                return (
                  <Card key={t.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="text-sm font-medium leading-snug">{t.prompt}</CardTitle>
                          <CardDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                            <Badge variant="muted" className="capitalize">{t.cadence}</Badge>
                            {t.enabled ? <Badge variant="success">Enabled</Badge> : <Badge variant="muted">Paused</Badge>}
                            <span>{t.results.length} runs · {hits} brand hits</span>
                            {t.lastRunAt && <span>· last {formatDate(t.lastRunAt)}</span>}
                          </CardDescription>
                        </div>
                        <Button asChild size="sm" variant="outline"><Link href="/ai-visibility">Open</Link></Button>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                      {platforms.map((p) => {
                        const last = t.results.find((r) => r.platform === p);
                        const label = ({chatgpt:"ChatGPT",perplexity:"Perplexity",gemini:"Gemini",claude:"Claude",ai_overview:"AI Overview"} as Record<string,string>)[p] ?? p;
                        return (
                          <span key={p} className={cn(
                            "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
                            last
                              ? last.brandMentioned
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
                              : "border-border bg-secondary/30 text-muted-foreground"
                          )}>
                            {last
                              ? (last.brandMentioned ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />)
                              : "·"}
                            {label}{last?.position && <span className="tabular-nums">#{last.position}</span>}
                          </span>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* CONTENT */}
        <TabsContent value="content">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {project.contentItems.length === 0 ? (
              <Card className="p-10 text-center text-sm text-muted-foreground md:col-span-2 xl:col-span-3">
                No content items yet. <Link href="/content" className="text-brand-300 hover:underline">Create one →</Link>
              </Card>
            ) : (
              project.contentItems.map((c) => {
                const brief = c.briefs[0];
                return (
                  <Card key={c.id} className="group">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="muted" className="capitalize text-[10px]">{c.pageType}</Badge>
                        <Badge
                          variant={c.status === "published" ? "success" : c.status === "refresh" ? "destructive" : c.status === "writing" || c.status === "editing" ? "warning" : "muted"}
                          className="capitalize text-[10px]"
                        >{c.status}</Badge>
                      </div>
                      <CardTitle className="text-sm font-semibold leading-snug">{c.title}</CardTitle>
                      {c.primaryKeyword && <CardDescription className="text-xs text-brand-300">{c.primaryKeyword}</CardDescription>}
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {brief?.schemaType && <Badge variant="outline" className="text-[10px]">{brief.schemaType}</Badge>}
                        {brief && <Badge variant="secondary" className="text-[10px]">{brief.targetWords} words</Badge>}
                        {brief && <Badge variant="muted" className="text-[10px]">brief v{brief.version}</Badge>}
                      </div>
                      {brief?.aiAngle && <p className="line-clamp-2 text-xs text-muted-foreground">{brief.aiAngle}</p>}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* COMPETITORS */}
        <TabsContent value="competitors">
          {project.competitorRows.length === 0 && competitorDomains.length === 0 ? (
            <Card className="p-10 text-center text-sm text-muted-foreground">
              No competitors tracked. <Link href="/competitors" className="text-brand-300 hover:underline">Add one →</Link>
            </Card>
          ) : (
            <div className="space-y-4">
              {competitorDomains.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Quick references</CardTitle>
                    <CardDescription className="text-xs">From project setup. Promote to a full tracking row in the Competitors module.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {competitorDomains.map((d, i) => (
                      <a key={i} href={`https://${d}`} target="_blank" rel="noreferrer">
                        <Badge variant="outline" className="gap-1"><Globe className="h-3 w-3" /> {d}</Badge>
                      </a>
                    ))}
                  </CardContent>
                </Card>
              )}
              {project.competitorRows.length > 0 && (
                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b border-border bg-secondary/30 text-xs uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 text-left font-medium">Competitor</th>
                            <th className="px-4 py-2.5 text-left font-medium">Authority</th>
                            <th className="px-4 py-2.5 text-left font-medium">AI gaps</th>
                          </tr>
                        </thead>
                        <tbody>
                          {project.competitorRows.map((c) => {
                            const agaps = (c.aiVisibilityGaps as string[]) ?? [];
                            return (
                              <tr key={c.id} className="border-b border-border/40 hover:bg-secondary/30">
                                <td className="px-4 py-2.5">
                                  <p className="font-medium">{c.name ?? c.domain}</p>
                                  <a href={`https://${c.domain}`} target="_blank" rel="noreferrer" className="text-[10px] text-brand-300 hover:underline">{c.domain}</a>
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <span className="w-7 tabular-nums text-sm font-semibold">{c.estimatedAuthority}</span>
                                    <Progress value={c.estimatedAuthority} className="h-1.5 w-20" />
                                  </div>
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="flex flex-wrap gap-1">
                                    {agaps.slice(0, 3).map((g, i) => <Badge key={i} variant="destructive" className="text-[10px]">{g}</Badge>)}
                                    {agaps.length === 0 && <span className="text-[10px] text-muted-foreground">—</span>}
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
            </div>
          )}
        </TabsContent>

        {/* TASKS */}
        <TabsContent value="tasks">
          {project.tasks.length === 0 ? (
            <Card className="p-10 text-center text-sm text-muted-foreground">
              No tasks for this project yet. <Link href="/tasks" className="text-brand-300 hover:underline">Open the board →</Link>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="divide-y divide-border/40">
                  {project.tasks.slice(0, 20).map((t) => (
                    <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                      <span className={cn(
                        "h-2 w-2 rounded-full shrink-0",
                        t.status === "completed" ? "bg-emerald-400"
                          : t.status === "in_progress" ? "bg-amber-400"
                          : t.status === "review" ? "bg-cyan-400"
                          : t.status === "priority" ? "bg-rose-400"
                          : "bg-muted-foreground"
                      )} />
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-medium">{t.title}</p>
                        <p className="text-[10px] text-muted-foreground">{t.category} · {t.status.replace("_", " ")}</p>
                      </div>
                      <Badge
                        variant={t.priority === "critical" ? "destructive" : t.priority === "high" ? "warning" : t.priority === "medium" ? "info" : "muted"}
                        className="text-[10px] capitalize"
                      >{t.priority}</Badge>
                      {t.dueDate && <span className="text-[10px] text-muted-foreground">{formatDate(t.dueDate)}</span>}
                    </div>
                  ))}
                </div>
                {project.tasks.length > 20 && (
                  <p className="border-t border-border/40 px-4 py-3 text-center text-[10px] text-muted-foreground">
                    Showing 20 of {project.tasks.length}. <Link href="/tasks" className="text-brand-300 hover:underline">Open board →</Link>
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* EDIT */}
        <TabsContent value="edit">
          <Card>
            <CardContent className="p-6">
              <ProjectForm project={{
                id: project.id,
                businessName: project.businessName,
                domain: project.domain,
                country: project.country,
                state: project.state,
                city: project.city,
                serviceArea: project.serviceArea,
                industry: project.industry,
                mainServices: project.mainServices,
                competitors: project.competitors,
                gbpUrl: project.gbpUrl,
                notes: project.notes,
                brandColor: project.brandColor,
                status: project.status
              }} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

function SummaryCard({
  icon: Icon, title, value, href, cta, hint, ok
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string; value: number | string; href: string; cta: string; hint?: string; ok?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Icon className="h-4 w-4 text-brand-300" /> {title}
        </CardTitle>
        <CardDescription className="text-xs">
          <span className={cn("text-2xl font-semibold tabular-nums", typeof value === "string" && (ok ? "text-emerald-300" : "text-rose-300"))}>{value}</span>
          {hint && <span className="ml-2 text-muted-foreground">{hint}</span>}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild size="sm" variant="outline" className="w-full"><Link href={href}>{cta}</Link></Button>
      </CardContent>
    </Card>
  );
}
