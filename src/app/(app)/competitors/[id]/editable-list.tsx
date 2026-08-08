"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Trash2, Check } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { updateCompetitorLists } from "@/app/actions/competitors";

type ListField = "topPages" | "keywordGaps" | "contentGaps" | "localGaps" | "aiVisibilityGaps" | "weaknesses" | "opportunities";
type Variant = "muted" | "info" | "warning" | "destructive" | "success" | "secondary";

export function EditableList({
  id, field, title, description, icon: Icon, initial, placeholder, variant = "muted", mono = false
}: {
  id: string;
  field: ListField;
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  initial: string[];
  placeholder?: string;
  variant?: Variant;
  mono?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<string[]>(initial);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty = JSON.stringify(items) !== JSON.stringify(initial);
  const justSaved = savedAt && Date.now() - savedAt < 3000;

  function addDraft() {
    const v = draft.trim();
    if (!v) return;
    setItems((prev) => [...prev, v]);
    setDraft("");
  }
  function remove(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function save() {
    start(async () => {
      try {
        await updateCompetitorLists(id, { [field]: items });
        setSavedAt(Date.now());
        toast.success(`${title} saved`);
        router.refresh();
      } catch (err: any) {
        toast.error("Save failed", { description: err?.message });
      }
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm"><Icon className="h-4 w-4 text-brand-300" /> {title}</CardTitle>
            {description && <CardDescription className="text-xs">{description}</CardDescription>}
          </div>
          <Button
            size="sm"
            onClick={save}
            disabled={pending || (!dirty && !justSaved)}
            className="gap-1.5"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> :
             justSaved && !dirty ? <Check className="h-3.5 w-3.5 text-emerald-300" /> :
             <Save className="h-3.5 w-3.5" />}
            {justSaved && !dirty ? "Saved" : "Save"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.length === 0 ? (
          <p className="rounded-md border border-dashed border-border/60 px-3 py-4 text-center text-xs text-muted-foreground">
            No entries yet.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {items.map((it, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-secondary/20 px-2.5 py-1.5">
                <Badge variant={variant} className={cn("text-[11px]", mono && "font-mono")}>{it}</Badge>
                <Button size="icon" variant="ghost" className="h-6 w-6 text-rose-300" onClick={() => remove(i)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-2 pt-1">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addDraft(); } }}
            placeholder={placeholder ?? "Add a new entry — press Enter to add"}
            className={cn("flex-1", mono && "font-mono text-xs")}
          />
          <Button type="button" variant="outline" size="sm" onClick={addDraft} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
