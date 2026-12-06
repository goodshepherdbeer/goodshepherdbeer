-- Vetrina per i clienti (pagina pubblica /birre): birre scelte dai soci, abbinamenti e degustazioni dei clienti.

-- 1) ricette in vetrina e foto della birra (cartella pubblica «vetrina»)
alter table public.recipes add column if not exists showcase boolean not null default false;
alter table public.recipes add column if not exists showcase_photo text;

create or replace function public.is_showcase(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.recipes where id = rid and showcase and not archived);
$$;

-- 2) degustazioni dei clienti: separate da quelle dei soci, con il nome obbligatorio
create table if not exists public.customer_tastings (
  id          uuid primary key default gen_random_uuid(),
  recipe_id   uuid not null references public.recipes(id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  rating      int not null check (rating between 1 and 5),
  appearance  text check (char_length(appearance) <= 300),
  aroma       text check (char_length(aroma) <= 300),
  flavor      text check (char_length(flavor) <= 300),
  mouthfeel   text check (char_length(mouthfeel) <= 300),
  notes       text check (char_length(notes) <= 600),
  created_at  timestamptz not null default now()
);
create index if not exists customer_tastings_recipe_idx on public.customer_tastings (recipe_id, created_at desc);
alter table public.customer_tastings enable row level security;
grant select, insert on public.customer_tastings to anon;
grant select, insert, delete on public.customer_tastings to authenticated;
drop policy if exists "ct_read_public" on public.customer_tastings;
create policy "ct_read_public" on public.customer_tastings for select to anon using (public.is_showcase(recipe_id));
drop policy if exists "ct_read_soci" on public.customer_tastings;
create policy "ct_read_soci" on public.customer_tastings for select to authenticated using (true);
drop policy if exists "ct_insert" on public.customer_tastings;
create policy "ct_insert" on public.customer_tastings for insert to anon, authenticated with check (public.is_showcase(recipe_id));
drop policy if exists "ct_delete_admin" on public.customer_tastings;
create policy "ct_delete_admin" on public.customer_tastings for delete to authenticated using (public.is_admin());

-- 3) le birre in vetrina, con il voto medio dei clienti (solo i dati da mostrare, mai costi o altro)
create or replace function public.showcase_beers()
returns table (id uuid, name text, style text, description text, target_og numeric, target_fg numeric,
               target_ibu numeric, target_ebc numeric, photo text, avg_rating numeric, ratings bigint)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.style, r.description, r.target_og, r.target_fg, r.target_ibu, r.target_ebc, r.showcase_photo,
         round(avg(t.rating)::numeric, 1), count(t.id)
  from public.recipes r left join public.customer_tastings t on t.recipe_id = r.id
  where r.showcase and not r.archived
  group by r.id order by r.name;
$$;
grant execute on function public.showcase_beers() to anon, authenticated;
grant execute on function public.is_showcase(uuid) to anon, authenticated;

-- 4) foto della vetrina: cartella pubblica, la scrive solo l'admin
insert into storage.buckets (id, name, public) values ('vetrina', 'vetrina', true) on conflict (id) do update set public = true;
drop policy if exists "vetrina_admin_write" on storage.objects;
create policy "vetrina_admin_write" on storage.objects for insert to authenticated with check (bucket_id = 'vetrina' and public.is_admin());
drop policy if exists "vetrina_admin_update" on storage.objects;
create policy "vetrina_admin_update" on storage.objects for update to authenticated using (bucket_id = 'vetrina' and public.is_admin());
drop policy if exists "vetrina_admin_delete" on storage.objects;
create policy "vetrina_admin_delete" on storage.objects for delete to authenticated using (bucket_id = 'vetrina' and public.is_admin());

notify pgrst, 'reload schema';
