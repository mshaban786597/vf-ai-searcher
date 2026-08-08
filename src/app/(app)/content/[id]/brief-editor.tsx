"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Wand2, Save, Copy, CheckCircle2, Loader2, BookOpen, FileText, Sparkles,
  Lightbulb, Globe, MessageSquare, Link2, Building2, Layers
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { generateBriefAction, moveContent, saveBrief } from "@/app/actions/content";

type Item = {
  id: string;
  projectId: string;
  title: string;
  pageType: string;
  status: string;
  primaryKeyword: string;
  url: string;
  targetLocation: string;
  priority: string;
};

export type BriefState = {
  version?: number;
  seoTitle: string;
  metaDescription: string;
  h1: string;
  outline: string[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  entities: string[];
  faqs: string[];
  internalLinks: string[];
  schemaType: string;
  targetWords: number;
  eeatNotes: string;
  aiAngle: string;
  serpIntent: string;
  localTrustSignals: string[];
  aiVisibilityQuestions: string[];
  topicalCluster: string;
  conversionCta: string;
};

const EMPTY_BRIEF: BriefState = {
  seoTitle: "", metaDescription: "", h1: "",
  outline: [], primaryKeyword: "", secondaryKeywords: [],
  entities: [], faqs: [], internalLinks: [],
  schemaType: "", targetWords: 1500,
  eeatNotes: "", aiAngle: "", serpIntent: "",
  localTrustSignals: [], aiVisibilityQuestions: [],
  topicalCluster: "", conversionCta: ""
};

export function BriefEditor({
  item, brief, generatorEngine
}: {
  item: Item;
  brief: BriefState | null;
  generatorEngine: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [generating, setGenerating] = useState(false);
  const [copying, setCopying] = useState(false);
  const [state, setState] = useState<BriefState>(brief ?? EMPTY_BRIEF);
  const [lastGen, setLastGen] = useState<string | null>(null);

  function set<K extends keyof BriefState>(k: K, v: BriefState[K]) {
    setState((s) => ({ ...s, [k]: v }));
  }

  async function onGenerate() {
    setGenerating(true);
    try {
      const result = await generateBriefAction(item.id);
      setState({
        seoTitle: result.seoTitle,
        metaDescription: result.metaDescription,
        h1: result.h1,
        outline: result.outline,
        primaryKeyword: result.primaryKeyword,
        secondaryKeywords: result.secondaryKeywords,
        entities: result.entities,
        faqs: result.faqs,
        internalLinks: result.internalLinks,
        schemaType: result.schemaType,
        targetWords: result.targetWords,
        eeatNotes: result.eeatNotes,
        aiAngle: result.aiAngle,
        serpIntent: result.serpIntent,
        localTrustSignals: result.localTrustSignals,
        aiVisibilityQuestions: result.aiVisibilityQuestions,
        topicalCluster: result.topicalCluster,
        conversionCta: result.conversionCta
      });
      setLastGen(result.engine);
      toast.success("Brief generated", { description: `Engine: ${result.engine} · review & save` });
    } catch (err: any) {
      toast.error("Generation failed", { description: err?.message });
    } finally {
      setGenerating(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      try {
        await saveBrief(item.id, fd);
        toast.success(`Brief v${(brief?.version ?? 0) + 1} saved`);
        router.refresh();
      } catch (err: any) {
        toast.error("Save failed", { description: err?.message });
      }
    });
  }

  async function onCopy() {
    setCopying(true);
    try {
      const md = briefToMarkdown(state, item.title);
      await navigator.clipboard.writeText(md);
      toast.success("Brief copied as Markdown");
    } catch (err: any) {
      toast.error("Copy failed", { description: err?.message });
    } finally {
      setTimeout(() => setCopying(false), 1500);
    }
  }

  async function onStatus(next: string) {
    start(async () => {
      try {
        await moveContent(item.id, next);
        toast.success(`Marked as ${next === "writing" ? "Writing" : next === "published" ? "Published" : next}`);
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  return (
    <>
      {/* Quick-action bar */}
      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={onGenerate} disabled={generating} className="gap-2">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {brief ? "Regenerate brief" : "Generate brief"}
            </Button>
            <Button onClick={onCopy} variant="outline" disabled={copying} className="gap-2">
              {copying ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              {copying ? "Copied!" : "Copy as Markdown"}
            </Button>
            <Badge variant="muted">
              Engine: <span className="ml-1 font-semibold capitalize">{lastGen ?? generatorEngine}</span>
              {brief && <span className="ml-2 text-muted-foreground">· editing v{(brief.version ?? 0) + 1}</span>}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {item.status !== "writing" && item.status !== "published" && (
              <Button onClick={() => onStatus("writing")} disabled={pending} size="sm" variant="outline" className="gap-1.5">
                <Wand2 className="h-3.5 w-3.5" /> Mark as Writing
              </Button>
            )}
            {item.status !== "published" && (
              <Button onClick={() => onStatus("published")} disabled={pending} size="sm" className="gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> Mark as Published
              </Button>
            )}
            {item.status === "published" && (
              <Button onClick={() => onStatus("refresh")} disabled={pending} size="sm" variant="outline" className="gap-1.5 text-rose-300 hover:text-rose-200">
                Flag for refresh
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Brief form */}
      <form onSubmit={onSubmit} className="grid gap-4">
        <Section icon={FileText} title="SEO essentials" description="What shows up in search results and what defines the page structure.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="seoTitle">SEO title <Hint>under 60 chars</Hint></Label>
              <Input id="seoTitle" name="seoTitle" value={state.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={70} />
              <CountHint v={state.seoTitle} max={60} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="metaDescription">Meta description <Hint>under 158 chars</Hint></Label>
              <Textarea id="metaDescription" name="metaDescription" rows={2} value={state.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} maxLength={180} />
              <CountHint v={state.metaDescription} max={158} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="h1">H1</Label>
              <Input id="h1" name="h1" value={state.h1} onChange={(e) => set("h1", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="schemaType">Schema type</Label>
              <Input id="schemaType" name="schemaType" value={state.schemaType} onChange={(e) => set("schemaType", e.target.value)} placeholder="Service, FAQPage, LocalBusiness, Article…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="targetWords">Target word count</Label>
              <Input id="targetWords" name="targetWords" type="number" min={100} value={state.targetWords} onChange={(e) => set("targetWords", Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="topicalCluster">Topical cluster</Label>
              <Input id="topicalCluster" name="topicalCluster" value={state.topicalCluster} onChange={(e) => set("topicalCluster", e.target.value)} placeholder="e.g. Emergency plumbing services hub" />
            </div>
          </div>
        </Section>

        <Section icon={Sparkles} title="Keywords" description="Primary + secondary keywords this brief should rank for.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Primary keyword</Label>
              <Input value={item.primaryKeyword} disabled className="opacity-70" />
              <p className="text-[10px] text-muted-foreground">Edit on the content item itself.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="secondaryKeywords">Secondary keywords <Hint>comma separated</Hint></Label>
              <Input id="secondaryKeywords" name="secondaryKeywords" value={state.secondaryKeywords.join(", ")} onChange={(e) => set("secondaryKeywords", parseCommas(e.target.value))} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="entities">Entities to include <Hint>comma separated</Hint></Label>
              <Input id="entities" name="entities" value={state.entities.join(", ")} onChange={(e) => set("entities", parseCommas(e.target.value))} placeholder="Brand, city, certifications, neighborhoods…" />
            </div>
          </div>
        </Section>

        <Section icon={Layers} title="Outline" description="H2/H3 structure the writer should follow.">
          <Label htmlFor="outline">Outline (one H2 per line)</Label>
          <Textarea id="outline" name="outline" rows={Math.max(6, state.outline.length + 1)}
            value={state.outline.join("\n")} onChange={(e) => set("outline", parseLines(e.target.value))} className="font-mono text-xs" />
        </Section>

        <div className="grid gap-4 md:grid-cols-2">
          <Section icon={MessageSquare} title="FAQs" description="Questions to answer + mark up as FAQPage schema.">
            <Textarea name="faqs" rows={Math.max(5, state.faqs.length + 1)}
              value={state.faqs.join("\n")} onChange={(e) => set("faqs", parseLines(e.target.value))} placeholder="One question per line" />
          </Section>
          <Section icon={Link2} title="Internal links" description="Pages this content should link to (and from).">
            <Textarea name="internalLinks" rows={Math.max(5, state.internalLinks.length + 1)}
              value={state.internalLinks.join("\n")} onChange={(e) => set("internalLinks", parseLines(e.target.value))} placeholder="/water-heater-repair&#10;/about" className="font-mono text-xs" />
          </Section>
        </div>

        <Section icon={Building2} title="EEAT & local trust" description="Signals that prove experience, expertise, authority, and trust.">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="eeatNotes">EEAT notes</Label>
              <Textarea id="eeatNotes" name="eeatNotes" rows={3} value={state.eeatNotes} onChange={(e) => set("eeatNotes", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="localTrustSignals">Local trust signals <Hint>one per line</Hint></Label>
              <Textarea id="localTrustSignals" name="localTrustSignals" rows={Math.max(4, state.localTrustSignals.length + 1)}
                value={state.localTrustSignals.join("\n")} onChange={(e) => set("localTrustSignals", parseLines(e.target.value))}
                placeholder="License # in footer&#10;Years in business badge&#10;BBB accreditation…" />
            </div>
          </div>
        </Section>

        <Section icon={Globe} title="AI visibility" description="How this page wins citations on ChatGPT, Perplexity, Gemini, Claude, AI Overviews.">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="aiAngle">AI visibility angle</Label>
              <Textarea id="aiAngle" name="aiAngle" rows={3} value={state.aiAngle} onChange={(e) => set("aiAngle", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="aiVisibilityQuestions">AI visibility questions to track <Hint>one per line</Hint></Label>
              <Textarea id="aiVisibilityQuestions" name="aiVisibilityQuestions" rows={Math.max(4, state.aiVisibilityQuestions.length + 1)}
                value={state.aiVisibilityQuestions.join("\n")} onChange={(e) => set("aiVisibilityQuestions", parseLines(e.target.value))}
                placeholder="Who is the best plumber in Austin?&#10;Same day plumber Austin pricing…" />
              <p className="text-[10px] text-muted-foreground">These can be turned into AI Visibility tests in the AI Visibility module.</p>
            </div>
          </div>
        </Section>

        <Section icon={Lightbulb} title="Intent + conversion" description="What SERP intent are we chasing and how do we convert?">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="serpIntent">SERP intent</Label>
              <Input id="serpIntent" name="serpIntent" value={state.serpIntent} onChange={(e) => set("serpIntent", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="conversionCta">Conversion CTA strategy</Label>
              <Textarea id="conversionCta" name="conversionCta" rows={3} value={state.conversionCta} onChange={(e) => set("conversionCta", e.target.value)} />
            </div>
          </div>
        </Section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            Saves a new <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">content_briefs</code> row (v{(brief?.version ?? 0) + 1}). Previous versions are kept in history.
          </p>
          <Button type="submit" disabled={pending} className="gap-2 min-w-[160px]">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save brief v{(brief?.version ?? 0) + 1}
          </Button>
        </div>
      </form>
    </>
  );
}

// ---------- helpers ----------

function Section({
  icon: Icon, title, description, children
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm"><Icon className="h-4 w-4 text-brand-300" /> {title}</CardTitle>
        {description && <CardDescription className="text-xs">{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">({children})</span>;
}

function CountHint({ v, max }: { v: string; max: number }) {
  const over = v.length > max;
  return <p className={"text-[10px] tabular-nums " + (over ? "text-rose-300" : "text-muted-foreground")}>{v.length} / {max}</p>;
}

function parseCommas(s: string): string[] {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}
function parseLines(s: string): string[] {
  return s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}

// Local copy of the generator's briefToMarkdown so the client can format without re-importing server-only code.
function briefToMarkdown(b: BriefState, title: string): string {
  const join = (arr: string[], prefix = "- ") =>
    arr.length === 0 ? "_(none)_" : arr.map((x) => `${prefix}${x}`).join("\n");
  return [
    `# ${title}`,
    `\n## SEO essentials`,
    `**SEO title:** ${b.seoTitle}`,
    `**Meta description:** ${b.metaDescription}`,
    `**H1:** ${b.h1}`,
    `**Schema:** ${b.schemaType}`,
    `**Target words:** ${b.targetWords}`,
    `**Topical cluster:** ${b.topicalCluster}`,
    `**SERP intent:** ${b.serpIntent}`,
    `\n## Keywords`,
    `**Primary:** ${b.primaryKeyword}`,
    `**Secondary:**\n${join(b.secondaryKeywords)}`,
    `\n## H2 outline`,
    b.outline.length === 0 ? "_(none)_" : b.outline.map((o, i) => `${i + 1}. ${o}`).join("\n"),
    `\n## Entities to include`,
    join(b.entities),
    `\n## FAQs`,
    join(b.faqs),
    `\n## Internal links`,
    join(b.internalLinks),
    `\n## EEAT notes`,
    b.eeatNotes || "_(none)_",
    `\n## AI visibility angle`,
    b.aiAngle || "_(none)_",
    `\n## Local trust signals`,
    join(b.localTrustSignals),
    `\n## AI visibility questions (test these)`,
    join(b.aiVisibilityQuestions),
    `\n## Conversion CTA`,
    b.conversionCta || "_(none)_"
  ].join("\n");
}
