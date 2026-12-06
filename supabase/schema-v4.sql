-- Gymlog · v4: rustmelding op je vergrendelscherm.
-- De Edge Function "notify" bewaart hier je lopende rusttimer en stuurt een melding als hij afloopt.
create table if not exists public.rest_timers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token text not null,
  fire_at timestamptz not null,
  next text,
  created_at timestamptz not null default now()
);
alter table public.rest_timers enable row level security;
-- Geen policies: alleen de Edge Function (service role) komt hieraan.
grant select, insert, update, delete on public.rest_timers to service_role;
