"use client";
import { Globe, AlertCircle } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Proj = { id: string; businessName: string; domain: string; brandColor: string; city: string | null; industry: string | null };

export function ActiveProjectBanner({ project }: { project: Proj | null }) {
  if (!project) {
    return (
      <Card className="mb-6 flex items-center gap-4 p-4">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-amber-500/10 text-amber-300">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium">No project selected</p>
          <p className="text-xs text-muted-foreground">Create a project to unlock keywords, AI tracking, content, and competitors.</p>
        </div>
        <Button asChild size="sm"><Link href="/projects/new">Create project</Link></Button>
      </Card>
    );
  }
  return (
    <Card className="mb-6 flex flex-wrap items-center gap-4 p-4">
      <div
        className="grid h-10 w-10 place-items-center rounded-lg"
        style={{ background: `${project.brandColor}22`, color: project.brandColor }}
      >
        <Globe className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold">{project.businessName}</p>
          <Badge variant="muted" className="text-[10px]">{project.domain}</Badge>
          {project.industry && <Badge variant="secondary" className="text-[10px]">{project.industry}</Badge>}
          {project.city && <Badge variant="outline" className="text-[10px]">{project.city}</Badge>}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Active project — all data below is scoped to this site.</p>
      </div>
    </Card>
  );
}
