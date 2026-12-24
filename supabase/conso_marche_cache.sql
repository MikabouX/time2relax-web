-- Dernière version reçue de chaque source du marché (news, ttf, brent, be). Lu et écrit par la fonction Supabase conso-marche seulement. Appliqué le 24/12/2026.
create table if not exists public.conso_marche_cache (cle text primary key, data jsonb, maj timestamptz, essai timestamptz);
alter table public.conso_marche_cache enable row level security;
revoke all on public.conso_marche_cache from anon, authenticated;
grant select, insert, update on public.conso_marche_cache to service_role;
