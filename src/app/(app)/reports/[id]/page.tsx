import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileBarChart2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shell/page-header";
import { prisma } from "@/lib/prisma";
import { ReportPreview } from "./report-preview";
import { ReportEditor } from "./report-editor";
import { ReportToolbar } from "./report-toolbar";

export const dynamic = "force-dynamic";

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await prisma.report.findUnique({
    where: { id },
    include: {
      project: { include: { agency: { select: { name: true } } } },
      sections: { orderBy: { position: "asc" } }
    }
  });
  if (!report) notFound();

  const STATUS_VARIANT: Record<string, "muted" | "info" | "success"> = {
    draft: "muted", ready: "info", exported: "success"
  };

  // Build a section map the preview can index by section_type.
  const sectionByType: Record<string, { id: string; body: string | null; data: any }> = {};
  for (const s of report.sections) {
    sectionByType[s.sectionType] = { id: s.id, body: s.body, data: s.data };
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 gap-1 text-muted-foreground print:hidden">
        <Link href="/reports"><ArrowLeft className="h-4 w-4" /> All reports</Link>
      </Button>

      <div className="print:hidden">
        <PageHeader
          title={report.title}
          description={`${report.project.businessName} · ${report.month}`}
          icon={FileBarChart2}
          actions={<Badge variant={STATUS_VARIANT[report.status] ?? "muted"} className="capitalize">{report.status}</Badge>}
        />
      </div>

      <ReportToolbar reportId={report.id} status={report.status as any} />

      <Tabs defaultValue="preview">
        <TabsList className="print:hidden">
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="edit">Edit</TabsTrigger>
        </TabsList>
        <TabsContent value="preview">
          <ReportPreview
            meta={{
              title: report.title,
              month: report.month,
              status: report.status,
              agencyName: report.project.agency?.name ?? "Valiant Agency",
              projectName: report.project.businessName,
              projectDomain: report.project.domain,
              brandColor: report.project.brandColor,
              createdAt: report.createdAt.toISOString(),
              exportedAt: report.exportedAt?.toISOString() ?? null
            }}
            scoreSnapshot={(report.scoreSnapshot as Record<string, number>) ?? {}}
            sections={sectionByType}
          />
        </TabsContent>
        <TabsContent value="edit">
          <ReportEditor
            reportId={report.id}
            projectId={report.projectId}
            initial={{
              title: report.title,
              month: report.month,
              status: report.status as any
            }}
            sections={report.sections.map((s) => ({
              id: s.id, sectionType: s.sectionType, body: s.body ?? "", data: s.data as any
            }))}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}
