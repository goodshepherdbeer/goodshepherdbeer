-- Vetrina → Degustazioni: i clienti possono assaggiare anche le nostre birre non in vetrina (scelte dall'elenco)
-- oppure scrivere il nome di una birra che non trovano.
alter table public.customer_tastings alter column recipe_id drop not null;
alter table public.customer_tastings add column if not exists beer_name text check (char_length(beer_name) <= 80);
alter table public.customer_tastings drop constraint if exists customer_tastings_beer_check;
alter table public.customer_tastings add constraint customer_tastings_beer_check
  check (recipe_id is not null or char_length(btrim(coalesce(beer_name, ''))) >= 2);

create or replace function public.is_our_beer(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.recipes where id = rid and not archived);
$$;
grant execute on function public.is_our_beer(uuid) to anon, authenticated;

-- tutte le nostre birre (solo il nome), per scegliere quale si è assaggiata; prima quelle in vetrina
create or replace function public.showcase_all_beers()
returns table (id uuid, name text, showcase boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.showcase from public.recipes r where not r.archived order by r.showcase desc, r.name;
$$;
grant execute on function public.showcase_all_beers() to anon, authenticated;

drop policy if exists "ct_insert" on public.customer_tastings;
create policy "ct_insert" on public.customer_tastings for insert to anon, authenticated
  with check (public.showcase_tastings_on() and (public.is_our_beer(recipe_id) or (recipe_id is null and beer_name is not null)));

notify pgrst, 'reload schema';
