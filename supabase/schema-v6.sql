-- Gymlog · v6: schema's delen met je groep. Uit te voeren na schema-v5.sql. Mag je opnieuw uitvoeren.
create table if not exists public.shared_programs (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  note text check (note is null or char_length(note) <= 300),
  data jsonb not null check (pg_column_size(data) < 40000),
  created_at timestamptz not null default now()
);
create index if not exists shared_programs_group on public.shared_programs (group_id, created_at desc);

grant select, insert, delete on public.shared_programs to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter table public.shared_programs enable row level security;

drop policy if exists "schemas lezen" on public.shared_programs;
create policy "schemas lezen" on public.shared_programs for select to authenticated using (public.is_member(group_id));
drop policy if exists "schema delen" on public.shared_programs;
create policy "schema delen" on public.shared_programs for insert to authenticated with check (user_id = auth.uid() and public.is_member(group_id));
drop policy if exists "schema wissen" on public.shared_programs;
create policy "schema wissen" on public.shared_programs for delete to authenticated using (user_id = auth.uid() or public.is_admin(group_id));

-- Melding voor de groep (zelfde webhook als bij porren)
do $$
declare
  d text;
begin
  select pg_get_triggerdef(t.oid) into d
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where t.tgname = 'notify_pokes' and c.relname = 'pokes';
  if d is null then return; end if;
  drop trigger if exists notify_shared_programs on public.shared_programs;
  execute replace(replace(d, 'notify_pokes', 'notify_shared_programs'), 'public.pokes', 'public.shared_programs');
end $$;
