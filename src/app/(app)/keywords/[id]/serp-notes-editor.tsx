"use client";
import { useState, useTransition } from "react";
import { Loader2, Save, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { setSerpNotes } from "@/app/actions/keywords";

export function SerpNotesEditor({ id, initial }: { id: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty = value !== initial;
  const justSaved = savedAt && Date.now() - savedAt < 4000;

  function save() {
    start(async () => {
      try {
        await setSerpNotes(id, value);
        setSavedAt(Date.now());
        toast.success("SERP notes saved");
      } catch (err: any) {
        toast.error("Failed to save", { description: err?.message });
      }
    });
  }

  return (
    <div className="space-y-3">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={8}
        placeholder={
`What does the current top-5 SERP look like?
  · Page-type mix (guides / videos / forum / map-pack / shopping)
  · Common H2s and entities
  · Length of top result
  · AI Overview present? Featured snippet present?
  · What you'll need to beat`
        }
        className="font-mono text-xs leading-relaxed"
      />
      <div className="flex items-center justify-between">
        <p className="text-[10px] text-muted-foreground">
          Stored on <code className="rounded bg-secondary px-1 py-0.5 font-mono">keywords.serp_notes</code>.
        </p>
        <Button onClick={save} size="sm" disabled={pending || (!dirty && !justSaved)} className="gap-1.5">
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> :
           justSaved && !dirty ? <Check className="h-3.5 w-3.5 text-emerald-300" /> :
           <Save className="h-3.5 w-3.5" />}
          {justSaved && !dirty ? "Saved" : "Save notes"}
        </Button>
      </div>
    </div>
  );
}
