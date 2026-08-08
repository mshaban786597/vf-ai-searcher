"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Trash2, Globe, MapPin, Building2, Briefcase, Palette, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createProject, updateProject, deleteProject } from "@/app/actions/projects";

type Project = {
  id: string;
  businessName: string;
  domain: string;
  country: string;
  state: string | null;
  city: string | null;
  serviceArea: string | null;
  industry: string | null;
  mainServices: unknown;
  competitors: unknown;
  gbpUrl: string | null;
  notes: string | null;
  brandColor: string;
  status: string;
};

const STATUSES = [
  { id: "active",   label: "Active" },
  { id: "paused",   label: "Paused" },
  { id: "archived", label: "Archived" }
];

const COUNTRIES = ["US", "CA", "UK", "AU", "DE", "FR", "ES", "IT", "NL", "BR", "MX", "IN", "JP", "SG"];

const INDUSTRY_PRESETS = [
  "Home Services", "Legal", "Healthcare", "Dental", "Real Estate",
  "Automotive", "SaaS", "E-commerce", "Hospitality", "Restaurants",
  "Education", "Finance", "Construction", "Beauty & Wellness", "Other"
];

export function ProjectForm({ project }: { project?: Project }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const isEdit = !!project;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      try {
        if (isEdit) {
          await updateProject(project.id, fd);
          toast.success("Project updated.", {
            description: `${fd.get("businessName")} saved to the database.`
          });
          router.refresh();
        } else {
          const p = await createProject(fd);
          toast.success("Project created.", { description: "Opening project hub…" });
          router.push(`/projects/${p.id}`);
        }
      } catch (err: any) {
        toast.error("Failed to save project", { description: err?.message ?? "Unexpected error" });
      }
    });
  }

  async function onDelete() {
    if (!project) return;
    if (!confirm(
      `Delete "${project.businessName}"?\n\n` +
      `This permanently removes:\n` +
      `· all keywords, AI tests + results, content items + briefs\n` +
      `· competitors, tasks, reports, integrations\n\n` +
      `This action cannot be undone.`
    )) return;
    setDeleting(true);
    start(async () => {
      try {
        await deleteProject(project.id);
        toast.success("Project deleted.");
        router.push("/projects");
      } catch (err: any) {
        toast.error("Failed to delete", { description: err?.message ?? "Unexpected error" });
        setDeleting(false);
      }
    });
  }

  const services = Array.isArray(project?.mainServices) ? (project.mainServices as string[]).join(", ") : "";
  const competitors = Array.isArray(project?.competitors) ? (project.competitors as string[]).join(", ") : "";

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      {/* Identity */}
      <FieldGroup
        icon={Building2}
        title="Business identity"
        description="The name, domain, and brand shown across reports."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="businessName">Business name *</Label>
            <Input
              id="businessName"
              name="businessName"
              required
              defaultValue={project?.businessName}
              placeholder="Acme Plumbing"
              autoFocus={!isEdit}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="domain">Website domain *</Label>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="domain"
                name="domain"
                required
                defaultValue={project?.domain}
                placeholder="acmeplumbing.com"
                className="pl-9"
              />
            </div>
            <p className="text-[10px] text-muted-foreground">Stored lowercase, without https:// or trailing slash.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="industry">Industry</Label>
            <Input
              id="industry"
              name="industry"
              defaultValue={project?.industry ?? ""}
              placeholder="Home Services"
              list="industry-options"
            />
            <datalist id="industry-options">
              {INDUSTRY_PRESETS.map((i) => <option key={i} value={i} />)}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select name="status" defaultValue={project?.status ?? "active"}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      </FieldGroup>

      {/* Location */}
      <FieldGroup
        icon={MapPin}
        title="Location & service area"
        description="Used by Local SEO scoring, map-pack targets, and city/county page generation."
      >
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="country">Target country</Label>
            <Input
              id="country"
              name="country"
              defaultValue={project?.country ?? "US"}
              placeholder="US"
              list="country-options"
            />
            <datalist id="country-options">
              {COUNTRIES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label htmlFor="state">Target state / region</Label>
            <Input id="state" name="state" defaultValue={project?.state ?? ""} placeholder="TX" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">Target city</Label>
            <Input id="city" name="city" defaultValue={project?.city ?? ""} placeholder="Austin" />
          </div>
          <div className="space-y-2 md:col-span-3">
            <Label htmlFor="serviceArea">Service area</Label>
            <Input
              id="serviceArea"
              name="serviceArea"
              defaultValue={project?.serviceArea ?? ""}
              placeholder="Travis County, Williamson County, Hays County"
            />
            <p className="text-[10px] text-muted-foreground">Comma-separated. Drives city-page suggestions and missing-cluster detection.</p>
          </div>
        </div>
      </FieldGroup>

      {/* Offering + competitive context */}
      <FieldGroup
        icon={Briefcase}
        title="Offering & competitive context"
        description="What this business sells and who it competes with."
      >
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label htmlFor="mainServices">Main services</Label>
            <Input
              id="mainServices"
              name="mainServices"
              defaultValue={services}
              placeholder="Emergency plumbing, Water heater install, Drain cleaning"
            />
            <p className="text-[10px] text-muted-foreground">Comma-separated. Stored as JSONB array.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="competitors">Competitor domains</Label>
            <Input
              id="competitors"
              name="competitors"
              defaultValue={competitors}
              placeholder="competitor.com, otherrival.com"
            />
            <p className="text-[10px] text-muted-foreground">
              Quick-add competitors. Promote any to a full Competitor row with keyword/content/AI gap tracking in the Competitors module.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gbpUrl">Google Business Profile URL</Label>
              <Input
                id="gbpUrl"
                name="gbpUrl"
                defaultValue={project?.gbpUrl ?? ""}
                placeholder="https://maps.google.com/?cid=..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="brandColor"><Palette className="mr-1 inline h-3 w-3" /> Brand color</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  id="brandColor"
                  name="brandColor"
                  defaultValue={project?.brandColor ?? "#6366f1"}
                  className="h-9 w-12 cursor-pointer rounded-md border border-border bg-background"
                />
                <Input
                  defaultValue={project?.brandColor ?? "#6366f1"}
                  onChange={(e) => {
                    const el = document.getElementById("brandColor") as HTMLInputElement | null;
                    if (el) el.value = e.target.value;
                  }}
                  className="flex-1 font-mono text-xs uppercase"
                />
              </div>
            </div>
          </div>
        </div>
      </FieldGroup>

      {/* Notes */}
      <FieldGroup
        icon={FileText}
        title="Notes"
        description="Strategy, recent wins, hot buttons. Visible to teammates with access."
      >
        <Textarea
          id="notes"
          name="notes"
          defaultValue={project?.notes ?? ""}
          placeholder="E.g. focus on same-day emergency keywords, refresh the Leander city page, recent AI Overview loss on primary money keyword."
          rows={4}
        />
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="muted" className="text-[10px]">Postgres</Badge>
          <span>Writes to <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">public.projects</code> · audited in <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">activity_logs</code></span>
        </div>
        <div className="flex items-center gap-2">
          {isEdit && (
            <Button
              type="button"
              variant="outline"
              onClick={onDelete}
              disabled={pending}
              className="gap-1.5 text-rose-300 hover:text-rose-200"
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Delete project
            </Button>
          )}
          <Button type="submit" disabled={pending} className="gap-2 min-w-[140px]">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? "Save changes" : "Create project"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function FieldGroup({
  icon: Icon, title, description, children
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string; description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 rounded-xl border border-border/60 bg-secondary/20 p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500/20 to-accent/20 ring-1 ring-brand-500/20">
          <Icon className="h-4 w-4 text-brand-200" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
