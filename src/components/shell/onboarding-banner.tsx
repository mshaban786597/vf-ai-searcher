import Link from "next/link";
import {
  Sparkles, CheckCircle2, Circle, ArrowRight, Plus, Search, Bot, FileText, KanbanSquare
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface OnboardingStep {
  id: string;
  label: string;
  done: boolean;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  cta: string;
}

/**
 * Server-rendered onboarding hint. Caller passes the completion booleans;
 * banner hides itself entirely once every step is complete.
 */
export function OnboardingBanner({
  hasProject, hasKeyword, hasAITest, hasContent, hasTask
}: {
  hasProject: boolean;
  hasKeyword: boolean;
  hasAITest: boolean;
  hasContent: boolean;
  hasTask: boolean;
}) {
  const steps: OnboardingStep[] = [
    { id: "project",  label: "Create your first project",   done: hasProject, href: "/projects/new",  icon: Plus,         cta: "Add" },
    { id: "keyword",  label: "Track at least one keyword",  done: hasKeyword, href: "/keywords",      icon: Search,       cta: "Add" },
    { id: "ai_test",  label: "Run your first AI test",      done: hasAITest,  href: "/ai-visibility", icon: Bot,          cta: "Run" },
    { id: "content",  label: "Brief one content piece",     done: hasContent, href: "/content",       icon: FileText,     cta: "Brief" },
    { id: "task",     label: "Drop a task on the board",    done: hasTask,    href: "/tasks",         icon: KanbanSquare, cta: "Add" }
  ];
  const completed = steps.filter((s) => s.done).length;
  const total = steps.length;
  if (completed === total) return null;
  const pct = Math.round((completed / total) * 100);
  const next = steps.find((s) => !s.done)!;

  return (
    <Card className="relative overflow-hidden border-brand-500/30">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-accent/15 blur-3xl" />
      <div className="relative flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3 lg:flex-1">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500/30 to-accent/20 ring-1 ring-brand-500/30">
            <Sparkles className="h-5 w-5 text-brand-200" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold">Get the platform set up</p>
              <Badge variant="muted" className="text-[10px]">{completed}/{total} done · {pct}%</Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Next: <span className="font-medium text-foreground/90">{next.label}</span> — every step takes about a minute.
            </p>
          </div>
        </div>

        <ol className="flex flex-1 flex-wrap items-center gap-2 lg:gap-1.5">
          {steps.map((s) => {
            const Icon = s.icon;
            const isNext = s.id === next.id;
            return (
              <li key={s.id} className="flex-1 min-w-[160px]">
                <Link
                  href={s.href}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
                    s.done
                      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200"
                      : isNext
                      ? "border-brand-500/40 bg-brand-500/10 text-foreground hover:bg-brand-500/15"
                      : "border-border bg-secondary/30 text-muted-foreground hover:bg-secondary/60"
                  )}
                >
                  {s.done
                    ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    : <Circle className="h-3.5 w-3.5 shrink-0" />}
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="flex-1 truncate">{s.label}</span>
                  {!s.done && <ArrowRight className="h-3 w-3 shrink-0 opacity-70" />}
                </Link>
              </li>
            );
          })}
        </ol>

        <Button asChild className="lg:shrink-0">
          <Link href={next.href} className="gap-1.5"><next.icon className="h-4 w-4" /> {next.cta} →</Link>
        </Button>
      </div>
    </Card>
  );
}
