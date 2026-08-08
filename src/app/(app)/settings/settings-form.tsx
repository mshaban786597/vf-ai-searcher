"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { updateAgencySettings } from "@/app/actions/settings";
import { parseJsonArray, parseJsonObject } from "@/lib/utils";

type Settings = {
  agencyName: string;
  contactEmail: string | null;
  website: string | null;
  brandPrimary: string;
  brandAccent: string;
  logoUrl: string | null;
  apiKeys: string;
  integrations: string;
  members: string;
};

const INTEGRATIONS = [
  { id: "gsc", label: "Google Search Console" },
  { id: "ga4", label: "Google Analytics 4" },
  { id: "gbp", label: "Google Business Profile" },
  { id: "psi", label: "PageSpeed Insights" },
  { id: "dataforseo", label: "DataForSEO" },
  { id: "moz", label: "Moz Link Explorer" },
  { id: "supabase", label: "Supabase (auth + db)" }
];

const API_KEYS = ["openai", "anthropic", "perplexity", "gemini", "dataforseo", "moz", "supabase_url", "supabase_anon"];

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [, start] = useTransition();
  const apiObj = parseJsonObject<Record<string, string>>(settings.apiKeys, {});
  const intObj = parseJsonObject<Record<string, boolean>>(settings.integrations, {});
  const [members, setMembers] = useState<{ name: string; email: string; role: string }[]>(
    parseJsonArray<{ name: string; email: string; role: string }>(settings.members)
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const apiKeys: Record<string, string> = {};
    API_KEYS.forEach((k) => { const v = fd.get(`api_${k}`) as string; if (v) apiKeys[k] = v; });
    const integrations: Record<string, boolean> = {};
    INTEGRATIONS.forEach((i) => { integrations[i.id] = fd.get(`int_${i.id}`) === "on"; });
    fd.set("apiKeys", JSON.stringify(apiKeys));
    fd.set("integrations", JSON.stringify(integrations));
    fd.set("members", JSON.stringify(members));
    start(async () => {
      try {
        await updateAgencySettings(fd);
        toast.success("Settings saved");
        router.refresh();
      } catch (err: any) { toast.error(err?.message ?? "Failed"); }
    });
  }

  return (
    <form onSubmit={onSubmit}>
      <Tabs defaultValue="agency">
        <TabsList>
          <TabsTrigger value="agency">Agency profile</TabsTrigger>
          <TabsTrigger value="brand">Brand</TabsTrigger>
          <TabsTrigger value="api">API keys</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        <TabsContent value="agency">
          <Card>
            <CardHeader>
              <CardTitle>Agency profile</CardTitle>
              <CardDescription>Shown on monthly reports and the sidebar.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="agencyName">Agency name</Label>
                <Input id="agencyName" name="agencyName" defaultValue={settings.agencyName} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contactEmail">Contact email</Label>
                <Input id="contactEmail" name="contactEmail" type="email" defaultValue={settings.contactEmail ?? ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input id="website" name="website" defaultValue={settings.website ?? ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="logoUrl">Logo URL</Label>
                <Input id="logoUrl" name="logoUrl" defaultValue={settings.logoUrl ?? ""} placeholder="https://..." />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="brand">
          <Card>
            <CardHeader>
              <CardTitle>Brand colors</CardTitle>
              <CardDescription>Used for badges, charts, and headers in reports.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="brandPrimary">Primary color</Label>
                <div className="flex items-center gap-2">
                  <input type="color" id="brandPrimary" name="brandPrimary" defaultValue={settings.brandPrimary} className="h-9 w-12 cursor-pointer rounded-md border border-border bg-background" />
                  <Input defaultValue={settings.brandPrimary} onChange={(e) => { const el = document.getElementById("brandPrimary") as HTMLInputElement; if (el) el.value = e.target.value; }} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="brandAccent">Accent color</Label>
                <div className="flex items-center gap-2">
                  <input type="color" id="brandAccent" name="brandAccent" defaultValue={settings.brandAccent} className="h-9 w-12 cursor-pointer rounded-md border border-border bg-background" />
                  <Input defaultValue={settings.brandAccent} onChange={(e) => { const el = document.getElementById("brandAccent") as HTMLInputElement; if (el) el.value = e.target.value; }} />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="api">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>API keys</CardTitle>
                  <CardDescription>Connect real data sources. Stored locally in the database.</CardDescription>
                </div>
                <Badge variant="muted">Placeholder</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2">
                {API_KEYS.map((k) => (
                  <div key={k} className="space-y-2">
                    <Label htmlFor={`api_${k}`}>{k.replace("_", " ").toUpperCase()}</Label>
                    <Input id={`api_${k}`} name={`api_${k}`} defaultValue={apiObj[k] ?? ""} type="password" placeholder="Paste key…" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Team members</CardTitle>
                  <CardDescription>Add teammates by name/email. Supabase auth roles ship soon.</CardDescription>
                </div>
                <Badge variant="muted">Placeholder</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {members.length === 0 && <p className="text-sm text-muted-foreground">No team members yet.</p>}
              {members.map((m, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-secondary/30 p-3 md:grid-cols-4">
                  <Input placeholder="Name" value={m.name} onChange={(e) => setMembers(members.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} />
                  <Input placeholder="Email" value={m.email} onChange={(e) => setMembers(members.map((x, i) => i === idx ? { ...x, email: e.target.value } : x))} />
                  <Input placeholder="Role" value={m.role} onChange={(e) => setMembers(members.map((x, i) => i === idx ? { ...x, role: e.target.value } : x))} />
                  <Button type="button" variant="outline" className="text-rose-300" onClick={() => setMembers(members.filter((_, i) => i !== idx))}>Remove</Button>
                </div>
              ))}
              <Button type="button" variant="outline" onClick={() => setMembers([...members, { name: "", email: "", role: "Analyst" }])}>+ Add member</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Integrations</CardTitle>
                  <CardDescription>Search Console, GA4, GBP, DataForSEO. Toggles wire up real data when enabled.</CardDescription>
                </div>
                <Badge variant="muted">Placeholder</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 md:grid-cols-2">
                {INTEGRATIONS.map((i) => (
                  <label key={i.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-secondary/30 px-4 py-3 transition-colors hover:bg-secondary/60">
                    <span className="text-sm font-medium">{i.label}</span>
                    <input type="checkbox" name={`int_${i.id}`} defaultChecked={intObj[i.id]} className="h-4 w-4 accent-brand-500" />
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="mt-4 flex items-center justify-end gap-3">
        <Badge variant="muted">Stored in Prisma · Supabase-ready</Badge>
        <Button type="submit">Save settings</Button>
      </div>
    </form>
  );
}
