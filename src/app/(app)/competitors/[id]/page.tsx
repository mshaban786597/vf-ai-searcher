import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, MapPin, Building2, ExternalLink, Swords, FileText,
  Layers, Search, Sparkles, Link as LinkIcon, AlertTriangle, Target
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { formatDate, formatNumber } from "@/lib/utils";
import { EditableList } from "./editable-list";
import { GapFinderPanel } from "./gap-finder";
import { MetricsEditor } from "./metrics-editor";

export const dynamic = "force-dynamic";

export default async function CompetitorDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const competitor = await prisma.competitor.findUnique({
    where: { id },
    include: { project: true }
  });
  if (!competitor) notFound();

  const c = competitor;
  const services = (c.mainServices as string[]) ?? [];
  const metrics = (c.comparisonMetrics as Record<string, number>) ?? {};

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 gap-1 text-muted-foreground">
        <Link href="/competitors"><ArrowLeft className="h-4 w-4" /> All competitors</Link>
      </Button>

      <PageHeader
        title={c.name ?? c.domain}
        description={c.backlinkNotes ?? `Competitor of ${c.project.businessName}`}
        icon={Swords}
        actions={
          <>
            <a href={`https://${c.domain}`} target="_blank" rel="noreferrer"
               className="inline-flex items-center gap-1 text-xs text-brand-300 hover:underline">
              {c.domain} <ExternalLink className="h-3 w-3" />
            </a>
            <Link href={`/projects/${c.project.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-2.5 py-1 text-xs hover:bg-secondary">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.project.brandColor }} />
              vs {c.project.businessName}
            </Link>
            {c.location && <Badge variant="outline"><MapPin className="mr-1 h-3 w-3" /> {c.location}</Badge>}
          </>
        }
      />

      {/* TOP META ROW */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 mb-6">
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Authority</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{c.estimatedAuthority}<span className="text-xs text-muted-foreground">/100</span></p>
          <Progress value={c.estimatedAuthority} className="mt-2 h-1" />
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Est. traffic / mo</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{c.estimatedTraffic ? formatNumber(c.estimatedTraffic) : "—"}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Indexed content</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{metrics.indexedContentCount != null ? formatNumber(metrics.indexedContentCount) : "—"}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">AI mention rate</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{metrics.aiMentionRate != null ? `${metrics.aiMentionRate}%` : "—"}</p>
        </Card>
      </div>

      {/* MAIN SERVICES */}
      {services.length > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm"><Building2 className="h-4 w-4 text-brand-300" /> Main services</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {services.map((s, i) => <Badge key={i} variant="outline">{s}</Badge>)}
          </CardContent>
        </Card>
      )}

      {/* LEFT: gaps + signals. RIGHT: weaknesses, opportunities, gap finder. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* GAPS column */}
        <div className="space-y-4">
          <EditableList
            id={c.id}
            field="topPages"
            title="Top pages"
            description="Their highest-ranking pages — what to study and out-do."
            icon={FileText}
            initial={(c.topPages as string[]) ?? []}
            placeholder="e.g. /emergency-plumber-austin"
            variant="muted"
            mono
          />
          <EditableList
            id={c.id}
            field="keywordGaps"
            title="Keyword gaps"
            description="Queries they win that we don't."
            icon={Search}
            initial={(c.keywordGaps as string[]) ?? []}
            placeholder="e.g. plumber leander tx"
            variant="warning"
          />
          <EditableList
            id={c.id}
            field="contentGaps"
            title="Content gaps"
            description="Content types or angles they have and we don't."
            icon={Layers}
            initial={(c.contentGaps as string[]) ?? []}
            placeholder="e.g. County-level service pages"
            variant="info"
          />
          <EditableList
            id={c.id}
            field="localGaps"
            title="Local SEO gaps"
            description="Map-pack, GBP, review, or citation advantages."
            icon={MapPin}
            initial={(c.localGaps as string[]) ?? []}
            placeholder="e.g. 5x our GBP review count"
            variant="secondary"
          />
          <EditableList
            id={c.id}
            field="aiVisibilityGaps"
            title="AI visibility gaps"
            description="Where they win on ChatGPT / Perplexity / Gemini / Claude / AI Overviews."
            icon={Sparkles}
            initial={(c.aiVisibilityGaps as string[]) ?? []}
            placeholder="e.g. Cited as #1 in AI Overview for primary money keyword"
            variant="destructive"
          />
        </div>

        {/* RIGHT column: weaknesses, opportunities, gap finder, metrics, backlinks */}
        <div className="space-y-4">
          <EditableList
            id={c.id}
            field="weaknesses"
            title="Weaknesses to exploit"
            description="Things they do poorly. Every weakness should map to an action we ship."
            icon={AlertTriangle}
            initial={(c.weaknesses as string[]) ?? []}
            placeholder="e.g. No FAQ schema, thin city pages"
            variant="destructive"
          />
          <EditableList
            id={c.id}
            field="opportunities"
            title="Opportunities to beat them"
            description="Wedges where a focused push moves the needle fast."
            icon={Target}
            initial={(c.opportunities as string[]) ?? []}
            placeholder="e.g. Out-rank with a comparison page"
            variant="success"
          />

          <GapFinderPanel competitorId={c.id} competitorLabel={c.name ?? c.domain} />

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm"><LinkIcon className="h-4 w-4 text-cyan-300" /> Backlink / citation notes</CardTitle>
              <CardDescription>What you know about their link + citation profile.</CardDescription>
            </CardHeader>
            <CardContent>
              <BacklinkNotesEditor id={c.id} initial={c.backlinkNotes ?? ""} />
            </CardContent>
          </Card>

          <MetricsEditor id={c.id} initial={metrics} />
        </div>
      </div>

      <p className="mt-6 text-center text-[10px] text-muted-foreground">
        Last updated {formatDate(c.updatedAt)} · every edit writes an entry to <code className="rounded bg-secondary px-1 py-0.5 font-mono">activity_logs</code>.
      </p>
    </>
  );
}

// ---- inline ‘backlink notes' editor ----
import { BacklinkNotesEditor } from "./backlink-notes-editor";
