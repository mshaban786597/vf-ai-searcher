import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Play, MapPin, Quote } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { listProviders } from "@/lib/ai-analyzer";
import { RunForm } from "./run-form";

export const dynamic = "force-dynamic";

const PLATFORM_META: Record<string, { label: string; color: string }> = {
  chatgpt:     { label: "ChatGPT",     color: "#10a37f" },
  perplexity:  { label: "Perplexity",  color: "#20808d" },
  gemini:      { label: "Gemini",      color: "#4285f4" },
  claude:      { label: "Claude",      color: "#cc785c" },
  ai_overview: { label: "AI Overview", color: "#a855f7" }
};

export default async function RunTestPage({
  params, searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ platform?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const test = await prisma.aIVisibilityTest.findUnique({
    where: { id },
    include: {
      project: true,
      results: { orderBy: { checkedAt: "desc" }, take: 10 }
    }
  });
  if (!test) notFound();

  const platforms = (test.platforms as string[]) ?? [];
  const initialPlatform = sp.platform && platforms.includes(sp.platform) ? sp.platform : platforms[0] ?? "chatgpt";

  const providers = listProviders();
  const activeProvider = providers.find((p) => p.available)?.name ?? "heuristic";

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 gap-1 text-muted-foreground">
        <Link href="/ai-visibility"><ArrowLeft className="h-4 w-4" /> Back to questions</Link>
      </Button>

      <PageHeader
        title="Run AI visibility test"
        description="Paste the AI surface's answer, analyze it, review the auto-detected signals, then save."
        icon={Play}
        actions={
          <>
            <Link href={`/projects/${test.project.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-2.5 py-1 text-xs hover:bg-secondary">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: test.project.brandColor }} />
              {test.project.businessName}
            </Link>
            <Badge variant="muted">Analyzer: <span className="ml-1 font-semibold capitalize">{activeProvider}</span></Badge>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* LEFT: question context + recent runs */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-start gap-2 text-base font-medium leading-snug">
                <Quote className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
                <span>{test.prompt}</span>
              </CardTitle>
              <CardDescription className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <Badge variant={test.priority === "critical" ? "destructive" : test.priority === "high" ? "warning" : "muted"} className="capitalize">{test.priority}</Badge>
                <Badge variant="muted" className="capitalize">{test.intent}</Badge>
                <Badge variant="outline" className="capitalize">{test.cadence}</Badge>
                {test.targetLocation && <Badge variant="outline" className="gap-1"><MapPin className="h-3 w-3" /> {test.targetLocation}</Badge>}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Platforms tested</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {platforms.map((p) => (
                    <span key={p} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/30 px-2 py-0.5 text-xs">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: PLATFORM_META[p]?.color ?? "#6366f1" }} />
                      {PLATFORM_META[p]?.label ?? p}
                    </span>
                  ))}
                </div>
              </div>
              {test.notes && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Notes</p>
                  <p className="mt-1 text-xs text-muted-foreground">{test.notes}</p>
                </div>
              )}
              <div className="rounded-md border border-border/40 bg-secondary/20 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Brand context</p>
                <ul className="mt-1.5 space-y-1 text-xs">
                  <li><span className="text-muted-foreground">Name:</span> <span className="font-medium">{test.project.businessName}</span></li>
                  <li><span className="text-muted-foreground">Domain:</span> <a href={`https://${test.project.domain}`} target="_blank" rel="noreferrer" className="font-mono text-brand-300 hover:underline">{test.project.domain}</a></li>
                  {test.project.city && <li><span className="text-muted-foreground">Location:</span> {test.project.city}, {test.project.state ?? test.project.country}</li>}
                  {test.project.industry && <li><span className="text-muted-foreground">Industry:</span> {test.project.industry}</li>}
                </ul>
              </div>
            </CardContent>
          </Card>

          {test.results.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Recent runs</CardTitle>
                <CardDescription>Last {test.results.length} for this question.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {test.results.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-secondary/20 px-2.5 py-1.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: PLATFORM_META[r.platform]?.color ?? "#6366f1" }} />
                      <span>{PLATFORM_META[r.platform]?.label ?? r.platform}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={r.brandMentioned ? "success" : "destructive"} className="text-[10px]">
                        {r.brandMentioned ? (r.position ? `#${r.position}` : "Hit") : "Miss"}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">{new Date(r.checkedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT: the run form */}
        <div className="lg:col-span-2">
          <RunForm
            testId={test.id}
            platforms={platforms}
            initialPlatform={initialPlatform}
            analyzerEngine={activeProvider}
          />
        </div>
      </div>
    </>
  );
}
