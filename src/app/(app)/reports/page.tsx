import Link from "next/link";
import { FileBarChart2, Plus, FileText, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const activeId = await getActiveProjectId();
  if (!activeId) {
    return (
      <>
        <PageHeader title="Reports" description="Build export-ready monthly client reports." icon={FileBarChart2} />
        <EmptyState
          icon={FileBarChart2}
          title="Pick a project first"
          description="Reports are project-scoped."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      </>
    );
  }

  const [project, reports] = await Promise.all([
    prisma.project.findUnique({ where: { id: activeId } }),
    prisma.report.findMany({
      where: { projectId: activeId },
      orderBy: { month: "desc" },
      include: { _count: { select: { sections: true } } }
    })
  ]);

  return (
    <>
      <PageHeader
        title="Reports"
        description={`Monthly client reports for ${project?.businessName}.`}
        icon={FileBarChart2}
        actions={<Button asChild className="gap-2"><Link href="/reports/new"><Plus className="h-4 w-4" /> New report</Link></Button>}
      />

      {reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No reports yet"
          description="Create your first monthly report to capture score changes, wins, and next-month roadmap."
          action={<Button asChild className="mt-2"><Link href="/reports/new">Create report</Link></Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {reports.map((r) => (
            <Card key={r.id} className="group">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{r.title}</CardTitle>
                    <CardDescription>{r.month} · {r._count.sections} sections</CardDescription>
                  </div>
                  <Badge variant={r.status === "exported" ? "success" : r.status === "ready" ? "info" : "muted"} className="capitalize text-[10px]">
                    {r.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Created {formatDate(r.createdAt)}</span>
                <Button asChild size="sm" variant="outline" className="gap-1">
                  <Link href={`/reports/${r.id}`}>Open <ArrowUpRight className="h-3 w-3" /></Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
