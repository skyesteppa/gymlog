-- Gymlog · Groep met vrienden
-- Plak dit volledige bestand in Supabase → SQL Editor → New query, en klik op Run.
-- Het maakt de tabellen aan en de beveiligingsregels (RLS): je ziet alleen gegevens
-- van mensen die in dezelfde groep zitten als jij.

-- ---------- Tabellen ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  emoji text not null default '💪' check (char_length(emoji) <= 8),
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  monthly_goal int not null default 40 check (monthly_goal between 1 and 1000),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.activities (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('workout')),
  payload jsonb not null check (pg_column_size(payload) < 4000),
  client_id text unique,
  created_at timestamptz not null default now()
);
create index if not exists activities_user_created on public.activities (user_id, created_at desc);

create table if not exists public.reactions (
  activity_id bigint not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '💪', '👏')),
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id, emoji)
);

-- ---------- Hulpfuncties ----------

-- Zit ik samen met 'other' in minstens één groep?
create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a
    join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  )
$$;

-- Ben ik lid van groep g?
create or replace function public.is_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = auth.uid())
$$;

-- Nieuwe groep met een unieke code van 6 tekens; de maker wordt meteen lid.
create or replace function public.create_group(p_name text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  g groups;
  c text;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  loop
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from groups where code = c);
  end loop;
  insert into groups (name, code, created_by) values (trim(p_name), c, auth.uid()) returning * into g;
  insert into group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end;
$$;

-- Lid worden met een code.
create or replace function public.join_group(p_code text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  g groups;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if g.id is null then raise exception 'Code niet gevonden'; end if;
  insert into group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end;
$$;

revoke all on function public.create_group(text) from public, anon;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group(text) to authenticated;

-- ---------- Toegang voor ingelogde gebruikers ----------
-- Nieuwe Supabase-projecten geven niet automatisch toegang; de RLS-regels hieronder
-- bepalen daarna welke rijen iemand echt mag zien of wijzigen.
grant select, insert, update, delete on public.profiles, public.groups, public.group_members, public.activities, public.reactions to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- Beveiliging (Row Level Security) ----------

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.activities enable row level security;
alter table public.reactions enable row level security;

drop policy if exists "profiel lezen" on public.profiles;
create policy "profiel lezen" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group(id));
drop policy if exists "eigen profiel maken" on public.profiles;
create policy "eigen profiel maken" on public.profiles for insert to authenticated
  with check (id = auth.uid());
drop policy if exists "eigen profiel wijzigen" on public.profiles;
create policy "eigen profiel wijzigen" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "groep lezen" on public.groups;
create policy "groep lezen" on public.groups for select to authenticated
  using (public.is_member(id));
drop policy if exists "groep wijzigen" on public.groups;
create policy "groep wijzigen" on public.groups for update to authenticated
  using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists "leden lezen" on public.group_members;
create policy "leden lezen" on public.group_members for select to authenticated
  using (public.is_member(group_id));
drop policy if exists "groep verlaten" on public.group_members;
create policy "groep verlaten" on public.group_members for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists "activiteit lezen" on public.activities;
create policy "activiteit lezen" on public.activities for select to authenticated
  using (user_id = auth.uid() or public.shares_group(user_id));
drop policy if exists "eigen activiteit delen" on public.activities;
create policy "eigen activiteit delen" on public.activities for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "eigen activiteit wissen" on public.activities;
create policy "eigen activiteit wissen" on public.activities for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists "reacties lezen" on public.reactions;
create policy "reacties lezen" on public.reactions for select to authenticated
  using (exists (select 1 from activities a where a.id = activity_id and (a.user_id = auth.uid() or public.shares_group(a.user_id))));
drop policy if exists "reageren" on public.reactions;
create policy "reageren" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from activities a where a.id = activity_id and (a.user_id = auth.uid() or public.shares_group(a.user_id))));
drop policy if exists "reactie wissen" on public.reactions;
create policy "reactie wissen" on public.reactions for delete to authenticated
  using (user_id = auth.uid());
