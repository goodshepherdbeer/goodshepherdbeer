-- Gestione dei tappi accesa (1) o spenta (0) per tutto il gruppo (Impostazioni → Tappi, la cambia l'admin)
insert into public.settings (key, value, label, unit) values
  ('caps_enabled', 1, 'Gestione dei tappi attiva', '')
on conflict (key) do nothing;
notify pgrst, 'reload schema';
