-- Ejecutar en Supabase SQL Editor.
-- La clave service_role NUNCA debe incluirse en la aplicación web.
create table if not exists public.recovery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  notes text not null default '',
  mood smallint not null default 3 check (mood between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recovery_logs_user_date_unique unique (user_id, log_date)
);

-- Compatibilidad con una tabla recovery_logs ya existente.
alter table public.recovery_logs add column if not exists mood smallint not null default 3;
alter table public.recovery_logs add column if not exists updated_at timestamptz not null default now();
create unique index if not exists recovery_logs_user_date_unique_idx on public.recovery_logs(user_id, log_date);
alter table public.recovery_logs enable row level security;

drop policy if exists "Users can read own recovery logs" on public.recovery_logs;
create policy "Users can read own recovery logs" on public.recovery_logs for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own recovery logs" on public.recovery_logs;
create policy "Users can insert own recovery logs" on public.recovery_logs for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own recovery logs" on public.recovery_logs;
create policy "Users can update own recovery logs" on public.recovery_logs for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own recovery logs" on public.recovery_logs;
create policy "Users can delete own recovery logs" on public.recovery_logs for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.recovery_logs to authenticated;
revoke all on public.recovery_logs from anon;
