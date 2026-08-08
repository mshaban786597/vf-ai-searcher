// =====================================================================
// Technical SEO Score
// ---------------------------------------------------------------------
// Technical task completion    30%
// Schema task completion       20%
// Briefs with schema set       20%
// Open critical tech debt      15%   (inverted)
// PageSpeed integration        15%   (placeholder until wired live)
// =====================================================================

import type { BriefInput, ScoreResult, TaskInput } from "./types";
import { buildResult, clamp, weakestComponent } from "./utils";

export function scoreTechnicalSEO(input: {
  tasks: TaskInput[];
  briefs: BriefInput[];
  pageSpeedConfigured?: boolean;     // from integrations status
}): ScoreResult {
  const { tasks, briefs, pageSpeedConfigured } = input;

  const techTasks   = tasks.filter((t) => t.category === "Technical SEO");
  const schemaTasks = tasks.filter((t) => t.category === "Schema");
  const techDone    = techTasks.filter((t) => t.status === "completed").length;
  const schemaDone  = schemaTasks.filter((t) => t.status === "completed").length;

  // 1. Technical task completion (30%)
  const techScore = techTasks.length === 0 ? 50 : (techDone / techTasks.length) * 100;

  // 2. Schema task completion (20%)
  const schemaScore = schemaTasks.length === 0 ? 50 : (schemaDone / schemaTasks.length) * 100;

  // 3. Briefs with schema type set (20%)
  const briefsWithSchema = briefs.filter((b) => !!b.schemaType).length;
  const briefSchemaScore = briefs.length === 0 ? 40 : (briefsWithSchema / briefs.length) * 100;

  // 4. Open critical tech debt (15%) — inverted
  const openCritical = tasks.filter((t) => (t.category === "Technical SEO" || t.category === "Schema") &&
    t.status !== "completed" && (t.priority === "critical" || t.priority === "high")).length;
  const debtScore = clamp(100 - openCritical * 15);

  // 5. PageSpeed integration wired (15%)
  const psScore = pageSpeedConfigured ? 100 : 40;

  const components = [
    { key: "tech_tasks_done", label: "Technical SEO tasks completed", weight: 0.30, value: techScore,
      evidence: techTasks.length === 0 ? "No Technical SEO tasks tracked." : `${techDone}/${techTasks.length} closed.`,
      tip: "Close open Technical SEO tasks — crawl, index, CWV fixes." },
    { key: "schema_tasks_done", label: "Schema tasks completed", weight: 0.20, value: schemaScore,
      evidence: schemaTasks.length === 0 ? "No Schema tasks tracked." : `${schemaDone}/${schemaTasks.length} closed.`,
      tip: "Ship Service + FAQPage + LocalBusiness + Article schema on money pages." },
    { key: "briefs_with_schema", label: "Briefs with schema set", weight: 0.20, value: briefSchemaScore,
      evidence: briefs.length === 0 ? "No briefs created yet." : `${briefsWithSchema}/${briefs.length} briefs declare a schema type.`,
      tip: "Edit briefs and pick a schema type — it goes into the page when writers ship." },
    { key: "critical_debt", label: "Open critical technical debt", weight: 0.15, value: debtScore,
      evidence: openCritical === 0 ? "No open critical/high tech tasks." : `${openCritical} open critical/high Technical/Schema tasks.`,
      tip: "Pull every critical tech task into this week's queue. Tech debt compounds fast." },
    { key: "pagespeed_integration", label: "PageSpeed integration", weight: 0.15, value: psScore,
      evidence: pageSpeedConfigured ? "PageSpeed Insights integration configured." : "PageSpeed integration not connected — score capped.",
      tip: "Connect PageSpeed Insights in Settings → Integrations to score live CWV." }
  ];

  const weak = weakestComponent(components);
  return buildResult({
    key: "technical_seo", label: "Technical SEO",
    components,
    explanation: `${techDone + schemaDone} of ${techTasks.length + schemaTasks.length} technical & schema tasks closed. ${pageSpeedConfigured ? "Live CWV data wired." : "PageSpeed not yet connected."}`,
    recommendation: weak ? (weak.tip ?? "Improve " + weak.label.toLowerCase() + ".") : "Maintain the technical hygiene baseline."
  });
}
