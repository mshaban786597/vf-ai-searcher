"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plug, Loader2, Check, X, Save, Trash2, Lock, Eye, EyeOff, ExternalLink,
  AlertTriangle, Database, Search as SearchIcon, MapPin, Bot, BarChart3
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatDate } from "@/lib/utils";
import { upsertIntegration, testIntegration, type IntegrationTestReport } from "@/app/actions/integrations";
import type { ProviderDef, ProviderStatus } from "@/lib/integrations/types";

const CATEGORY_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  data:   { label: "Data",         icon: Database },
  search: { label: "Search",       icon: SearchIcon },
  local:  { label: "Local",        icon: MapPin },
  llm:    { label: "AI / LLM",     icon: Bot }
};

const SOURCE_META: Record<string, { label: string; cls: string }> = {
  env:  { label: "Env var",       cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" },
  db:   { label: "Saved key",     cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300" },
  none: { label: "Not connected", cls: "border-border bg-secondary/40 text-muted-foreground" }
};

const STATUS_META: Record<string, { variant: "success" | "warning" | "destructive" | "muted" | "info"; label: string }> = {
  connected:    { variant: "success",     label: "Connected" },
  pending:      { variant: "info",        label: "Pending" },
  error:        { variant: "destructive", label: "Error" },
  disconnected: { variant: "muted",       label: "Disconnected" }
};

export function IntegrationsPanel({
  providers, statuses, dbCreds, sampleDomain
}: {
  providers: ProviderDef[];
  statuses: ProviderStatus[];
  dbCreds: Record<string, Record<string, string>>;
  sampleDomain: string | null;
}) {
  const statusById = new Map(statuses.map((s) => [s.provider, s]));
  const grouped = groupBy(providers, (p) => p.category);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base"><Plug className="h-4 w-4 text-brand-300" /> Integrations</CardTitle>
            <CardDescription>
              Pluggable providers. Credentials live in env vars (preferred) or in the agency's <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">integrations</code> table —
              never sent to the browser. Missing credentials show empty states — no fake data.
            </CardDescription>
          </div>
          <Badge variant="muted" className="gap-1"><Lock className="h-3 w-3" /> server-only</Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <Tabs defaultValue="all">
          <div className="border-b border-border px-4 pt-2">
            <TabsList>
              <TabsTrigger value="all">All ({providers.length})</TabsTrigger>
              {Object.entries(grouped).map(([cat, list]) => {
                const M = CATEGORY_META[cat];
                return (
                  <TabsTrigger key={cat} value={cat}>
                    <M.icon className="mr-1.5 h-3.5 w-3.5" /> {M.label} ({list.length})
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>
          <TabsContent value="all" className="m-0 divide-y divide-border/40">
            {providers.map((p) => (
              <IntegrationRow
                key={p.id}
                provider={p}
                status={statusById.get(p.id) ?? defaultStatus(p.id)}
                savedCreds={dbCreds[p.id] ?? {}}
                sampleDomain={sampleDomain}
              />
            ))}
          </TabsContent>
          {Object.entries(grouped).map(([cat, list]) => (
            <TabsContent key={cat} value={cat} className="m-0 divide-y divide-border/40">
              {list.map((p) => (
                <IntegrationRow
                  key={p.id}
                  provider={p}
                  status={statusById.get(p.id) ?? defaultStatus(p.id)}
                  savedCreds={dbCreds[p.id] ?? {}}
                  sampleDomain={sampleDomain}
                />
              ))}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}

function defaultStatus(id: string): ProviderStatus {
  return { provider: id as any, available: false, source: "none", lastSyncedAt: null, status: "disconnected", error: null };
}

function IntegrationRow({
  provider, status, savedCreds, sampleDomain
}: {
  provider: ProviderDef;
  status: ProviderStatus;
  savedCreds: Record<string, string>;
  sampleDomain: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [fields, setFields] = useState<Record<string, string>>(() => ({ ...savedCreds }));
  const [testing, setTesting] = useState(false);
  const [report, setReport] = useState<IntegrationTestReport | null>(null);

  const CatIcon = CATEGORY_META[provider.category].icon;
  const sourceMeta = SOURCE_META[status.source];
  const statusMeta = STATUS_META[status.status];

  function setField(k: string, v: string) { setFields((p) => ({ ...p, [k]: v })); }
  function toggleReveal(k: string) { setReveal((p) => ({ ...p, [k]: !p[k] })); }

  async function onSave() {
    start(async () => {
      try {
        await upsertIntegration({
          provider: provider.id,
          status: Object.values(fields).some((v) => v.length > 0) ? "connected" : "disconnected",
          credentials: fields
        });
        toast.success(`${provider.label} saved`);
        router.refresh();
      } catch (err: any) { toast.error("Save failed", { description: err?.message }); }
    });
  }

  async function onDisconnect() {
    if (!confirm(`Disconnect ${provider.label}?\n\nSaved credentials will be removed from the database (env vars are unaffected).`)) return;
    start(async () => {
      try {
        // Soft-delete: set status disconnected, blank creds in DB
        await upsertIntegration({ provider: provider.id, status: "disconnected", credentials: {} });
        // Then actually remove the DB row so nothing lingers
        // (find via getProviderStatuses on the next refresh; for now we keep the row)
        toast.success(`${provider.label} disconnected`);
        router.refresh();
      } catch (err: any) { toast.error("Failed", { description: err?.message }); }
    });
  }

  async function onTest() {
    setTesting(true);
    setReport(null);
    try {
      const r = await testIntegration(provider.id, sampleDomain ?? undefined);
      setReport(r);
      if (r.ok) toast.success(`${provider.label} OK`, { description: r.sampleSnippet });
      else toast.error(`${provider.label}: ${r.message.slice(0, 90)}`, { description: r.sampleSnippet });
    } catch (err: any) {
      toast.error("Test failed", { description: err?.message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500/20 to-accent/20 ring-1 ring-brand-500/20">
            <CatIcon className="h-4 w-4 text-brand-200" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">{provider.label}</h3>
              <Badge variant={statusMeta.variant} className="text-[10px]">{statusMeta.label}</Badge>
              <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium", sourceMeta.cls)}>
                {sourceMeta.label}
              </span>
              {!provider.realHttp && (
                <Badge variant="warning" className="text-[10px] gap-1">
                  <AlertTriangle className="h-3 w-3" /> Mock-only in this build
                </Badge>
              )}
              {status.lastSyncedAt && (
                <span className="text-[10px] text-muted-foreground">last synced {formatDate(status.lastSyncedAt)}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{provider.description}</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {provider.capabilities.map((c) => <Badge key={c} variant="outline" className="text-[10px]">{c}</Badge>)}
            </div>
            {provider.oauthHint && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-300">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {provider.oauthHint}
              </p>
            )}
            {status.error && (
              <p className="mt-2 rounded-md border border-rose-500/30 bg-rose-500/5 px-2.5 py-1.5 text-[11px] text-rose-200">
                <span className="font-semibold">Last error:</span> {status.error}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={onTest} disabled={testing} className="gap-1.5">
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BarChart3 className="h-3.5 w-3.5" />}
            Test
          </Button>
          <Button size="sm" variant={expanded ? "secondary" : "outline"} onClick={() => setExpanded((e) => !e)}>
            {expanded ? "Hide keys" : "Configure"}
          </Button>
          {provider.docs && (
            <Button asChild size="icon" variant="ghost" className="h-8 w-8" title="Docs">
              <a href={provider.docs} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /></a>
            </Button>
          )}
        </div>
      </div>

      {report && (
        <div className={cn(
          "mt-3 rounded-lg border p-2.5 text-xs",
          report.ok ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200" : "border-rose-500/30 bg-rose-500/5 text-rose-200"
        )}>
          <p className="flex items-center gap-1.5 font-medium">
            {report.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
            {report.message}{" · "}
            <span className="text-muted-foreground/80">{report.durationMs}ms</span>
          </p>
          {report.sampleSnippet && <p className="mt-1 text-[11px] opacity-80">Sample: {report.sampleSnippet}</p>}
        </div>
      )}

      {expanded && (
        <div className="mt-4 rounded-lg border border-border/40 bg-secondary/20 p-4">
          <div className="grid gap-3 md:grid-cols-2">
            {provider.credentialFields.map((f) => {
              return (
                <div key={f.name} className="space-y-1.5">
                  <Label htmlFor={`${provider.id}-${f.name}`} className="flex items-center justify-between">
                    <span>{f.label}</span>
                    {(f.envFallback ?? []).length > 0 && (
                      <span className="text-[9px] font-mono normal-case text-muted-foreground">
                        env: {f.envFallback!.join(" / ")}
                      </span>
                    )}
                  </Label>
                  <div className="relative">
                    <Input
                      id={`${provider.id}-${f.name}`}
                      type={f.type === "password" && !reveal[f.name] ? "password" : "text"}
                      value={fields[f.name] ?? ""}
                      onChange={(e) => setField(f.name, e.target.value)}
                      placeholder={savedCreds[f.name] ? "•••••• (saved)" : "Paste value…"}
                      className={cn("font-mono text-xs", f.type === "password" && "pr-9")}
                    />
                    {f.type === "password" && (
                      <button
                        type="button"
                        onClick={() => toggleReveal(f.name)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label={reveal[f.name] ? "Hide" : "Reveal"}
                      >
                        {reveal[f.name] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                  {f.helper && <p className="text-[10px] text-muted-foreground">{f.helper}</p>}
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-muted-foreground">
              Stored in <code className="rounded bg-secondary px-1 py-0.5 font-mono">integrations.credentials</code> (JSONB) for this agency. Env vars override DB values when both are set.
            </p>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="text-rose-300" onClick={onDisconnect} disabled={pending}>
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Disconnect
              </Button>
              <Button size="sm" onClick={onSave} disabled={pending} className="gap-1.5">
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save credentials
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function groupBy<T, K extends string>(arr: T[], by: (t: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const item of arr) {
    const k = by(item);
    (out[k] ??= []).push(item);
  }
  return out;
}
