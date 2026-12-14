-- Imbottigliamento: ogni socio può prendere bottiglie da 0,66 e da 0,33 insieme
alter table public.batch_shares add column if not exists bottles_66 int not null default 0 check (bottles_66 >= 0);
alter table public.batch_shares add column if not exists bottles_33 int not null default 0 check (bottles_33 >= 0);
-- le quote già segnate (un solo formato) passano nelle due colonne
update public.batch_shares
   set bottles_66 = case when coalesce(bottle_size_l, 0.66) > 0.5 then bottles else 0 end,
       bottles_33 = case when coalesce(bottle_size_l, 0.66) > 0.5 then 0 else bottles end
 where bottles_66 = 0 and bottles_33 = 0;
notify pgrst, 'reload schema';
