"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV } from "./nav-items";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <aside className="flex h-full w-full flex-col">
      <div className="flex h-16 items-center gap-3 border-b border-border px-5">
        <div className="relative grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-brand-500 via-brand-600 to-accent shadow-lg shadow-brand-500/30">
          <Bot className="h-5 w-5 text-white" />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-emerald-400 ring-2 ring-background" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight gradient-text">Valiant AI</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Search Optimizer</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Command Center
        </p>
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all",
                active
                  ? "bg-gradient-to-r from-brand-500/20 to-brand-500/0 text-foreground shadow-[inset_1px_0_0_0_hsl(var(--primary))]"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4 transition-colors", active ? "text-brand-300" : "text-muted-foreground group-hover:text-foreground")} />
              <span>{item.label}</span>
              {active && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-400 shadow-[0_0_8px_2px_rgba(99,102,241,0.8)]" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-xl bg-secondary/50 p-3">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-accent/30 to-brand-500/30">
            <Globe className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-semibold">AI Visibility Index</p>
            <p className="truncate text-[10px] text-muted-foreground">Updated continuously</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Desktop fixed-position wrapper. The mobile version uses a Sheet (see mobile-sidebar.tsx). */
export function DesktopSidebar() {
  return (
    <div className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-border bg-card/60 backdrop-blur-xl md:flex">
      <Sidebar />
    </div>
  );
}
