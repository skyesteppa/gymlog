-- Gymlog · Groep v2: "nu in de gym", aanmoedigen/porren/spotter en meldingen.
-- Uit te voeren na schema.sql (Supabase → SQL Editor → Run).

create table if not exists public.live_status (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  workout text not null,
  sets_done int not null default 0,
  sets_total int not null default 0,
  duo text,
  updated_at timestamptz not null default now()
);

create table if not exists public.pokes (
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('cheer', 'nudge', 'spot')),
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists pokes_to_unseen on public.pokes (to_user, seen, created_at desc);

create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.live_status, public.pokes, public.push_subs to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter table public.live_status enable row level security;
alter table public.pokes enable row level security;
alter table public.push_subs enable row level security;

drop policy if exists "live lezen" on public.live_status;
create policy "live lezen" on public.live_status for select to authenticated
  using (user_id = auth.uid() or public.shares_group(user_id));
drop policy if exists "eigen live maken" on public.live_status;
create policy "eigen live maken" on public.live_status for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "eigen live wijzigen" on public.live_status;
create policy "eigen live wijzigen" on public.live_status for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "eigen live wissen" on public.live_status;
create policy "eigen live wissen" on public.live_status for delete to authenticated using (user_id = auth.uid());

drop policy if exists "eigen porren lezen" on public.pokes;
create policy "eigen porren lezen" on public.pokes for select to authenticated
  using (to_user = auth.uid() or from_user = auth.uid());
drop policy if exists "groepslid porren" on public.pokes;
create policy "groepslid porren" on public.pokes for insert to authenticated
  with check (from_user = auth.uid() and to_user <> auth.uid() and public.shares_group(to_user));
drop policy if exists "gezien markeren" on public.pokes;
create policy "gezien markeren" on public.pokes for update to authenticated
  using (to_user = auth.uid()) with check (to_user = auth.uid());

drop policy if exists "eigen meldingen" on public.push_subs;
create policy "eigen meldingen" on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
