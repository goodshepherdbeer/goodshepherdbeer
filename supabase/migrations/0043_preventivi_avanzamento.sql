-- Preventivi: avanzamento di ogni oggetto (confermato → ordinato → arrivato),
-- prezzo finale accanto a quello previsto, «già in casa» e stato scritto nel foglio importato
alter table public.equipment_quote_items add column if not exists final_price  numeric(12,2);
alter table public.equipment_quote_items add column if not exists ordered      boolean not null default false;
alter table public.equipment_quote_items add column if not exists arrived      boolean not null default false;
alter table public.equipment_quote_items add column if not exists in_house     boolean not null default false;
alter table public.equipment_quote_items add column if not exists sheet_status text;
notify pgrst, 'reload schema';
