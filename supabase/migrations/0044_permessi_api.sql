-- Permessi dell'app sulle tabelle (Data API).
-- I progetti Supabase creati di recente non danno più in automatico ad anon/authenticated
-- i permessi su tabelle, funzioni e sequenze di «public»: senza questi l'app riceve 403.
-- Chi vede cosa resta deciso dalle regole RLS di ogni tabella, come nel progetto di prima.

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

notify pgrst, 'reload schema';
