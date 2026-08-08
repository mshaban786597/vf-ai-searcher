// =====================================================================
// Scoring engine — shared types
// =====================================================================

export type ScoreKey =
  | "seo_health" | "ai_visibility" | "local_seo" | "aeo_readiness"
  | "geo_authority" | "content_coverage" | "technical_seo"
  | "keyword_opportunity" | "competitor_gap" | "project_priority";

export interface ScoreComponent {
  /** Stable id for this component (e.g. "brand_mention_rate"). */
  key: string;
  /** Human-readable label. */
  label: string;
  /** Weight in 0..1; the sum of components' weights should equal 1. */
  weight: number;
  /** Component's own 0-100 sub-score. */
  value: number;
  /** One short sentence explaining what produced this value. */
  evidence: string;
  /** Optional how-to to raise this specific component. */
  tip?: string;
}

export type ScoreGrade = "A" | "B" | "C" | "D" | "F";

export interface ScoreResult {
  /** The score's stable id (matches the file name). */
  key: ScoreKey;
  /** Human-readable label for headings + tooltips. */
  label: string;
  /** Final weighted total, 0..100. */
  score: number;
  /** Letter grade derived from the score. */
  grade: ScoreGrade;
  /** Component breakdown — drives the UI explanation panel. */
  components: ScoreComponent[];
  /** Plain-English summary the UI shows verbatim. */
  explanation: string;
  /** Single highest-leverage recommendation to raise the score. */
  recommendation: string;
}

// =====================================================================
// Input types — every scorer accepts a typed slice of project data so
// callers see exactly what each formula consumes.
// =====================================================================

export interface KwInput {
  id: string;
  keyword: string;
  intent: string;
  searchVolume: number;
  difficulty: number;
  currentRank: number | null;
  previousRank?: number | null;
  priority?: string;
  aiPotential: number;
  targetUrl: string | null;
  contentStatus: string;
}

export interface AIResultInput {
  id: string;
  testId: string;
  platform: string;
  brandMentioned: boolean;
  citedUrls: string[];
  competitorsMentioned: string[];
  missingEntities: string[];
  checkedAt: string | Date;
}

export interface AITestInput { id: string; platforms: string[]; enabled: boolean }

export interface ContentInput {
  id: string;
  title: string;
  pageType: string;
  status: string;
  primaryKeyword: string | null;
}

export interface BriefInput {
  contentItemId: string;
  schemaType: string | null;
  targetWords: number;
  aiAngle: string | null;
  eeatNotes: string | null;
}

export interface TaskInput {
  id: string;
  category: string;
  status: string;
  priority: string;
  dueDate: Date | string | null;
  impactScore: number;
  effortScore: number;
  updatedAt: Date | string;
}

export interface CompetitorInput {
  id: string;
  domain: string;
  name?: string | null;
  estimatedAuthority: number;
  keywordGaps: string[];
  contentGaps: string[];
  localGaps: string[];
  aiVisibilityGaps: string[];
  comparisonMetrics: Record<string, number | undefined>;
}

export interface ProjectInput {
  id: string;
  domain: string;
  businessName: string;
  gbpUrl: string | null;
  city: string | null;
  serviceArea: string | null;
}
