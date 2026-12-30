-- Formato delle bottiglie del fondo birre (litri): da ora 0,33; quelle già segnate erano da 0,66.
alter table public.common_bottles add column if not exists size_l numeric(4,2) not null default 0.33;
update public.common_bottles set size_l = 0.66 where updated_at < now();
notify pgrst, 'reload schema';
