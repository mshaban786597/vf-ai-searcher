"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Printer, FileDown, Wand2, Check, Trash2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { deleteReport, markReportExported, regenerateReport } from "@/app/actions/reports";
import { setReportStatus } from "@/app/actions/reports-extras";

export function ReportToolbar({ reportId, status }: { reportId: string; status: "draft" | "ready" | "exported" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [regenerating, setRegenerating] = useState(false);
  const [exporting, setExporting] = useState(false);

  function onPrint() {
    window.print();
  }

  function onExport() {
    setExporting(true);
    start(async () => {
      try {
        await markReportExported(reportId);
        toast.success("Report marked as exported", {
          description: "PDF export will arrive in a later release — for now use Print → Save as PDF."
        });
        // Kick off the system print dialog so the user can save as PDF immediately.
        window.print();
      } catch (err: any) {
        toast.error("Export failed", { description: err?.message });
      } finally {
        setExporting(false);
      }
    });
  }

  function onRegenerate() {
    if (!confirm("Regenerate every section from live project data?\n\nNarrative edits in each section will be overwritten with the auto-generated text.")) return;
    setRegenerating(true);
    start(async () => {
      try {
        await regenerateReport(reportId);
        toast.success("Report regenerated");
        router.refresh();
      } catch (err: any) {
        toast.error("Regenerate failed", { description: err?.message });
      } finally {
        setRegenerating(false);
      }
    });
  }

  function onMarkReady() {
    start(async () => {
      try {
        await setReportStatus(reportId, "ready");
        toast.success("Marked as ready to deliver");
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  function onDelete() {
    if (!confirm("Delete this report and all its sections?")) return;
    start(async () => {
      try {
        await deleteReport(reportId);
        toast.success("Deleted");
        router.push("/reports");
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  return (
    <Card className="mb-4 print:hidden">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onRegenerate} variant="outline" disabled={pending} className="gap-2">
            {regenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Regenerate from live data
          </Button>
          {status !== "ready" && status !== "exported" && (
            <Button onClick={onMarkReady} variant="outline" disabled={pending} className="gap-2">
              <Send className="h-4 w-4" /> Mark as ready
            </Button>
          )}
          <Badge variant="muted">Sections persist to <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">report_sections</code></Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onPrint} variant="outline" className="gap-2">
            <Printer className="h-4 w-4" /> Print
          </Button>
          <Button onClick={onExport} disabled={pending} className="gap-2">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Export PDF
          </Button>
          {status === "exported" && (
            <Badge variant="success" className="gap-1"><Check className="h-3 w-3" /> Exported</Badge>
          )}
          <Button onClick={onDelete} variant="ghost" className="gap-1.5 text-rose-300 hover:text-rose-200">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
