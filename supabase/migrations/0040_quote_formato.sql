-- Imbottigliamento: ogni socio sceglie il formato delle sue bottiglie (0,66 o 0,33)
alter table public.batch_shares add column if not exists bottle_size_l numeric(4,3);
notify pgrst, 'reload schema';
