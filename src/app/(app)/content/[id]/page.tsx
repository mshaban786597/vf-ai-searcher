import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, FileText, MapPin, Calendar, User as UserIcon, Globe, ExternalLink,
  History
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { listGeneratorProviders } from "@/lib/content-brief-generator";
import { BriefEditor } from "./brief-editor";

export const dynamic = "force-dynamic";

const STATUS_META: Record<string, { label: string; variant: "muted" | "info" | "warning" | "success" | "destructive" }> = {
  idea:      { label: "Idea",          variant: "muted" },
  brief:     { label: "Brief Ready",   variant: "info" },
  writing:   { label: "Writing",       variant: "warning" },
  editing:   { label: "Editing",       variant: "info" },
  published: { label: "Published",     variant: "success" },
  refresh:   { label: "Needs Refresh", variant: "destructive" }
};

export default async function ContentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await prisma.contentItem.findUnique({
    where: { id },
    include: {
      project: true,
      briefs: { orderBy: { version: "desc" } }
    }
  });
  if (!item) notFound();

  const project = item.project;
  const latest = item.briefs[0] ?? null;
  const history = item.briefs.slice(1);     // older versions for the history list
  const status = STATUS_META[item.status] ?? STATUS_META.idea;
  const activeProvider = listGeneratorProviders().find((p) => p.available)?.name ?? "heuristic";

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 gap-1 text-muted-foreground">
        <Link href="/content"><ArrowLeft className="h-4 w-4" /> All content</Link>
      </Button>

      <PageHeader
        title={item.title}
        description={item.notes ?? `${item.pageType[0].toUpperCase() + item.pageType.slice(1)} page in ${project.businessName}`}
        icon={FileText}
        actions={
          <>
            <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-2.5 py-1 text-xs hover:bg-secondary">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: project.brandColor }} />
              {project.businessName}
            </Link>
            <Badge variant={status.variant} className="capitalize">{status.label}</Badge>
            <Badge variant="muted" className="capitalize">{item.pageType}</Badge>
            <Badge
              variant={item.priority === "critical" ? "destructive" : item.priority === "high" ? "warning" : item.priority === "medium" ? "info" : "muted"}
              className="capitalize"
            >{item.priority}</Badge>
          </>
        }
      />

      {/* META ROW */}
      <Card className="mb-4">
        <CardContent className="grid grid-cols-2 gap-4 p-4 md:grid-cols-4">
          <Meta icon={Globe}     label="Target URL"     value={item.url ? (<a href={item.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-300 hover:underline truncate">{item.url} <ExternalLink className="h-3 w-3" /></a>) : "—"} />
          <Meta icon={MapPin}    label="Target location" value={item.targetLocation ?? project.city ?? "—"} />
          <Meta icon={UserIcon}  label="Assigned to"     value={item.assignedTo ?? "—"} />
          <Meta icon={Calendar}  label="Due"             value={item.dueDate ? formatDate(item.dueDate) : "—"} />
        </CardContent>
      </Card>

      {/* BRIEF EDITOR + STATUS QUICK ACTIONS */}
      <BriefEditor
        item={{
          id: item.id,
          projectId: item.projectId,
          title: item.title,
          pageType: item.pageType,
          status: item.status,
          primaryKeyword: item.primaryKeyword ?? "",
          url: item.url ?? "",
          targetLocation: item.targetLocation ?? "",
          priority: item.priority
        }}
        brief={latest ? {
          version: latest.version,
          seoTitle: latest.seoTitle ?? "",
          metaDescription: latest.metaDescription ?? "",
          h1: latest.h1 ?? "",
          outline: (latest.outline as string[]) ?? [],
          primaryKeyword: latest.outline ? (item.primaryKeyword ?? "") : "",
          secondaryKeywords: (latest.secondaryKeywords as string[]) ?? [],
          entities: (latest.entities as string[]) ?? [],
          faqs: (latest.faqs as string[]) ?? [],
          internalLinks: (latest.internalLinks as string[]) ?? [],
          schemaType: latest.schemaType ?? "",
          targetWords: latest.targetWords,
          eeatNotes: latest.eeatNotes ?? "",
          aiAngle: latest.aiAngle ?? "",
          serpIntent: latest.serpIntent ?? "",
          localTrustSignals: (latest.localTrustSignals as string[]) ?? [],
          aiVisibilityQuestions: (latest.aiVisibilityQuestions as string[]) ?? [],
          topicalCluster: latest.topicalCluster ?? "",
          conversionCta: latest.conversionCta ?? ""
        } : null}
        generatorEngine={activeProvider}
      />

      {/* HISTORY */}
      {history.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><History className="h-4 w-4 text-muted-foreground" /> Brief history</CardTitle>
            <CardDescription>Older brief versions. Every save bumps a new version row.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {history.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-secondary/20 px-3 py-2 text-xs">
                <span className="font-medium">v{b.version}</span>
                <span className="text-muted-foreground">{(b.outline as string[])?.length ?? 0} H2s · {(b.faqs as string[])?.length ?? 0} FAQs · {b.targetWords} words</span>
                <span className="text-[10px] text-muted-foreground">{formatDate(b.createdAt)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}

function Meta({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-secondary/60 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm font-medium truncate">{value}</div>
      </div>
    </div>
  );
}
