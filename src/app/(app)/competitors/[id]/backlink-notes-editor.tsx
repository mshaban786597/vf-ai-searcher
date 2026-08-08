"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { updateCompetitorLists } from "@/app/actions/competitors";

export function BacklinkNotesEditor({ id, initial }: { id: string; initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty = value !== initial;
  const justSaved = savedAt && Date.now() - savedAt < 3000;

  function save() {
    start(async () => {
      try {
        await updateCompetitorLists(id, { backlinkNotes: value.trim() || null });
        setSavedAt(Date.now());
        toast.success("Backlink notes saved");
        router.refresh();
      } catch (err: any) { toast.error("Save failed", { description: err?.message }); }
    });
  }

  return (
    <div className="space-y-2">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={4}
        placeholder="Referring domains, anchor profile, notable placements, citation count..."
      />
      <div className="flex justify-end">
        <Button size="sm" onClick={save} disabled={pending || (!dirty && !justSaved)} className="gap-1.5">
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> :
           justSaved && !dirty ? <Check className="h-3.5 w-3.5 text-emerald-300" /> :
           <Save className="h-3.5 w-3.5" />}
          {justSaved && !dirty ? "Saved" : "Save"}
        </Button>
      </div>
    </div>
  );
}
