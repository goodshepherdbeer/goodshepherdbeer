-- Impostazioni → Vetrina: i clienti possono lasciare assaggi (1) oppure no (0); la cambia l'admin
insert into public.settings (key, value, label, unit) values
  ('showcase_tastings', 1, 'Assaggi dei clienti in vetrina', '')
on conflict (key) do nothing;

create or replace function public.showcase_tastings_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value <> 0 from public.settings where key = 'showcase_tastings'), true);
$$;
grant execute on function public.showcase_tastings_on() to anon, authenticated;

drop policy if exists "ct_insert" on public.customer_tastings;
create policy "ct_insert" on public.customer_tastings for insert to anon, authenticated
  with check (public.is_showcase(recipe_id) and public.showcase_tastings_on());

notify pgrst, 'reload schema';
