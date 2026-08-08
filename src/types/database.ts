// =====================================================================
// Valiant AI Search Optimizer — Database types
// Mirrors the Supabase/Postgres schema exactly (snake_case columns).
// Re-export Prisma model types in src/types/models.ts for app code.
// =====================================================================

export type UUID = string;
export type Timestamp = string; // ISO string from Postgres

export type Json =
  | string | number | boolean | null
  | { [k: string]: Json | undefined }
  | Json[];

// ----- enums (kept in sync with CHECK constraints in SQL) -----
export type UserRole = "owner" | "admin" | "member" | "viewer";
export type ProjectStatus = "active" | "paused" | "archived";
export type KeywordIntent = "informational" | "commercial" | "transactional" | "navigational" | "local";
export type Priority = "low" | "medium" | "high" | "critical";
export type ContentStatus = "none" | "planned" | "brief" | "draft" | "published";
export type Cadence = "manual" | "daily" | "weekly" | "monthly";
export type AIPlatform = "chatgpt" | "perplexity" | "gemini" | "claude" | "ai_overview";
export type Sentiment = "positive" | "neutral" | "negative" | "none";
export type PageType = "homepage" | "service" | "city" | "county" | "blog" | "faq" | "comparison";
export type PipelineStatus = "idea" | "brief" | "writing" | "editing" | "published" | "refresh";
export type TaskStatus = "backlog" | "priority" | "in_progress" | "review" | "completed";
export type TaskCategory = "Technical SEO" | "Content" | "Local SEO" | "AEO" | "GEO" | "Backlinks" | "Schema" | "GBP" | "Conversion" | "CRO" | "Reporting";
export type ReportStatus = "draft" | "ready" | "exported";
export type ReportSectionType =
  // premium 7-section layout
  | "executive_summary"
  | "score_snapshot"
  | "keyword_performance"
  | "content_progress"
  | "ai_visibility"
  | "completed_work"
  | "next_month_roadmap"
  | "custom"
  // legacy section names (kept for back-compat with older reports)
  | "score_overview"
  | "keyword_wins"
  | "completed_tasks"
  | "traffic_notes"
  | "ai_progress"
  | "local_progress"
  | "next_month";
export type IntegrationProvider = "gsc" | "ga4" | "gbp" | "psi" | "dataforseo" | "moz" | "openai" | "anthropic" | "perplexity" | "gemini" | "supabase";
export type IntegrationStatus = "connected" | "disconnected" | "error" | "pending";
export type ActivityAction = "created" | "updated" | "deleted" | "status_changed" | "moved" | "exported" | "synced";

// ----- table row types -----
export interface AgencyRow {
  id: UUID;
  name: string;
  slug: string | null;
  contact_email: string | null;
  website: string | null;
  logo_url: string | null;
  brand_primary: string;
  brand_accent: string;
  owner_id: UUID | null;
  settings: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface UserRow {
  id: UUID;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  agency_id: UUID | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ProjectRow {
  id: UUID;
  agency_id: UUID;
  owner_id: UUID;
  business_name: string;
  domain: string;
  country: string;
  state: string | null;
  city: string | null;
  service_area: string | null;
  industry: string | null;
  main_services: string[];
  competitors: string[];
  gbp_url: string | null;
  notes: string | null;
  brand_color: string;
  status: ProjectStatus;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ComparisonMetrics {
  domainAuthority?: number;
  indexedContentCount?: number;
  topicalCoverage?: number;
  localPagesCount?: number;
  reviewsCount?: number;
  aiMentionRate?: number;
  contentDepthScore?: number;
  schemaQuality?: number;
  gbpOptimizationScore?: number;
}

export interface CompetitorRow {
  id: UUID;
  project_id: UUID;
  domain: string;
  name: string | null;
  location: string | null;
  main_services: string[];
  estimated_authority: number;
  estimated_traffic: number;
  top_pages: string[];
  keyword_gaps: string[];
  content_gaps: string[];
  local_gaps: string[];
  ai_visibility_gaps: string[];
  weaknesses: string[];
  opportunities: string[];
  comparison_metrics: ComparisonMetrics;
  backlink_notes: string | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface KeywordRow {
  id: UUID;
  project_id: UUID;
  keyword: string;
  intent: KeywordIntent;
  location: string | null;
  search_volume: number;
  difficulty: number;
  cpc: number;
  priority: Priority;
  current_rank: number | null;
  previous_rank: number | null;
  target_url: string | null;
  ai_potential: number;
  content_status: ContentStatus;
  notes: string | null;
  serp_notes: string | null;
  competitor_ranks: Record<string, number>;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface AIVisibilityTestRow {
  id: UUID;
  project_id: UUID;
  prompt: string;
  platforms: AIPlatform[];
  cadence: Cadence;
  enabled: boolean;
  tags: string[];
  target_location: string | null;
  intent: KeywordIntent;
  priority: Priority;
  notes: string | null;
  last_run_at: Timestamp | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface AIVisibilityResultRow {
  id: UUID;
  test_id: UUID;
  project_id: UUID;
  platform: AIPlatform;
  brand_mentioned: boolean;
  position: number | null;
  cited_urls: string[];
  competitors_mentioned: string[];
  sentiment: Sentiment;
  missing_entities: string[];
  actions: string[];
  raw_answer: string | null;
  checked_at: Timestamp;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ContentItemRow {
  id: UUID;
  project_id: UUID;
  title: string;
  page_type: PageType;
  status: PipelineStatus;
  primary_keyword: string | null;
  url: string | null;
  published_at: Timestamp | null;
  priority: Priority;
  assigned_to: string | null;
  due_date: string | null;          // YYYY-MM-DD
  target_location: string | null;
  notes: string | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ContentBriefRow {
  id: UUID;
  content_item_id: UUID;
  project_id: UUID;
  version: number;
  secondary_keywords: string[];
  entities: string[];
  faqs: string[];
  internal_links: string[];
  outline: string[];
  schema_type: string | null;
  target_words: number;
  eeat_notes: string | null;
  ai_angle: string | null;
  serp_intent: string | null;
  seo_title: string | null;
  meta_description: string | null;
  h1: string | null;
  local_trust_signals: string[];
  ai_visibility_questions: string[];
  topical_cluster: string | null;
  conversion_cta: string | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface TaskRow {
  id: UUID;
  project_id: UUID | null;
  agency_id: UUID;
  title: string;
  description: string | null;
  priority: Priority;
  due_date: string | null;            // 'YYYY-MM-DD'
  category: TaskCategory;
  assigned_to: UUID | null;
  status: TaskStatus;
  position: number;
  impact_score: number;
  effort_score: number;
  notes: string | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ReportRow {
  id: UUID;
  project_id: UUID;
  agency_id: UUID;
  month: string;                       // 'YYYY-MM'
  title: string;
  status: ReportStatus;
  score_snapshot: {
    overall?: number; organic?: number; local?: number;
    aeo?: number; geo?: number; technical?: number; content?: number;
  };
  exported_at: Timestamp | null;
  exported_url: string | null;
  metadata: Json;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ReportSectionRow {
  id: UUID;
  report_id: UUID;
  section_type: ReportSectionType;
  title: string | null;
  body: string | null;
  data: Json;
  position: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface IntegrationRow {
  id: UUID;
  agency_id: UUID;
  project_id: UUID | null;
  provider: IntegrationProvider;
  status: IntegrationStatus;
  credentials: Json;
  config: Json;
  last_synced_at: Timestamp | null;
  error: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ActivityLogRow {
  id: UUID;
  agency_id: UUID | null;
  project_id: UUID | null;
  user_id: UUID | null;
  entity_type: string;
  entity_id: UUID | null;
  action: ActivityAction;
  changes: Json;
  metadata: Json;
  created_at: Timestamp;
}

// ----- Supabase-shaped Database type (for supabase-js) -----
export interface Database {
  public: {
    Tables: {
      agencies:               { Row: AgencyRow;               Insert: Partial<AgencyRow> & { name: string };               Update: Partial<AgencyRow> };
      users:                  { Row: UserRow;                 Insert: Partial<UserRow> & { id: UUID; email: string };       Update: Partial<UserRow> };
      projects:               { Row: ProjectRow;              Insert: Partial<ProjectRow> & { agency_id: UUID; owner_id: UUID; business_name: string; domain: string }; Update: Partial<ProjectRow> };
      competitors:            { Row: CompetitorRow;           Insert: Partial<CompetitorRow> & { project_id: UUID; domain: string };                                    Update: Partial<CompetitorRow> };
      keywords:               { Row: KeywordRow;              Insert: Partial<KeywordRow> & { project_id: UUID; keyword: string };                                      Update: Partial<KeywordRow> };
      ai_visibility_tests:    { Row: AIVisibilityTestRow;     Insert: Partial<AIVisibilityTestRow> & { project_id: UUID; prompt: string };                              Update: Partial<AIVisibilityTestRow> };
      ai_visibility_results:  { Row: AIVisibilityResultRow;   Insert: Partial<AIVisibilityResultRow> & { test_id: UUID; project_id: UUID; platform: AIPlatform };       Update: Partial<AIVisibilityResultRow> };
      content_items:          { Row: ContentItemRow;          Insert: Partial<ContentItemRow> & { project_id: UUID; title: string };                                    Update: Partial<ContentItemRow> };
      content_briefs:         { Row: ContentBriefRow;         Insert: Partial<ContentBriefRow> & { content_item_id: UUID; project_id: UUID };                           Update: Partial<ContentBriefRow> };
      tasks:                  { Row: TaskRow;                 Insert: Partial<TaskRow> & { agency_id: UUID; title: string };                                            Update: Partial<TaskRow> };
      reports:                { Row: ReportRow;               Insert: Partial<ReportRow> & { project_id: UUID; agency_id: UUID; month: string; title: string };         Update: Partial<ReportRow> };
      report_sections:        { Row: ReportSectionRow;        Insert: Partial<ReportSectionRow> & { report_id: UUID; section_type: ReportSectionType };                 Update: Partial<ReportSectionRow> };
      integrations:           { Row: IntegrationRow;          Insert: Partial<IntegrationRow> & { agency_id: UUID; provider: IntegrationProvider };                     Update: Partial<IntegrationRow> };
      activity_logs:          { Row: ActivityLogRow;          Insert: Partial<ActivityLogRow> & { entity_type: string; action: ActivityAction };                        Update: Partial<ActivityLogRow> };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
