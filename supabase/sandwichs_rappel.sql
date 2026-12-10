-- 10 décembre 2026 : rappel « Sandwichs » à 9 h (notification push du navigateur), activé par chacun
-- sur time2relax.app/sandwichs-a1r7/ en choisissant ses jours sur site (lu → ve).
-- Envoi : cron (7 h et 8 h UTC, lu-ve) → fonction Edge « sw-rappel », qui n'envoie qu'à 9 h à Bruxelles,
-- pas aux personnes qui ont déjà commandé, ni si la commande du jour est clôturée.
-- Clé VAPID privée et jeton du cron : table privée sw_prive (posés à part, jamais dans le dépôt public).

create extension if not exists pg_net;

create table if not exists public.sw_rappels (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  appareil uuid not null,
  jours smallint[] not null,               -- 1 = lundi … 5 = vendredi
  created_at timestamptz not null default now(),
  dernier_envoi date
);
create index if not exists sw_rappels_appareil on public.sw_rappels (appareil);
alter table public.sw_rappels enable row level security;
revoke all on public.sw_rappels from anon, authenticated;

create table if not exists public.sw_prive (cle text primary key, valeur text not null);
alter table public.sw_prive enable row level security;
revoke all on public.sw_prive from anon, authenticated;
grant select on public.sw_prive to service_role;

-- Page collègues : activer / changer les jours
create or replace function public.sw_rappel_set(p_appareil uuid, p_endpoint text, p_p256dh text, p_auth text, p_jours smallint[])
returns boolean language plpgsql security definer set search_path = public as $$
declare j smallint[] := array(select distinct x from unnest(coalesce(p_jours, '{}')) x where x between 1 and 5 order by 1);
begin
  if p_appareil is null or coalesce(p_endpoint, '') !~ '^https://' then raise exception 'abonnement invalide'; end if;
  if cardinality(j) = 0 then delete from public.sw_rappels where endpoint = p_endpoint; return false; end if;
  if (select count(*) from public.sw_rappels) >= 2000 then raise exception 'trop d''abonnements'; end if;
  insert into public.sw_rappels(endpoint, p256dh, auth, appareil, jours) values (p_endpoint, p_p256dh, p_auth, p_appareil, j)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, appareil = excluded.appareil, jours = excluded.jours;
  return true;
end $$;

create or replace function public.sw_rappel_del(p_endpoint text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.sw_rappels where endpoint = p_endpoint;
  get diagnostics n = row_count;
  return n;
end $$;

-- Fonction Edge (service_role) : qui prévenir aujourd'hui ?
create or replace function public.sw_rappel_cibles()
returns table(endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select r.endpoint, r.p256dh, r.auth from public.sw_rappels r
   where extract(isodow from public.sw_aujourdhui())::smallint = any(r.jours)
     and r.dernier_envoi is distinct from public.sw_aujourdhui()
     and not exists (select 1 from public.sw_jours d where d.jour = public.sw_aujourdhui() and d.envoye_at is not null)
     and not exists (select 1 from public.sw_commandes c where c.appareil = r.appareil and c.jour = public.sw_aujourdhui());
$$;

-- Fonction Edge : marquer envoyés, retirer les abonnements expirés
create or replace function public.sw_rappel_fait(p_ok text[], p_morts text[])
returns void language sql security definer set search_path = public as $$
  update public.sw_rappels set dernier_envoi = public.sw_aujourdhui() where endpoint = any(coalesce(p_ok, '{}'));
  delete from public.sw_rappels where endpoint = any(coalesce(p_morts, '{}'));
$$;

revoke all on function public.sw_rappel_set(uuid, text, text, text, smallint[]) from public;
revoke all on function public.sw_rappel_del(text) from public;
revoke all on function public.sw_rappel_cibles() from public, anon, authenticated;
revoke all on function public.sw_rappel_fait(text[], text[]) from public, anon, authenticated;
grant execute on function public.sw_rappel_set(uuid, text, text, text, smallint[]) to anon, authenticated;
grant execute on function public.sw_rappel_del(text) to anon, authenticated;
grant execute on function public.sw_rappel_cibles() to service_role;
grant execute on function public.sw_rappel_fait(text[], text[]) to service_role;

-- Cron (le jeton est lu dans sw_prive au moment de l'appel) :
-- select cron.schedule('sandwichs-rappel-9h', '0 7,8 * * 1-5', $c$select net.http_post(
--   url := 'https://gxftbzbvbveocwpdavtt.supabase.co/functions/v1/sw-rappel',
--   headers := jsonb_build_object('Content-Type','application/json','x-cron',(select valeur from public.sw_prive where cle='cron_token')),
--   body := '{}'::jsonb, timeout_milliseconds := 30000)$c$);
-- sw_prive : vapid_pub, vapid_priv, cron_token (générés le 10/12/2026, posés par execute_sql).
