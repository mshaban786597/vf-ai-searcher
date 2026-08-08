"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Search, Plus, Sparkles, ChevronDown, Command as CommandIcon, LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { setActiveProject } from "@/app/actions/session";
import { signOut } from "@/app/actions/auth";
import { CommandMenu } from "./command-menu";
import { ActivityLogPanel } from "./activity-log-panel";
import { MobileSidebar } from "./mobile-sidebar";

type Proj = { id: string; businessName: string; domain: string; brandColor: string };
type User = { name: string | null; email: string };

export function TopBar({ projects, activeId, user }: { projects: Proj[]; activeId: string | null; user: User | null }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(activeId);
  const [cmdHovered, setCmdHovered] = useState(false);

  useEffect(() => setPendingId(activeId), [activeId]);

  const active = useMemo(
    () => projects.find((p) => p.id === pendingId) ?? null,
    [projects, pendingId]
  );

  function pick(id: string) {
    setPendingId(id);
    startTransition(async () => {
      await setActiveProject(id);
      router.refresh();
    });
  }

  // Cmd/Ctrl+K shows a press-hint while hovering the search box
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") setCmdHovered(false);
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/70 px-3 backdrop-blur-xl sm:px-6">
      <MobileSidebar />

      {/* Project switcher */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-9 max-w-[280px] justify-between gap-2 px-3">
            <span className="flex items-center gap-2 truncate">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: active?.brandColor ?? "#6366f1", boxShadow: `0 0 8px ${active?.brandColor ?? "#6366f1"}` }}
              />
              <span className="truncate text-sm">{active?.businessName ?? "Select a project"}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-[280px]">
          <DropdownMenuLabel>Switch Project</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {projects.length === 0 && (
            <div className="px-2 py-3 text-xs text-muted-foreground">No projects yet — create one to begin.</div>
          )}
          {projects.map((p) => (
            <DropdownMenuItem
              key={p.id}
              onClick={() => pick(p.id)}
              className={cn(p.id === pendingId && "bg-secondary/60")}
            >
              <span
                className="mr-2 inline-block h-2 w-2 rounded-full"
                style={{ background: p.brandColor, boxShadow: `0 0 6px ${p.brandColor}` }}
              />
              <div className="flex flex-col">
                <span className="text-sm">{p.businessName}</span>
                <span className="text-[10px] text-muted-foreground">{p.domain}</span>
              </div>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/projects/new" className="flex items-center gap-2">
              <Plus className="h-3.5 w-3.5" /> New project
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Command menu trigger (looks like a search input on desktop) */}
      <button
        type="button"
        onClick={() => {
          // dispatch a synthetic Cmd+K so CommandMenu opens
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true }));
        }}
        onMouseEnter={() => setCmdHovered(true)}
        onMouseLeave={() => setCmdHovered(false)}
        className={cn(
          "relative ml-1 hidden h-9 max-w-xl flex-1 items-center gap-2 rounded-md border border-input bg-background/50 px-3 text-left text-sm text-muted-foreground transition-colors md:flex",
          cmdHovered && "border-brand-500/40 bg-secondary/40"
        )}
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">Search projects, keywords, content, prompts…</span>
        <kbd className="hidden items-center gap-1 rounded border border-border bg-secondary/70 px-1.5 py-0.5 text-[10px] sm:flex">
          <CommandIcon className="h-2.5 w-2.5" /> K
        </kbd>
      </button>
      <div className="flex-1 md:hidden" />

      <div className="ml-auto flex items-center gap-1.5">
        <Badge variant="info" className="hidden sm:inline-flex">
          <Sparkles className="mr-1 h-3 w-3" /> AI-Native
        </Badge>
        <ActivityLogPanel />
        <Button asChild size="sm" className="gap-2 hidden sm:inline-flex">
          <Link href="/projects/new">
            <Plus className="h-4 w-4" /> New Project
          </Link>
        </Button>
        <Button asChild size="icon" className="sm:hidden">
          <Link href="/projects/new"><Plus className="h-4 w-4" /></Link>
        </Button>

        {/* User menu */}
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full border border-border" aria-label="Account">
                <UserRound className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[220px]">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{user.name ?? "Account"}</span>
                  <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => signOut()}>
                <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Mounted once globally so ⌘K works anywhere */}
      <CommandMenu />
    </header>
  );
}
