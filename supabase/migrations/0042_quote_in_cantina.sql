-- Imbottigliamento: quante bottiglie della quota di ogni socio sono già state messe nella sua cantina
alter table public.batch_shares add column if not exists cellar_added int not null default 0;
notify pgrst, 'reload schema';
