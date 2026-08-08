// =====================================================================
// Project Priority Score
// ---------------------------------------------------------------------
// Higher score = needs attention MORE NOW.
//
// Overdue tasks                25%
// Open critical/high tasks     20%
// Refresh-flagged content      15%
// Days since last activity     15%
// Low AI visibility            15%
// Low SEO Health               10%
// =====================================================================

import type { ContentInput, ScoreResult, TaskInput } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

export function scoreProjectPriority(input: {
  tasks: TaskInput[];
  content: ContentInput[];
  lastActivityAt: Date | string | null;
  aiVisibilityScore: number;   // 0-100
  seoHealthScore: number;      // 0-100
}): ScoreResult {
  const { tasks, content, lastActivityAt, aiVisibilityScore, seoHealthScore } = input;
  const now = new Date();

  const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "completed").length;
  const overdueScore = clamp(overdue * 18);

  const openCriticalHigh = tasks.filter((t) => t.status !== "completed" && (t.priority === "critical" || t.priority === "high")).length;
  const openHighScore = clamp(openCriticalHigh * 12);

  const refresh = content.filter((c) => c.status === "refresh").length;
  const refreshScore = clamp(refresh * 18);

  const daysSince = lastActivityAt
    ? Math.max(0, Math.floor((+now - +new Date(lastActivityAt)) / 86400000))
    : 999;
  // 0 days → 0, 7 days → 35, 30 days → 100
  const stalenessScore = clamp((daysSince / 30) * 100);

  const aiUrgencyScore = clamp(100 - aiVisibilityScore);
  const seoUrgencyScore = clamp(100 - seoHealthScore);

  const components = [
    { key: "overdue_tasks", label: "Overdue tasks", weight: 0.25, value: overdueScore,
      evidence: overdue === 0 ? "No overdue tasks." : `${overdue} overdue.`,
      tip: "Close or reschedule every overdue task today." },
    { key: "open_critical_high", label: "Open critical/high tasks", weight: 0.20, value: openHighScore,
      evidence: openCriticalHigh === 0 ? "No critical/high tasks open." : `${openCriticalHigh} open.`,
      tip: "Move critical + high tasks into Priority/In Progress this week." },
    { key: "refresh_queue", label: "Refresh-flagged content", weight: 0.15, value: refreshScore,
      evidence: refresh === 0 ? "No pages flagged for refresh." : `${refresh} pages waiting.`,
      tip: "Schedule the next refresh sprint — every uncompleted refresh costs traffic." },
    { key: "staleness", label: "Days since last activity", weight: 0.15, value: stalenessScore,
      evidence: lastActivityAt ? `${daysSince} day${daysSince === 1 ? "" : "s"} since last update.` : "No activity recorded.",
      tip: "Re-engage the project — at minimum, log one AI run + one task update this week." },
    { key: "ai_urgency", label: "Low AI visibility urgency", weight: 0.15, value: aiUrgencyScore,
      evidence: `AI Visibility score ${aiVisibilityScore}/100 (urgency = 100 − score).`,
      tip: "Run the AI Visibility tracker on top prompts; fix the most missing entities." },
    { key: "seo_urgency", label: "Low SEO health urgency", weight: 0.10, value: seoUrgencyScore,
      evidence: `SEO Health score ${seoHealthScore}/100 (urgency = 100 − score).`,
      tip: "Refresh striking-distance pages first — fastest path to score gain." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "project_priority", label: "Project Priority",
    components,
    explanation: `Project Priority is an attention score — higher means the project needs work first. Driven mostly by overdue work, open criticals, and content debt.`,
    recommendation: weak ? (weak.tip ?? "Reduce " + weak.label.toLowerCase() + ".") : "Project is healthy — maintain cadence."
  });
}
