"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, Loader2, Globe, Swords } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { setCompetitorRanks } from "@/app/actions/keywords";

type Row = { domain: string; rank: string };
type KnownCompetitor = { domain: string; name: string | null; authority: number };

export function CompetitorRanks({
  id,
  initial,
  knownCompetitors
}: {
  id: string;
  initial: Record<string, number>;
  knownCompetitors: KnownCompetitor[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(
    Object.entries(initial).map(([domain, rank]) => ({ domain, rank: String(rank) }))
  );
  const [pending, start] = useTransition();

  const initialSerialized = JSON.stringify(initial);
  const currentSerialized = useMemo(() => {
    const obj: Record<string, number> = {};
    for (const r of rows) {
      const d = r.domain.trim().toLowerCase();
      const n = Number(r.rank);
      if (d && Number.isFinite(n)) obj[d] = n;
    }
    return JSON.stringify(obj);
  }, [rows]);
  const dirty = initialSerialized !== currentSerialized;

  const known = new Set(knownCompetitors.map((c) => c.domain.toLowerCase()));
  const used = new Set(rows.map((r) => r.domain.trim().toLowerCase()));
  const quickAdd = knownCompetitors.filter((c) => !used.has(c.domain.toLowerCase()));

  function update(idx: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function remove(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  }
  function add(domain = "", rank = "") {
    setRows((prev) => [...prev, { domain, rank }]);
  }

  function save() {
    const payload: Record<string, number | string> = {};
    for (const r of rows) {
      const d = r.domain.trim();
      if (!d) continue;
      payload[d] = r.rank;
    }
    start(async () => {
      try {
        await setCompetitorRanks(id, payload);
        toast.success("Competitor ranks saved");
        router.refresh();
      } catch (err: any) {
        toast.error("Failed to save", { description: err?.message });
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm"><Swords className="h-4 w-4 text-rose-300" /> Competitors ranking</CardTitle>
            <CardDescription className="text-xs">Where competitor domains rank for this keyword. Stored as JSONB on the keyword row.</CardDescription>
          </div>
          <Button onClick={save} size="sm" disabled={pending || !dirty} className="gap-1.5">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="rounded-md border border-dashed border-border/60 px-3 py-6 text-center text-xs text-muted-foreground">
            No competitor ranks recorded for this keyword. Add a row below.
          </p>
        ) : (
          <div className="space-y-2">
            {rows.map((r, i) => {
              const isKnown = known.has(r.domain.trim().toLowerCase());
              return (
                <div key={i} className="grid grid-cols-[1fr_100px_auto] gap-2 items-center">
                  <div className="relative">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={r.domain}
                      onChange={(e) => update(i, { domain: e.target.value })}
                      placeholder="competitor.com"
                      className="pl-8 font-mono text-xs"
                    />
                  </div>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={r.rank}
                    onChange={(e) => update(i, { rank: e.target.value })}
                    placeholder="rank"
                    className="text-center tabular-nums"
                  />
                  <div className="flex items-center gap-1">
                    {isKnown && <Badge variant="success" className="text-[10px]">Tracked</Badge>}
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-300" onClick={() => remove(i)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-border/40 pt-3">
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => add()}>
            <Plus className="h-3.5 w-3.5" /> Add competitor
          </Button>
          {quickAdd.length > 0 && (
            <>
              <span className="text-[10px] text-muted-foreground">Quick add from tracked competitors:</span>
              {quickAdd.slice(0, 6).map((c) => (
                <button
                  key={c.domain}
                  type="button"
                  onClick={() => add(c.domain, "")}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[10px] hover:bg-secondary"
                >
                  <Globe className="h-2.5 w-2.5" /> {c.domain}
                  <span className="text-muted-foreground">· DA {c.authority}</span>
                </button>
              ))}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
