-- Gymlog · Groep v5: reacties, foto's bij trainingen en jokers voor de groepsreeks.
-- Uit te voeren na schema.sql t/m schema-v4.sql. Mag je opnieuw uitvoeren.

-- ---------- Reacties op trainingen ----------
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  activity_id bigint not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists comments_activity on public.comments (activity_id, created_at);

grant select, insert, delete on public.comments to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter table public.comments enable row level security;

drop policy if exists "reacties-tekst lezen" on public.comments;
create policy "reacties-tekst lezen" on public.comments for select to authenticated
  using (exists (select 1 from activities a where a.id = activity_id and (a.user_id = auth.uid() or public.shares_group(a.user_id))));
drop policy if exists "reactie schrijven" on public.comments;
create policy "reactie schrijven" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from activities a where a.id = activity_id and (a.user_id = auth.uid() or public.shares_group(a.user_id))));
drop policy if exists "reactie-tekst wissen" on public.comments;
create policy "reactie-tekst wissen" on public.comments for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from activities a where a.id = activity_id and a.user_id = auth.uid()));

-- Eigen training achteraf aanvullen (foto toevoegen)
drop policy if exists "eigen activiteit wijzigen" on public.activities;
create policy "eigen activiteit wijzigen" on public.activities for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Foto's (privé opslag, alleen zichtbaar voor je groep) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 800000, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "gymlog foto uploaden" on storage.objects;
create policy "gymlog foto uploaden" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "gymlog foto vervangen" on storage.objects;
create policy "gymlog foto vervangen" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "gymlog foto bekijken" on storage.objects;
create policy "gymlog foto bekijken" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.shares_group(((storage.foldername(name))[1])::uuid)));
-- Wissen: je eigen foto's, of als beheerder een foto van iemand uit je groep
drop policy if exists "gymlog foto wissen" on storage.objects;
create policy "gymlog foto wissen" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (
      select 1 from public.group_members gm join public.groups g on g.id = gm.group_id
      where gm.user_id::text = (storage.foldername(objects.name))[1] and g.created_by = auth.uid()
    )
  ));

-- ---------- Joker voor de groepsreeks (1 per maand) ----------
create table if not exists public.streak_jokers (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, week)
);
grant select, insert, delete on public.streak_jokers to authenticated;
alter table public.streak_jokers enable row level security;

drop policy if exists "jokers lezen" on public.streak_jokers;
create policy "jokers lezen" on public.streak_jokers for select to authenticated
  using (user_id = auth.uid() or public.shares_group(user_id));
drop policy if exists "joker inzetten" on public.streak_jokers;
create policy "joker inzetten" on public.streak_jokers for insert to authenticated
  with check (
    user_id = auth.uid()
    and extract(isodow from week) = 1
    and not exists (
      select 1 from public.streak_jokers j
      where j.user_id = auth.uid() and date_trunc('month', j.week) = date_trunc('month', streak_jokers.week)
    )
  );
drop policy if exists "joker intrekken" on public.streak_jokers;
create policy "joker intrekken" on public.streak_jokers for delete to authenticated using (user_id = auth.uid());

-- ---------- Meldingen voor reacties ----------
do $$
declare
  d text;
begin
  select pg_get_triggerdef(t.oid) into d
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where t.tgname = 'notify_pokes' and c.relname = 'pokes';
  if d is null then return; end if;
  drop trigger if exists notify_comments on public.comments;
  execute replace(replace(d, 'notify_pokes', 'notify_comments'), 'public.pokes', 'public.comments');
end $$;
