import { FileBarChart2 } from "lucide-react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getActiveProjectId } from "@/lib/active-project-server";
import { NewReportForm } from "./new-report-form";

export default async function NewReportPage() {
  const activeId = await getActiveProjectId();
  if (!activeId) {
    return (
      <>
        <PageHeader title="New Monthly Report" description="Auto-populated from live project data." icon={FileBarChart2} />
        <EmptyState
          icon={FileBarChart2}
          title="Pick a project first"
          description="Reports are project-scoped."
          action={<Button asChild className="mt-2"><Link href="/projects/new">Create project</Link></Button>}
        />
      </>
    );
  }

  const [project, existingMonths] = await Promise.all([
    prisma.project.findUnique({ where: { id: activeId } }),
    prisma.report.findMany({
      where: { projectId: activeId },
      orderBy: { month: "desc" },
      select: { month: true }
    })
  ]);
  if (!project) redirect("/projects/new");

  const today = new Date();
  const defaultMonth = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`;
  const defaultTitle = `${project.businessName} · ${defaultMonth}`;

  return (
    <>
      <PageHeader
        title="New Monthly Report"
        description={`Auto-populated from live data for ${project.businessName}. Edit any section after generation.`}
        icon={FileBarChart2}
      />
      <Card>
        <CardContent className="p-6">
          <NewReportForm
            projectId={activeId}
            defaultMonth={defaultMonth}
            defaultTitle={defaultTitle}
            existingMonths={existingMonths.map((m) => m.month)}
          />
        </CardContent>
      </Card>
    </>
  );
}
