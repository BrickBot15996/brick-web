-- The budget feature is removed (it will never be populated). Dropping the tables takes their audit and
-- updated_at triggers, RLS policies, grants and the budget_lines index with them. Neither table is referenced
-- by a function or a view; the table lists in 20261127220000_content.sql and 20261130100000_public_read.sql
-- only ran once at migration time.
drop table if exists public.budget_lines cascade;
drop table if exists public.season_budgets cascade;
