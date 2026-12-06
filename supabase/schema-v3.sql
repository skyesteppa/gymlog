-- Gymlog · Groep v3: beheerder, prikbord en samen afspreken.
-- Uit te voeren na schema.sql en schema-v2.sql (Supabase → SQL Editor → Run). Mag je opnieuw uitvoeren.

-- ---------- Beheerder ----------
-- De maker van de groep (groups.created_by) is de beheerder.

create table if not exists public.group_bans (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.group_bans enable row level security;
-- Geen policies: alleen bereikbaar via de functies hieronder.

create or replace function public.is_admin(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from groups where id = g and created_by = auth.uid())
$$;

-- Leden mogen alleen het maanddoel wijzigen; naam, code en beheerder gaan via de functies.
revoke update on public.groups from authenticated;
grant update (monthly_goal) on public.groups to authenticated;

create or replace function public.remove_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_group) then raise exception 'Alleen de beheerder kan leden verwijderen'; end if;
  if p_user = auth.uid() then raise exception 'Je kan jezelf niet verwijderen. Kies "Groep verlaten".'; end if;
  delete from group_members where group_id = p_group and user_id = p_user;
  insert into group_bans (group_id, user_id) values (p_group, p_user) on conflict do nothing;
end;
$$;

create or replace function public.transfer_admin(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_group) then raise exception 'Alleen de beheerder kan dit'; end if;
  if not exists (select 1 from group_members where group_id = p_group and user_id = p_user) then raise exception 'Die persoon zit niet in de groep'; end if;
  update groups set created_by = p_user where id = p_group;
end;
$$;

create or replace function public.rename_group(p_group uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_group) then raise exception 'Alleen de beheerder kan de naam wijzigen'; end if;
  update groups set name = trim(p_name) where id = p_group;
end;
$$;

create or replace function public.new_group_code(p_group uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  c text;
begin
  if not public.is_admin(p_group) then raise exception 'Alleen de beheerder kan de code vernieuwen'; end if;
  loop
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from groups where code = c);
  end loop;
  update groups set code = c where id = p_group;
  return c;
end;
$$;

-- Verwijderde leden (alleen voor de beheerder), om iemand toch terug toe te laten.
create or replace function public.list_bans(p_group uuid) returns table (user_id uuid, name text, emoji text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin(p_group) then return; end if;
  return query select b.user_id, coalesce(p.name, 'Onbekend'), coalesce(p.emoji, '💪')
    from group_bans b left join profiles p on p.id = b.user_id where b.group_id = p_group order by b.created_at desc;
end;
$$;

create or replace function public.unban_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_group) then raise exception 'Alleen de beheerder kan dit'; end if;
  delete from group_bans where group_id = p_group and user_id = p_user;
end;
$$;

-- Lid worden met een code (nu met controle op verwijderde leden).
create or replace function public.join_group(p_code text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  g groups;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if g.id is null then raise exception 'Code niet gevonden'; end if;
  if exists (select 1 from group_bans where group_id = g.id and user_id = auth.uid()) then
    raise exception 'De beheerder heeft je uit deze groep verwijderd';
  end if;
  insert into group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end;
$$;

-- Verlaat de beheerder de groep? Dan wordt het langst aanwezige lid beheerder. Laatste lid weg = groep weg.
create or replace function public.on_member_leave() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  nxt uuid;
begin
  if exists (select 1 from groups where id = old.group_id and created_by = old.user_id) then
    select user_id into nxt from group_members where group_id = old.group_id order by joined_at limit 1;
    if nxt is null then
      delete from groups where id = old.group_id;
    else
      update groups set created_by = nxt where id = old.group_id;
    end if;
  end if;
  return old;
end;
$$;
drop trigger if exists member_leave on public.group_members;
create trigger member_leave after delete on public.group_members for each row execute function public.on_member_leave();

revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.transfer_admin(uuid, uuid) from public, anon;
revoke all on function public.rename_group(uuid, text) from public, anon;
revoke all on function public.new_group_code(uuid) from public, anon;
revoke all on function public.list_bans(uuid) from public, anon;
revoke all on function public.unban_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.transfer_admin(uuid, uuid) to authenticated;
grant execute on function public.rename_group(uuid, text) to authenticated;
grant execute on function public.new_group_code(uuid) to authenticated;
grant execute on function public.list_bans(uuid) to authenticated;
grant execute on function public.unban_member(uuid, uuid) to authenticated;

-- ---------- Prikbord ----------

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists messages_group_created on public.messages (group_id, created_at desc);

-- ---------- Samen trainen afspreken ----------

create table if not exists public.plans (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  at timestamptz not null,
  what text not null check (char_length(what) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists plans_group_at on public.plans (group_id, at);

create table if not exists public.plan_joins (
  plan_id bigint not null references public.plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);

grant select, insert, delete on public.messages, public.plans, public.plan_joins to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter table public.messages enable row level security;
alter table public.plans enable row level security;
alter table public.plan_joins enable row level security;

drop policy if exists "berichten lezen" on public.messages;
create policy "berichten lezen" on public.messages for select to authenticated using (public.is_member(group_id));
drop policy if exists "bericht plaatsen" on public.messages;
create policy "bericht plaatsen" on public.messages for insert to authenticated with check (user_id = auth.uid() and public.is_member(group_id));
drop policy if exists "bericht wissen" on public.messages;
create policy "bericht wissen" on public.messages for delete to authenticated using (user_id = auth.uid() or public.is_admin(group_id));

drop policy if exists "afspraken lezen" on public.plans;
create policy "afspraken lezen" on public.plans for select to authenticated using (public.is_member(group_id));
drop policy if exists "afspraak maken" on public.plans;
create policy "afspraak maken" on public.plans for insert to authenticated with check (user_id = auth.uid() and public.is_member(group_id));
drop policy if exists "afspraak wissen" on public.plans;
create policy "afspraak wissen" on public.plans for delete to authenticated using (user_id = auth.uid() or public.is_admin(group_id));

drop policy if exists "deelnemers lezen" on public.plan_joins;
create policy "deelnemers lezen" on public.plan_joins for select to authenticated
  using (exists (select 1 from plans p where p.id = plan_id and public.is_member(p.group_id)));
drop policy if exists "meedoen" on public.plan_joins;
create policy "meedoen" on public.plan_joins for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from plans p where p.id = plan_id and public.is_member(p.group_id)));
drop policy if exists "afmelden" on public.plan_joins;
create policy "afmelden" on public.plan_joins for delete to authenticated using (user_id = auth.uid());

-- Live meelezen op het prikbord
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when others then null;
end $$;

-- ---------- Meldingen ----------
-- Zelfde webhook als bij porren, nu ook voor nieuwe berichten en afspraken.
do $$
declare
  d text;
begin
  select pg_get_triggerdef(t.oid) into d
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where t.tgname = 'notify_pokes' and c.relname = 'pokes';
  if d is null then
    raise notice 'Geen notify_pokes-webhook gevonden: meldingen voor berichten worden overgeslagen';
    return;
  end if;
  drop trigger if exists notify_messages on public.messages;
  execute replace(replace(d, 'notify_pokes', 'notify_messages'), 'public.pokes', 'public.messages');
  drop trigger if exists notify_plans on public.plans;
  execute replace(replace(d, 'notify_pokes', 'notify_plans'), 'public.pokes', 'public.plans');
end $$;
