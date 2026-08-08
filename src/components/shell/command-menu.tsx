"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Search, Loader2, ArrowRight, Plus, LayoutDashboard, FolderKanban, Sparkles,
  FileText, Swords, KanbanSquare, FileBarChart2, Settings as SettingsIcon
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { globalSearch, type SearchHit } from "@/app/actions/search";

const QUICK_NAV: Array<{ href: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { href: "/dashboard",     label: "Open Dashboard",            icon: LayoutDashboard },
  { href: "/projects",      label: "Open Projects",             icon: FolderKanban },
  { href: "/keywords",      label: "Open Keyword Research",     icon: Search },
  { href: "/ai-visibility", label: "Open AI Visibility",        icon: Sparkles },
  { href: "/content",       label: "Open Content Pipeline",     icon: FileText },
  { href: "/competitors",   label: "Open Competitors",          icon: Swords },
  { href: "/tasks",         label: "Open Task Board",           icon: KanbanSquare },
  { href: "/reports",       label: "Open Reports",              icon: FileBarChart2 },
  { href: "/settings",      label: "Open Settings",             icon: SettingsIcon }
];

const QUICK_ACTIONS: Array<{ href: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { href: "/projects/new", label: "Create a new project",    icon: Plus },
  { href: "/reports/new",  label: "Generate a monthly report", icon: Plus }
];

const BADGE_COLOR: Record<SearchHit["type"], string> = {
  project:    "bg-brand-500/10  text-brand-200  border-brand-500/30",
  keyword:    "bg-cyan-500/10   text-cyan-200   border-cyan-500/30",
  content:    "bg-rose-500/10   text-rose-200   border-rose-500/30",
  task:       "bg-emerald-500/10 text-emerald-200 border-emerald-500/30",
  ai_test:    "bg-violet-500/10 text-violet-200 border-violet-500/30",
  competitor: "bg-amber-500/10  text-amber-200  border-amber-500/30"
};

export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const [hits, setHits] = useState<SearchHit[]>([]);

  // ⌘K / Ctrl+K global hotkey
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Debounced search
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      start(async () => {
        try {
          const results = await globalSearch(q);
          setHits(results);
        } catch {
          setHits([]);
        }
      });
    }, 180);
    return () => clearTimeout(t);
  }, [q, open]);

  function go(href: string) {
    setOpen(false);
    setQ("");
    router.push(href);
  }

  const grouped = useMemo(() => {
    const out = new Map<SearchHit["type"], SearchHit[]>();
    for (const h of hits) {
      const list = out.get(h.type) ?? [];
      list.push(h);
      out.set(h.type, list);
    }
    return out;
  }, [hits]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="!max-w-xl p-0 overflow-hidden">
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <Command shouldFilter={false} className="flex flex-col" loop>
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Command.Input
              value={q}
              onValueChange={setQ}
              placeholder="Search projects, keywords, content, tasks, AI tests…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              autoFocus
            />
            {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
            <kbd className="rounded border border-border bg-secondary/70 px-1.5 py-0.5 text-[10px] text-muted-foreground">esc</kbd>
          </div>

          <Command.List className="max-h-[60vh] overflow-y-auto p-2">
            {q.trim().length >= 2 && hits.length === 0 && !pending && (
              <Command.Empty className="px-3 py-8 text-center text-xs text-muted-foreground">
                No matches for "{q}". Try fewer keywords.
              </Command.Empty>
            )}

            {/* Search results */}
            {[...grouped.entries()].map(([type, items]) => (
              <Command.Group key={type} heading={typeLabel(type)} className="mb-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground">
                {items.map((h) => (
                  <Command.Item
                    key={h.id} value={h.id + h.title}
                    onSelect={() => go(h.href)}
                    className={cn(
                      "group flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm",
                      "aria-selected:bg-secondary/80 aria-selected:text-foreground"
                    )}
                  >
                    <span className={cn("inline-flex h-5 items-center rounded-full border px-2 text-[9px] uppercase tracking-wider", BADGE_COLOR[h.type])}>
                      {h.badge ?? typeLabel(h.type)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">{h.title}</p>
                      {h.subtitle && <p className="truncate text-[11px] text-muted-foreground">{h.subtitle}</p>}
                    </div>
                    <ArrowRight className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-aria-selected:opacity-100" />
                  </Command.Item>
                ))}
              </Command.Group>
            ))}

            {/* Quick navigation — always visible when query is empty */}
            {q.trim().length < 2 && (
              <>
                <Command.Group heading="Jump to">
                  {QUICK_NAV.map((n) => (
                    <Command.Item key={n.href} value={"nav " + n.label} onSelect={() => go(n.href)}
                      className="group flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-secondary/80 aria-selected:text-foreground">
                      <n.icon className="h-4 w-4 text-muted-foreground group-aria-selected:text-brand-300" />
                      <span className="flex-1">{n.label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
                <Command.Group heading="Quick actions">
                  {QUICK_ACTIONS.map((n) => (
                    <Command.Item key={n.href} value={"action " + n.label} onSelect={() => go(n.href)}
                      className="group flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-secondary/80 aria-selected:text-foreground">
                      <n.icon className="h-4 w-4 text-brand-300" />
                      <span className="flex-1">{n.label}</span>
                      <Badge variant="muted" className="text-[9px]">action</Badge>
                    </Command.Item>
                  ))}
                </Command.Group>
              </>
            )}
          </Command.List>

          <div className="flex items-center justify-between border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
            <div className="flex items-center gap-2">
              <kbd className="rounded border border-border bg-secondary/70 px-1.5 py-0.5">↑↓</kbd> navigate
              <kbd className="rounded border border-border bg-secondary/70 px-1.5 py-0.5">↵</kbd> open
            </div>
            <span>Server-side search · activity-logged</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function typeLabel(t: SearchHit["type"]): string {
  switch (t) {
    case "project":    return "Projects";
    case "keyword":    return "Keywords";
    case "content":    return "Content";
    case "task":       return "Tasks";
    case "ai_test":    return "AI tests";
    case "competitor": return "Competitors";
  }
}
