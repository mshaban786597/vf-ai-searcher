"use client";
import {
  Sparkles, TrendingUp, TrendingDown, Minus, Search, FileText, Bot,
  CheckCircle2, AlertTriangle, Target, Globe, Layers, ArrowUp, ArrowDown,
  Wrench, MapPin, ChevronRight
} from "lucide-react";
import { cn, formatDate, formatNumber, scoreColor } from "@/lib/utils";

type Section = { id: string; body: string | null; data: any };

export function ReportPreview({
  meta, scoreSnapshot, sections
}: {
  meta: {
    title: string; month: string; status: string;
    agencyName: string; projectName: string; projectDomain: string;
    brandColor: string; createdAt: string; exportedAt: string | null;
  };
  scoreSnapshot: Record<string, number>;
  sections: Record<string, Section>;
}) {
  const exec  = sections["executive_summary"];
  const score = sections["score_snapshot"];
  const kw    = sections["keyword_performance"];
  const cnt   = sections["content_progress"];
  const ai    = sections["ai_visibility"];
  const work  = sections["completed_work"];
  const road  = sections["next_month_roadmap"];

  return (
    <div className="report-doc relative mx-auto max-w-[860px] space-y-8 rounded-2xl border border-border/60 bg-card/70 p-8 shadow-2xl backdrop-blur-sm print:border-0 print:shadow-none print:bg-white print:text-black print:rounded-none print:p-0 print:max-w-none">
      {/* ----- COVER ----- */}
      <header className="relative overflow-hidden rounded-2xl p-8 print:p-6"
              style={{
                background: `linear-gradient(135deg, ${meta.brandColor}33, transparent 60%), radial-gradient(800px 400px at 100% 0%, ${meta.brandColor}22, transparent 60%)`,
                border: `1px solid ${meta.brandColor}55`
              }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground print:text-gray-600">
              <span className="h-1 w-6 rounded-full" style={{ background: meta.brandColor }} />
              {meta.agencyName} · Monthly Intelligence Report
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight">{meta.projectName}</h1>
            <p className="mt-1 text-sm text-muted-foreground print:text-gray-700">
              <Globe className="mr-1 inline h-3 w-3" /> {meta.projectDomain}
            </p>
            <p className="mt-6 text-lg font-medium text-foreground/90 print:text-gray-900">{meta.month}</p>
            <p className="mt-1 text-xs text-muted-foreground print:text-gray-600">
              Prepared {formatDate(meta.createdAt)}
              {meta.exportedAt && <> · Exported {formatDate(meta.exportedAt)}</>}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground print:text-gray-600">AI Visibility Index</p>
            <p className={cn("text-5xl font-semibold tabular-nums", scoreColor(scoreSnapshot.overall ?? 0))} style={{ textShadow: `0 0 24px ${meta.brandColor}55` }}>
              {scoreSnapshot.overall ?? 0}<span className="text-base text-muted-foreground">/100</span>
            </p>
            {exec?.data?.overallDelta != null && (
              <p className={cn("mt-1 inline-flex items-center gap-1 text-xs font-medium",
                exec.data.overallDelta > 0 ? "text-emerald-300 print:text-emerald-700"
                : exec.data.overallDelta < 0 ? "text-rose-300 print:text-rose-700"
                : "text-muted-foreground")}>
                {exec.data.overallDelta > 0 ? <ArrowUp className="h-3 w-3" />
                  : exec.data.overallDelta < 0 ? <ArrowDown className="h-3 w-3" />
                  : <Minus className="h-3 w-3" />}
                {exec.data.overallDelta > 0 ? `+${exec.data.overallDelta}` : exec.data.overallDelta} pts vs last month
              </p>
            )}
          </div>
        </div>
      </header>

      {/* ----- 1. EXECUTIVE SUMMARY ----- */}
      <SectionShell number="01" icon={Sparkles} title="Executive Summary" tint={meta.brandColor}>
        {exec?.body && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90 print:text-gray-800">{exec.body}</p>
        )}

        {exec?.data && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <DeltaPill label="Overall"  delta={exec.data.overallDelta} />
            <DeltaPill label="Organic"  delta={exec.data.organicDelta} />
            <DeltaPill label="AI vis."  delta={exec.data.aiDelta} />
            <DeltaPill label="Local"    delta={exec.data.localDelta} />
          </div>
        )}

        {exec?.data && (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <BulletBlock
              title="Top wins"
              icon={CheckCircle2}
              iconCls="text-emerald-300 print:text-emerald-700"
              items={exec.data.topWins ?? []}
              emptyText="No standout wins captured this month."
              bulletCls="text-emerald-400 print:text-emerald-700"
            />
            <BulletBlock
              title="Biggest issues"
              icon={AlertTriangle}
              iconCls="text-rose-300 print:text-rose-700"
              items={exec.data.biggestIssues ?? []}
              emptyText="No critical issues raised this month."
              bulletCls="text-rose-400 print:text-rose-700"
            />
          </div>
        )}
      </SectionShell>

      {/* ----- 2. SCORE SNAPSHOT ----- */}
      <SectionShell number="02" icon={Target} title="Score Snapshot" tint={meta.brandColor}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <ScoreTile label="SEO Health"      value={scoreSnapshot.organic ?? 0}   prev={score?.data?.previousScores?.organic}   icon={Search} />
          <ScoreTile label="AI Visibility"   value={scoreSnapshot.aeo ?? 0}       prev={score?.data?.previousScores?.aeo}       icon={Bot} />
          <ScoreTile label="Local SEO"       value={scoreSnapshot.local ?? 0}     prev={score?.data?.previousScores?.local}     icon={MapPin} />
          <ScoreTile label="AEO Readiness"   value={scoreSnapshot.aeo ?? 0}       prev={score?.data?.previousScores?.aeo}       icon={Bot} />
          <ScoreTile label="GEO Authority"   value={scoreSnapshot.geo ?? 0}       prev={score?.data?.previousScores?.geo}       icon={Sparkles} />
          <ScoreTile label="Content Coverage" value={scoreSnapshot.content ?? 0}  prev={score?.data?.previousScores?.content}  icon={FileText} />
        </div>
        {score?.body && (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground print:text-gray-700">{score.body}</p>
        )}
      </SectionShell>

      {/* ----- 3. KEYWORD PERFORMANCE ----- */}
      <SectionShell number="03" icon={Search} title="Keyword Performance" tint={meta.brandColor}>
        {kw?.data && (
          <>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              <StatTile label="Top 3"     value={kw.data.top3 ?? 0}     tone="good" />
              <StatTile label="Top 10"    value={kw.data.top10 ?? 0}    tone="good" />
              <StatTile label="Top 20"    value={kw.data.top20 ?? 0}    tone="warn" />
              <StatTile label="Beyond 20" value={kw.data.beyond20 ?? 0} tone="muted" />
              <StatTile label="Unranked"  value={kw.data.unranked ?? 0} tone="muted" />
            </div>
            {kw?.body && (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground print:text-gray-700">{kw.body}</p>
            )}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <MoversTable title="Biggest winners" items={kw.data.winners ?? []} kind="up" />
              <MoversTable title="Biggest losers"  items={kw.data.losers ?? []}  kind="down" />
            </div>
          </>
        )}
      </SectionShell>

      {/* ----- 4. CONTENT PROGRESS ----- */}
      <SectionShell number="04" icon={FileText} title="Content Progress" tint={meta.brandColor}>
        {cnt?.data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Published this month" value={cnt.data.publishedCount ?? 0}     tone="good" />
              <StatTile label="Pages updated"        value={cnt.data.updatedCount ?? 0}      tone="info" />
              <StatTile label="Briefs created"       value={cnt.data.briefsCreatedCount ?? 0} tone="info" />
              <StatTile label="Needs refresh"        value={cnt.data.needsRefreshCount ?? 0} tone={cnt.data.needsRefreshCount > 0 ? "warn" : "muted"} />
            </div>
            {cnt?.body && (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground print:text-gray-700">{cnt.body}</p>
            )}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <ItemList title="Published this month" items={cnt.data.publishedItems ?? []} emptyText="No new pages published this month." />
              <ItemList title="Pages needing refresh" items={cnt.data.refreshItems ?? []} emptyText="No pages currently flagged for refresh." badgeTone="warning" />
            </div>
          </>
        )}
      </SectionShell>

      {/* ----- 5. AI VISIBILITY PROGRESS ----- */}
      <SectionShell number="05" icon={Bot} title="AI Visibility Progress" tint={meta.brandColor}>
        {ai?.data && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <BigStat label="Brand mention rate"      value={`${ai.data.brandMentionRate ?? 0}%`}      tone={(ai.data.brandMentionRate ?? 0) >= 60 ? "good" : (ai.data.brandMentionRate ?? 0) >= 30 ? "warn" : "bad"} sub={`${ai.data.totalRuns ?? 0} runs`} />
              <BigStat label="Competitor mention rate" value={`${ai.data.competitorMentionRate ?? 0}%`} tone="warn" sub="signal density" />
              <BigStat label="Source citation rate"    value={`${ai.data.sourceCitationRate ?? 0}%`}    tone={(ai.data.sourceCitationRate ?? 0) >= 30 ? "good" : "warn"} sub="our domain cited" />
            </div>

            <div className="mt-5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground print:text-gray-600">Platform coverage</p>
              <div className="space-y-2">
                {(ai.data.platforms ?? []).map((p: any) => (
                  <div key={p.id}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                        <span className="font-medium">{p.label}</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">{p.hits}/{p.runs} · <span className="font-medium text-foreground">{p.pct}%</span></span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-secondary print:bg-gray-200">
                      <div className="h-full transition-all" style={{ width: `${p.pct}%`, background: p.color }} />
                    </div>
                  </div>
                ))}
                {(ai.data.platforms ?? []).every((p: any) => p.runs === 0) && (
                  <p className="rounded-md border border-dashed border-border/60 px-3 py-4 text-center text-xs text-muted-foreground">No AI runs logged this month.</p>
                )}
              </div>
            </div>

            {ai?.body && (
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground print:text-gray-700">{ai.body}</p>
            )}

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <BulletBlock
                title="Top missing entities"
                icon={Layers}
                iconCls="text-rose-300 print:text-rose-700"
                items={(ai.data.missingEntities ?? []).map((m: any) => `${m.label} · ×${m.count}`)}
                emptyText="No missing-entity gaps captured."
                bulletCls="text-rose-400 print:text-rose-700"
              />
              <BulletBlock
                title="Most-cited competitors on AI surfaces"
                icon={Target}
                iconCls="text-amber-300 print:text-amber-700"
                items={(ai.data.topCompetitorsCited ?? []).map((m: any) => `${m.label} · ×${m.count}`)}
                emptyText="No competitor citations captured."
                bulletCls="text-amber-400 print:text-amber-700"
              />
            </div>
          </>
        )}
      </SectionShell>

      {/* ----- 6. COMPLETED WORK ----- */}
      <SectionShell number="06" icon={CheckCircle2} title="Completed Work" tint={meta.brandColor}>
        {work?.body && (
          <p className="mb-3 text-sm leading-relaxed text-muted-foreground print:text-gray-700">{work.body}</p>
        )}
        {(work?.data?.items ?? []).length === 0 ? (
          <p className="rounded-md border border-dashed border-border/60 px-3 py-6 text-center text-xs text-muted-foreground">No tasks closed this month.</p>
        ) : (
          <ul className="space-y-1.5">
            {(work?.data?.items ?? []).map((t: any) => (
              <li key={t.id} className="flex items-center justify-between gap-3 rounded-md border border-border/40 bg-secondary/20 px-3 py-2 text-sm print:border-gray-300 print:bg-white">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400 print:text-emerald-700" />
                  <span className="truncate font-medium">{t.title}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-[10px]">
                  <span className="rounded-full border border-border/60 px-2 py-0.5 text-muted-foreground print:border-gray-300">{t.category}</span>
                  <span className={cn(
                    "rounded-full px-2 py-0.5 capitalize",
                    t.priority === "critical" ? "bg-rose-500/10 text-rose-300 print:text-rose-700"
                    : t.priority === "high" ? "bg-amber-500/10 text-amber-300 print:text-amber-700"
                    : t.priority === "medium" ? "bg-cyan-500/10 text-cyan-300 print:text-cyan-700"
                    : "bg-secondary text-muted-foreground"
                  )}>{t.priority}</span>
                  <span className="text-muted-foreground">{formatDate(t.completedAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionShell>

      {/* ----- 7. NEXT MONTH ROADMAP ----- */}
      <SectionShell number="07" icon={TrendingUp} title="Next Month Roadmap" tint={meta.brandColor}>
        {road?.body && (
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground print:text-gray-700">{road.body}</p>
        )}
        {road?.data && (
          <div className="grid gap-4 md:grid-cols-2">
            <RoadmapBucket title="Recommended priorities" icon={Target} items={road.data.priorities ?? []} tint="bg-amber-500/10 border-amber-500/30" />
            <RoadmapBucket title="Technical fixes"        icon={Wrench} items={road.data.technical ?? []} tint="bg-emerald-500/10 border-emerald-500/30" />
            <RoadmapBucket title="Content plan"           icon={FileText} items={road.data.content ?? []} tint="bg-cyan-500/10 border-cyan-500/30" />
            <RoadmapBucket title="Local SEO actions"      icon={MapPin} items={road.data.local ?? []} tint="bg-rose-500/10 border-rose-500/30" />
            <RoadmapBucket title="AI visibility actions"  icon={Bot}    items={road.data.ai ?? []} tint="bg-violet-500/10 border-violet-500/30" />
          </div>
        )}
      </SectionShell>

      {/* ----- FOOTER ----- */}
      <footer className="border-t border-border/60 pt-6 text-center text-[10px] text-muted-foreground print:text-gray-600">
        {meta.agencyName} · {meta.projectName} · {meta.month} · Prepared with Valiant AI Search Optimizer
      </footer>
    </div>
  );
}

// =====================================================================
// Small composable bits
// =====================================================================

function SectionShell({
  number, icon: Icon, title, tint, children
}: {
  number: string; icon: React.ComponentType<{ className?: string }>; title: string; tint: string; children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 print:break-inside-avoid">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg font-mono text-xs font-semibold"
              style={{ background: tint + "22", color: tint, border: `1px solid ${tint}55` }}>
          {number}
        </span>
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Icon className="h-4 w-4 text-brand-300 print:text-gray-700" />
          {title}
        </h2>
      </div>
      <div className="ml-12 print:ml-0">{children}</div>
    </section>
  );
}

function DeltaPill({ label, delta }: { label: string; delta: number | null | undefined }) {
  if (delta == null) {
    return (
      <div className="rounded-lg border border-border/40 bg-secondary/20 p-3 text-center print:border-gray-300 print:bg-white">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="mt-1 text-sm text-muted-foreground">no prior data</p>
      </div>
    );
  }
  const Icon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const cls = delta > 0 ? "text-emerald-300 print:text-emerald-700"
            : delta < 0 ? "text-rose-300 print:text-rose-700"
            : "text-muted-foreground";
  return (
    <div className="rounded-lg border border-border/40 bg-secondary/20 p-3 text-center print:border-gray-300 print:bg-white">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 inline-flex items-center gap-1 text-lg font-semibold tabular-nums", cls)}>
        <Icon className="h-4 w-4" />
        {delta > 0 ? `+${delta}` : delta}
      </p>
    </div>
  );
}

function BulletBlock({ title, icon: Icon, iconCls, items, emptyText, bulletCls }: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  iconCls: string;
  items: string[];
  emptyText: string;
  bulletCls: string;
}) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground print:text-gray-600">
        <Icon className={cn("h-3 w-3", iconCls)} /> {title}
      </p>
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/40 px-3 py-2 text-xs text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2"><span className={cn("mt-1.5 h-1 w-1 shrink-0 rounded-full", bulletCls.replace("text-", "bg-"))} />{it}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScoreTile({ label, value, prev, icon: Icon }: { label: string; value: number; prev: number | undefined; icon: React.ComponentType<{ className?: string }> }) {
  const delta = prev != null ? value - prev : null;
  return (
    <div className="rounded-lg border border-border/40 bg-secondary/20 p-3 print:border-gray-300 print:bg-white">
      <p className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>{label}</span>
        <Icon className="h-3 w-3" />
      </p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums leading-none", scoreColor(value))}>{value}</p>
      {delta != null && (
        <p className={cn("mt-1 text-[10px] tabular-nums",
          delta > 0 ? "text-emerald-300 print:text-emerald-700"
          : delta < 0 ? "text-rose-300 print:text-rose-700"
          : "text-muted-foreground"
        )}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "—"} {delta > 0 ? `+${delta}` : delta}</p>
      )}
    </div>
  );
}

function StatTile({ label, value, tone }: { label: string; value: number | string; tone: "good" | "warn" | "bad" | "muted" | "info" }) {
  const cls = tone === "good"  ? "text-emerald-300 print:text-emerald-700"
            : tone === "warn"  ? "text-amber-300 print:text-amber-700"
            : tone === "bad"   ? "text-rose-300 print:text-rose-700"
            : tone === "info"  ? "text-cyan-300 print:text-cyan-700"
            : "text-muted-foreground";
  return (
    <div className="rounded-lg border border-border/40 bg-secondary/20 p-3 print:border-gray-300 print:bg-white">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", cls)}>{value}</p>
    </div>
  );
}

function BigStat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: "good" | "warn" | "bad" }) {
  const cls = tone === "good" ? "text-emerald-300 print:text-emerald-700"
            : tone === "warn" ? "text-amber-300 print:text-amber-700"
            : "text-rose-300 print:text-rose-700";
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 print:border-gray-300 print:bg-white">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-2 text-3xl font-semibold tabular-nums leading-none", cls)}>{value}</p>
      {sub && <p className="mt-1 text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

function MoversTable({ title, items, kind }: {
  title: string;
  items: Array<{ keyword: string; from: number; to: number; delta: number; volume: number }>;
  kind: "up" | "down";
}) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground print:text-gray-600">
        {kind === "up"
          ? <TrendingUp className="h-3 w-3 text-emerald-300 print:text-emerald-700" />
          : <TrendingDown className="h-3 w-3 text-rose-300 print:text-rose-700" />}
        {title}
      </p>
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/40 px-3 py-2 text-xs text-muted-foreground">No movement to report.</p>
      ) : (
        <div className="rounded-md border border-border/40 overflow-hidden print:border-gray-300">
          <table className="w-full text-xs">
            <tbody className="divide-y divide-border/40 print:divide-gray-200">
              {items.map((m, i) => (
                <tr key={i} className="hover:bg-secondary/30 print:hover:bg-transparent">
                  <td className="px-3 py-2 font-medium">{m.keyword}</td>
                  <td className="px-3 py-2 text-center tabular-nums text-muted-foreground">#{m.from} → #{m.to}</td>
                  <td className={cn("px-3 py-2 text-right tabular-nums font-medium",
                    kind === "up" ? "text-emerald-300 print:text-emerald-700" : "text-rose-300 print:text-rose-700"
                  )}>{kind === "up" ? "▲" : "▼"} {Math.abs(m.delta)}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{formatNumber(m.volume)}/mo</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ItemList({ title, items, emptyText, badgeTone }: {
  title: string;
  items: Array<{ id: string; title: string; pageType: string; url: string | null }>;
  emptyText: string;
  badgeTone?: "warning";
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground print:text-gray-600">{title}</p>
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/40 px-3 py-2 text-xs text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-secondary/20 px-2.5 py-1.5 text-xs print:border-gray-300 print:bg-white">
              <div className="min-w-0">
                <p className="truncate font-medium">{it.title}</p>
                {it.url && <p className="truncate text-[10px] text-muted-foreground font-mono">{it.url}</p>}
              </div>
              <span className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] capitalize",
                badgeTone === "warning" ? "bg-amber-500/10 text-amber-300 print:text-amber-700" : "border border-border/60 text-muted-foreground"
              )}>{it.pageType}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RoadmapBucket({ title, icon: Icon, items, tint }: {
  title: string; icon: React.ComponentType<{ className?: string }>; items: string[]; tint: string;
}) {
  return (
    <div className={cn("rounded-lg border p-3 print:border-gray-300 print:bg-white", tint)}>
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
        <Icon className="h-3 w-3" /> {title}
      </p>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">No items planned yet.</p>
      ) : (
        <ul className="space-y-1.5 text-xs">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 opacity-70" />
              <span>{it}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
