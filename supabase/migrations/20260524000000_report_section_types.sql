-- Extend report_sections.section_type CHECK to accept the 7-section premium
-- report layout. Older section_type values are preserved for back-compat.
alter table public.report_sections
  drop constraint if exists report_sections_section_type_check;

alter table public.report_sections
  add constraint report_sections_section_type_check
    check (section_type in (
      -- new (premium layout)
      'executive_summary',
      'score_snapshot',
      'keyword_performance',
      'content_progress',
      'ai_visibility',
      'completed_work',
      'next_month_roadmap',
      'custom',
      -- legacy (kept so older reports keep rendering)
      'score_overview',
      'keyword_wins',
      'completed_tasks',
      'traffic_notes',
      'ai_progress',
      'local_progress',
      'next_month'
    ));
