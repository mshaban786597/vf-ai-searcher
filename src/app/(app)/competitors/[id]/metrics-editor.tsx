"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, BarChart3, Save } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateComparisonMetrics } from "@/app/actions/competitors";

const FIELDS: Array<{ key: string; label: string; min?: number; max?: number; placeholder?: string }> = [
  { key: "domainAuthority",      label: "Domain authority (0-100)",      min: 0, max: 100, placeholder: "Moz DA / Ahrefs DR" },
  { key: "indexedContentCount",  label: "Indexed content count",         min: 0,            placeholder: "site: search count" },
  { key: "topicalCoverage",      label: "Topical coverage (0-100)",      min: 0, max: 100 },
  { key: "localPagesCount",      label: "Local pages count",             min: 0 },
  { key: "reviewsCount",         label: "Reviews count",                  min: 0,            placeholder: "GBP reviews" },
  { key: "aiMentionRate",        label: "AI mention rate %",             min: 0, max: 100 },
  { key: "contentDepthScore",    label: "Content depth (0-100)",         min: 0, max: 100 },
  { key: "schemaQuality",        label: "Schema quality (0-100)",        min: 0, max: 100 },
  { key: "gbpOptimizationScore", label: "GBP optimization (0-100)",      min: 0, max: 100 }
];

export function MetricsEditor({ id, initial }: { id: string; initial: Record<string, number> }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      try {
        await updateComparisonMetrics(id, fd);
        toast.success("Comparison metrics saved");
        router.refresh();
      } catch (err: any) { toast.error("Save failed", { description: err?.message }); }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm"><BarChart3 className="h-4 w-4 text-cyan-300" /> Comparison metrics</CardTitle>
        <CardDescription>Snapshot values for the project vs competitors table. Leave blank to mark as unknown.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-2">
          {FIELDS.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <Label htmlFor={f.key} className="text-[10px]">{f.label}</Label>
              <Input
                id={f.key} name={f.key} type="number"
                min={f.min} max={f.max}
                defaultValue={initial[f.key] ?? ""}
                placeholder={f.placeholder}
                className="text-sm"
              />
            </div>
          ))}
          <div className="col-span-full flex justify-end pt-1">
            <Button type="submit" size="sm" disabled={pending} className="gap-2">
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save metrics
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
