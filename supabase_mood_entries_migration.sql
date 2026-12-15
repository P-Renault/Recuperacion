-- Migración Recuperación: persistencia de la ficha diaria.
-- Ejecutar una sola vez (es idempotente) en Supabase SQL Editor.
CREATE TABLE IF NOT EXISTS public.mood_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  sleep_hours numeric(4,1),
  exercise_minutes numeric(6,1),
  accelerated_thoughts text,
  anxiety text,
  irritability text,
  elevated_mood text,
  stable_mood text,
  low_mood text,
  menstrual_period text,
  psychosis text,
  alcohol_marijuana text,
  medications text,
  thoughts text,
  triggers text,
  healthy_action text,
  consumption_status text,
  medication_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mood_entries_user_date_unique UNIQUE(user_id, entry_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS mood_entries_user_date_uidx
  ON public.mood_entries(user_id, entry_date);
CREATE INDEX IF NOT EXISTS mood_entries_user_date_desc_idx
  ON public.mood_entries(user_id, entry_date DESC);

ALTER TABLE public.mood_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mood_entries_select_own ON public.mood_entries;
CREATE POLICY mood_entries_select_own ON public.mood_entries
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS mood_entries_insert_own ON public.mood_entries;
CREATE POLICY mood_entries_insert_own ON public.mood_entries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS mood_entries_update_own ON public.mood_entries;
CREATE POLICY mood_entries_update_own ON public.mood_entries
  FOR UPDATE TO authenticated USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE ON public.mood_entries TO authenticated;
