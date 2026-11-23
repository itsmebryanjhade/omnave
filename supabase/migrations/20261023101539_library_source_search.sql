-- Search editable source Markdown in place; this does not copy or rewrite source rows.
create index if not exists idx_study_sources_markdown_fts
  on public.study_sources using gin (to_tsvector('simple', markdown));
