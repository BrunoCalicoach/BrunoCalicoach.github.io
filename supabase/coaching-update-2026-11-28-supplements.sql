-- Update for the coaching app (28 Nov 2026): supplements in the meal plan (name, dose, when to take it).
-- Paste into Supabase: SQL Editor > New query > Run. Run it once. It only adds one column to the meal plans.
-- Until it is run, the app works as before; adding supplements says this update is needed.

alter table public.coaching_meal_plans
  add column if not exists supplements jsonb
  check (supplements is null or (jsonb_typeof(supplements) = 'array' and pg_column_size(supplements) < 20000));
