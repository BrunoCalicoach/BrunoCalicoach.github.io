-- Update for the coaching app (30 Nov 2026): the athlete app in English or Croatian.
-- Paste into Supabase: SQL Editor > New query > Run. Run it once. It only adds one column to the athlete profiles.
-- Until it is run, the app still works: each phone remembers the language, but the coach page can't show or set it.
-- (Croatian guide texts need no change: they are saved as their own rows in coaching_guides, key "<key>.hr".)

alter table public.coaching_profiles
  add column if not exists lang text check (lang in ('en', 'hr'));
