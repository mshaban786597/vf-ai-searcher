"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Wand2, Save, Sparkles, CheckCircle2, XCircle, Quote } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { analyzeAiAnswerAction, createAiResult } from "@/app/actions/ai-tests";
import type { AnalyzerResult } from "@/lib/ai-analyzer";

const PLATFORM_META: Record<string, { label: string; color: string }> = {
  chatgpt:     { label: "ChatGPT",     color: "#10a37f" },
  perplexity:  { label: "Perplexity",  color: "#20808d" },
  gemini:      { label: "Gemini",      color: "#4285f4" },
  claude:      { label: "Claude",      color: "#cc785c" },
  ai_overview: { label: "AI Overview", color: "#a855f7" }
};

const SENTIMENTS = ["positive", "neutral", "negative", "none"];

export function RunForm({
  testId,
  platforms,
  initialPlatform,
  analyzerEngine
}: {
  testId: string;
  platforms: string[];
  initialPlatform: string;
  analyzerEngine: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [analyzing, setAnalyzing] = useState(false);

  // form state
  const [platform, setPlatform] = useState(initialPlatform);
  const [rawAnswer, setRawAnswer] = useState("");
  const [brandMentioned, setBrandMentioned] = useState(false);
  const [position, setPosition] = useState<string>("");
  const [citedUrls, setCitedUrls] = useState("");
  const [competitorsMentioned, setCompetitorsMentioned] = useState("");
  const [sentiment, setSentiment] = useState("neutral");
  const [missingEntities, setMissingEntities] = useState("");
  const [actions, setActions] = useState("");
  const [analyzedAt, setAnalyzedAt] = useState<number | null>(null);
  const [analysisEngine, setAnalysisEngine] = useState<string | null>(null);

  async function analyze() {
    if (!rawAnswer.trim()) {
      toast.error("Paste an AI answer first.");
      return;
    }
    setAnalyzing(true);
    try {
      const result: AnalyzerResult = await analyzeAiAnswerAction({ testId, text: rawAnswer, platform });
      setBrandMentioned(result.brandMentioned);
      setPosition(result.position == null ? "" : String(result.position));
      setCitedUrls(result.citedUrls.join("\n"));
      setCompetitorsMentioned(result.competitorsMentioned.join("\n"));
      setSentiment(result.sentiment);
      setMissingEntities(result.missingEntities.join("\n"));
      setActions(result.actions.join("\n"));
      setAnalyzedAt(Date.now());
      setAnalysisEngine(result.engine);
      toast.success("Analysis complete", {
        description: `Engine: ${result.engine} · Brand ${result.brandMentioned ? "mentioned" : "missing"}${result.position ? ` at #${result.position}` : ""}`
      });
    } catch (err: any) {
      toast.error("Analysis failed", { description: err?.message });
    } finally {
      setAnalyzing(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      try {
        await createAiResult(fd);
        toast.success("Result saved", { description: "Visible on the Results tab and the Dashboard." });
        router.push("/ai-visibility");
      } catch (err: any) {
        toast.error("Save failed", { description: err?.message });
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base"><Wand2 className="h-4 w-4 text-brand-300" /> Manual run</CardTitle>
            <CardDescription className="text-xs">
              Pick a platform, ask the question on it, paste the answer here, then click Analyze. Review the auto-detected signals and save.
            </CardDescription>
          </div>
          <Badge variant="muted">Engine: <span className="ml-1 font-semibold capitalize">{analyzerEngine}</span></Badge>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-5">
          <input type="hidden" name="testId" value={testId} />

          {/* Platform picker */}
          <div className="space-y-2">
            <Label>Platform *</Label>
            <div className="flex flex-wrap gap-1.5">
              {platforms.map((p) => {
                const meta = PLATFORM_META[p] ?? { label: p, color: "#6366f1" };
                const active = platform === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatform(p)}
                    className={
                      "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors " +
                      (active
                        ? "border-brand-500/50 bg-brand-500/10 text-foreground shadow-[0_0_0_1px_hsl(var(--primary))_inset]"
                        : "border-border bg-secondary/30 text-muted-foreground hover:border-brand-500/40")
                    }
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: meta.color, boxShadow: `0 0 6px ${meta.color}` }} />
                    {meta.label}
                  </button>
                );
              })}
            </div>
            <input type="hidden" name="platform" value={platform} />
          </div>

          {/* Paste answer + analyze */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="rawAnswer">Pasted AI answer *</Label>
              <Button type="button" size="sm" onClick={analyze} disabled={analyzing || !rawAnswer.trim()} className="gap-1.5">
                {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Analyze pasted text
              </Button>
            </div>
            <Textarea
              id="rawAnswer"
              name="rawAnswer"
              value={rawAnswer}
              onChange={(e) => setRawAnswer(e.target.value)}
              rows={10}
              className="font-mono text-xs leading-relaxed"
              placeholder={`Paste the full answer the AI surface returned, including any numbered list and source URLs.

The analyzer detects:
  · whether the brand is mentioned
  · list position (if it's a ranked list)
  · competitors named
  · cited URLs
  · sentiment toward the brand
  · context entities missing
  · concrete optimization actions`}
            />
            {analyzedAt && (
              <p className="flex items-center gap-1 text-[10px] text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Analyzed with {analysisEngine} {Math.round((Date.now() - analyzedAt) / 1000)}s ago — review &amp; edit below.
              </p>
            )}
          </div>

          {/* Auto-filled review block */}
          <div className="rounded-xl border border-border/60 bg-secondary/20 p-4">
            <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Quote className="h-3 w-3" /> Detected signals — review &amp; edit
            </p>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Brand mentioned</Label>
                <div className="flex items-center gap-2 rounded-md border border-input bg-background/50 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    name="brandMentioned"
                    checked={brandMentioned}
                    onChange={(e) => setBrandMentioned(e.target.checked)}
                    className="h-4 w-4 accent-brand-500"
                  />
                  {brandMentioned
                    ? <span className="inline-flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Yes</span>
                    : <span className="inline-flex items-center gap-1 text-rose-300"><XCircle className="h-3.5 w-3.5" /> Not detected</span>}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="position">List position (if ranked)</Label>
                <Input id="position" name="position" type="number" min="1" max="50" value={position} onChange={(e) => setPosition(e.target.value)} placeholder="—" />
              </div>
              <div className="space-y-2">
                <Label>Sentiment toward brand</Label>
                <Select value={sentiment} onValueChange={setSentiment} name="sentiment">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SENTIMENTS.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {/* hidden mirror so name="sentiment" is submitted */}
              <input type="hidden" name="sentiment" value={sentiment} />

              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="citedUrls">Cited URLs (one per line)</Label>
                <Textarea id="citedUrls" name="citedUrls" rows={3} value={citedUrls} onChange={(e) => setCitedUrls(e.target.value)} className="font-mono text-xs" />
              </div>
              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="competitorsMentioned">Competitors mentioned (one per line)</Label>
                <Textarea id="competitorsMentioned" name="competitorsMentioned" rows={2} value={competitorsMentioned} onChange={(e) => setCompetitorsMentioned(e.target.value)} />
              </div>
              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="missingEntities">Missing entity signals (one per line)</Label>
                <Textarea id="missingEntities" name="missingEntities" rows={2} value={missingEntities} onChange={(e) => setMissingEntities(e.target.value)}
                  placeholder="Services, certifications, neighborhoods, schema types..." />
              </div>
              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="actions">Recommended optimization actions (one per line)</Label>
                <Textarea id="actions" name="actions" rows={4} value={actions} onChange={(e) => setActions(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Writes to <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">ai_visibility_results</code> and bumps <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">ai_visibility_tests.last_run_at</code>.
            </p>
            <div className="flex items-center gap-2">
              <Button asChild type="button" variant="outline"><a href="/ai-visibility">Cancel</a></Button>
              <Button type="submit" disabled={pending} className="gap-2 min-w-[140px]">
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                <Save className="h-4 w-4" /> Save run
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
