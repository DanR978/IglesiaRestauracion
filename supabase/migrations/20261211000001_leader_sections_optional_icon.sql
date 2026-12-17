-- ============================================================================
-- 20261211000001_leader_sections_optional_icon.sql — a section's icon is optional
-- ============================================================================
-- Run in the Supabase SQL Editor AFTER 20261017000001_leaders_directory.sql.
-- Idempotent.
--
--   • leader_sections.icon: NULL now means "no icon" — /lideres/ and the admin
--     Líderes tab leave the circle out. The shape CHECK stays; it passes NULL.
--     The default goes too, so a section saved without one stays without one.
--   • leaders_directory() already returns s.icon as-is (JSON null).
-- ============================================================================

alter table public.leader_sections alter column icon drop not null;
alter table public.leader_sections alter column icon drop default;
