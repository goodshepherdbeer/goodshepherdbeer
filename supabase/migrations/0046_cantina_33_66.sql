-- Cantina e fondo birre: quante bottiglie da 0,33 (le altre, bottles − bottles_33, sono da 0,66).
alter table public.cellar_bottles add column if not exists bottles_33 int not null default 0 check (bottles_33 >= 0);
alter table public.common_bottles add column if not exists bottles_33 int not null default 0 check (bottles_33 >= 0);
-- quante da 0,33 erano già state messe in cantina dalla divisione dell'imbottigliamento
alter table public.batch_shares add column if not exists cellar_added_33 int not null default 0;

-- mai più da 0,33 del totale
create or replace function public.clamp_bottles_33() returns trigger language plpgsql as $$
begin
  new.bottles_33 := least(greatest(coalesce(new.bottles_33, 0), 0), new.bottles);
  return new;
end $$;
drop trigger if exists cellar_bottles_33 on public.cellar_bottles;
create trigger cellar_bottles_33 before insert or update on public.cellar_bottles for each row execute function public.clamp_bottles_33();
drop trigger if exists common_bottles_33 on public.common_bottles;
create trigger common_bottles_33 before insert or update on public.common_bottles for each row execute function public.clamp_bottles_33();

-- dati attuali: le quote dell'imbottigliamento dicono quante erano da 0,33
update public.cellar_bottles c set bottles_33 = least(c.bottles, s.bottles_33)
  from public.batch_shares s where s.batch_id = c.batch_id and s.user_id = c.user_id and coalesce(s.bottles_33, 0) > 0;
update public.batch_shares set cellar_added_33 = coalesce(bottles_33, 0) where cellar_added is not null;
update public.common_bottles set bottles_33 = bottles where size_l = 0.33;
notify pgrst, 'reload schema';
