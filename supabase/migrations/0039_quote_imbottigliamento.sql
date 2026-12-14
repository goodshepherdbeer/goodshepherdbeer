-- Imbottigliamento: quante bottiglie di ogni batch ha preso ciascun socio
-- (le bottiglie del fondo birre restano in common_bottles)
create table if not exists public.batch_shares (
  batch_id   uuid not null references public.batches(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  bottles    int  not null default 0 check (bottles >= 0),
  updated_at timestamptz not null default now(),
  primary key (batch_id, user_id)
);
alter table public.batch_shares enable row level security;
drop policy if exists "shares_read" on public.batch_shares;
create policy "shares_read" on public.batch_shares for select to authenticated using (true);
drop policy if exists "shares_write" on public.batch_shares;
-- chi imbottiglia segna le quote di tutti
create policy "shares_write" on public.batch_shares for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
