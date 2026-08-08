"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Check, FileBarChart2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateReportMeta, updateSectionBody } from "@/app/actions/reports";

type Section = { id: string; sectionType: string; body: string; data: any };

const SECTION_META: Record<string, { label: string; helper: string }> = {
  executive_summary:   { label: "Executive Summary",       helper: "Brief, high-signal recap. Two short paragraphs is plenty." },
  score_snapshot:      { label: "Score Snapshot",          helper: "Optional commentary on the score movements." },
  keyword_performance: { label: "Keyword Performance",     helper: "Add context to the rank distribution + winners/losers." },
  content_progress:    { label: "Content Progress",        helper: "What got shipped, what's still in motion, what blockers exist." },
  ai_visibility:       { label: "AI Visibility Progress",  helper: "What we learned about ChatGPT, Perplexity, Gemini, Claude, AI Overviews." },
  completed_work:      { label: "Completed Work",          helper: "Narrative for the closed-tasks list." },
  next_month_roadmap:  { label: "Next Month Roadmap",      helper: "What you're committing to deliver next month." }
};

const ORDER = [
  "executive_summary", "score_snapshot", "keyword_performance",
  "content_progress", "ai_visibility", "completed_work", "next_month_roadmap"
];

export function ReportEditor({
  reportId, projectId, initial, sections
}: {
  reportId: string;
  projectId: string;
  initial: { title: string; month: string; status: "draft" | "ready" | "exported" };
  sections: Section[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(initial.title);
  const [month, setMonth] = useState(initial.month);
  const [status, setStatus] = useState(initial.status);

  const ordered = ORDER
    .map((t) => sections.find((s) => s.sectionType === t))
    .filter(Boolean) as Section[];
  // Also include any custom or legacy sections at the bottom
  const tail = sections.filter((s) => !ORDER.includes(s.sectionType));

  function saveMeta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("projectId", projectId);
    start(async () => {
      try {
        await updateReportMeta(reportId, fd);
        toast.success("Report details saved");
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  return (
    <div className="space-y-4">
      {/* Meta editor */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm"><FileBarChart2 className="h-4 w-4 text-brand-300" /> Report details</CardTitle>
          <CardDescription>Title, month, and delivery status. Sections live below.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveMeta} className="grid gap-4 md:grid-cols-[1fr_180px_180px_auto] md:items-end">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="month">Month</Label>
              <Input id="month" name="month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as any)} name="status">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="ready">Ready to deliver</SelectItem>
                  <SelectItem value="exported">Exported</SelectItem>
                </SelectContent>
              </Select>
              <input type="hidden" name="status" value={status} />
            </div>
            <Button type="submit" disabled={pending} className="gap-2">
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save details
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Per-section narrative editors */}
      {ordered.map((s, i) => (
        <SectionEditor key={s.id} index={i + 1} section={s} />
      ))}

      {tail.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Legacy / custom sections</CardTitle>
            <CardDescription className="text-xs">Inherited from older reports. Edit text below.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {tail.map((s) => (
              <SectionEditor key={s.id} index={null} section={s} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function SectionEditor({ index, section }: { index: number | null; section: Section }) {
  const meta = SECTION_META[section.sectionType] ?? { label: section.sectionType.replace(/_/g, " "), helper: "" };
  const [body, setBody] = useState(section.body ?? "");
  const [pending, start] = useTransition();
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty = body !== (section.body ?? "");
  const justSaved = savedAt && Date.now() - savedAt < 3000;

  function save() {
    start(async () => {
      try {
        await updateSectionBody(section.id, body);
        setSavedAt(Date.now());
        toast.success(`${meta.label} saved`);
      } catch (err: any) { toast.error("Save failed", { description: err?.message }); }
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              {index != null && <span className="font-mono text-xs text-muted-foreground">{String(index).padStart(2, "0")}</span>}
              {meta.label}
            </CardTitle>
            {meta.helper && <CardDescription className="text-xs">{meta.helper}</CardDescription>}
          </div>
          <Button size="sm" onClick={save} disabled={pending || (!dirty && !justSaved)} className="gap-1.5">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> :
             justSaved && !dirty ? <Check className="h-3.5 w-3.5 text-emerald-300" /> :
             <Save className="h-3.5 w-3.5" />}
            {justSaved && !dirty ? "Saved" : "Save"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          placeholder="Add your narrative for this section. Markdown is preserved when printed."
          className="leading-relaxed"
        />
        <p className="mt-2 text-[10px] text-muted-foreground">
          Saves to <code className="rounded bg-secondary px-1 py-0.5 font-mono">report_sections.body</code>.
          The structured data (stats, lists, bars) above is rebuilt from live project data on regenerate.
        </p>
      </CardContent>
    </Card>
  );
}
