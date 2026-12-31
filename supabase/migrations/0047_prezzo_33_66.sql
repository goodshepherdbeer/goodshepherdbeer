-- Ricavi: il prezzo di vendita principale è quello della bottiglia da 0,33 (sale_price, di partenza 3 €);
-- quello della 0,66 va in sale_price_66. I prezzi salvati finora erano della 0,66.
alter table public.recipes add column if not exists sale_price_66 numeric(8,2);
update public.recipes set sale_price_66 = sale_price, sale_price = null where sale_price is not null and sale_price_66 is null;
notify pgrst, 'reload schema';
