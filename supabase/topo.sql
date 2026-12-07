-- Topo (time2relax.app/topo/) : chaque raison d'appel encodée sur la version web est envoyée ici,
-- pour que l'admin (time2relax.app/topo/admin/, compte admin T2R) voie tout ce qui est encodé.
-- Données : prénom choisi par la personne, catégorie, raison, heure. Aucune donnée client.
-- Gardé 6 mois (purge chaque nuit). Appliqué sur Supabase le 1er décembre 2026 (migration « topo »).

create table if not exists public.topo_appels (
  id uuid primary key,                       -- créé par la page (permet d'annuler sans doublon)
  created_at timestamptz not null default now(),
  at timestamptz not null,                   -- heure de l'encodage
  jour date not null,                        -- jour à Bruxelles
  appareil uuid not null,                    -- identifiant secret du navigateur (jamais renvoyé)
  agent text not null default '' check (char_length(agent) <= 60),
  categorie text not null default '' check (char_length(categorie) <= 60),
  raison text not null check (char_length(raison) between 1 and 80)
);
create index if not exists topo_appels_jour on public.topo_appels (jour);
create index if not exists topo_appels_appareil on public.topo_appels (appareil, jour);
alter table public.topo_appels enable row level security;
revoke all on public.topo_appels from anon, authenticated;

-- Ajout d'une raison d'appel (page web, anonyme)
create or replace function public.topo_add(p_id uuid, p_appareil uuid, p_agent text, p_categorie text, p_raison text, p_at timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  r text := left(btrim(coalesce(p_raison, '')), 80);
  t timestamptz := p_at;
begin
  if p_id is null or p_appareil is null or r = '' then raise exception 'données invalides'; end if;
  if t is null or t > now() + interval '1 hour' or t < now() - interval '2 days' then t := now(); end if;
  if (select count(*) from public.topo_appels where appareil = p_appareil and created_at > now() - interval '1 hour') >= 500
     or (select count(*) from public.topo_appels where created_at > now() - interval '10 minutes') >= 5000 then
    raise exception 'trop d''envois, réessayez plus tard';
  end if;
  insert into public.topo_appels(id, at, jour, appareil, agent, categorie, raison)
  values (p_id, t, (t at time zone 'Europe/Brussels')::date, p_appareil,
          left(btrim(coalesce(p_agent, '')), 60), left(btrim(coalesce(p_categorie, '')), 60), r)
  on conflict (id) do nothing;
  return true;
end $$;

-- Retrait (« Retirer 1 », bouton supprimé, remise à zéro) : seulement les lignes de ce navigateur
create or replace function public.topo_del(p_appareil uuid, p_ids uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.topo_appels where appareil = p_appareil and id = any(coalesce(p_ids, '{}'));
  get diagnostics n = row_count;
  return n;
end $$;

-- Bouton renommé ou changé de catégorie : met à jour les lignes du jour de ce navigateur
create or replace function public.topo_maj(p_appareil uuid, p_ancien text, p_nouveau text, p_categorie text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.topo_appels
     set raison = left(btrim(coalesce(nullif(btrim(p_nouveau), ''), p_ancien)), 80),
         categorie = left(btrim(coalesce(p_categorie, categorie)), 60)
   where appareil = p_appareil and raison = p_ancien
     and jour = (now() at time zone 'Europe/Brussels')::date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Prénom changé : corrige toutes les lignes de ce navigateur
create or replace function public.topo_agent(p_appareil uuid, p_agent text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.topo_appels set agent = left(btrim(coalesce(p_agent, '')), 60) where appareil = p_appareil;
  get diagnostics n = row_count;
  return n;
end $$;

-- « Effacer mes données envoyées »
create or replace function public.topo_effacer(p_appareil uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.topo_appels where appareil = p_appareil;
  get diagnostics n = row_count;
  return n;
end $$;

-- Admin : toutes les raisons encodées entre deux jours (inclus)
create or replace function public.topo_list(p_du date, p_au date)
returns table(id uuid, at timestamptz, jour date, agent text, categorie text, raison text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  return query
    select a.id, a.at, a.jour, a.agent, a.categorie, a.raison from public.topo_appels a
     where a.jour between coalesce(p_du, current_date) and coalesce(p_au, current_date)
     order by a.at desc limit 50000;
end $$;

-- Admin : supprimer des lignes (erreur d'encodage)
create or replace function public.topo_admin_del(p_ids uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  delete from public.topo_appels where id = any(coalesce(p_ids, '{}'));
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.topo_purge()
returns void language sql security definer set search_path = public as $$
  delete from public.topo_appels where jour < (now() at time zone 'Europe/Brussels')::date - interval '6 months';
$$;

revoke all on function public.topo_add(uuid, uuid, text, text, text, timestamptz) from public;
revoke all on function public.topo_del(uuid, uuid[]) from public;
revoke all on function public.topo_maj(uuid, text, text, text) from public;
revoke all on function public.topo_agent(uuid, text) from public;
revoke all on function public.topo_effacer(uuid) from public;
revoke all on function public.topo_list(date, date) from public;
revoke all on function public.topo_admin_del(uuid[]) from public;
revoke all on function public.topo_purge() from public, anon, authenticated;
grant execute on function public.topo_add(uuid, uuid, text, text, text, timestamptz) to anon, authenticated;
grant execute on function public.topo_del(uuid, uuid[]) to anon, authenticated;
grant execute on function public.topo_maj(uuid, text, text, text) to anon, authenticated;
grant execute on function public.topo_agent(uuid, text) to anon, authenticated;
grant execute on function public.topo_effacer(uuid) to anon, authenticated;
revoke execute on function public.topo_list(date, date) from anon;
grant execute on function public.topo_list(date, date) to authenticated;
revoke execute on function public.topo_admin_del(uuid[]) from anon;
grant execute on function public.topo_admin_del(uuid[]) to authenticated;

select cron.schedule('topo-purge-6-mois', '23 3 * * *', 'select public.topo_purge()');


-- 3 décembre 2026 : note libre (texte copié) à côté d'une raison d'appel Topo.
alter table public.topo_appels add column if not exists note text;

create or replace function public.topo_note(p_appareil uuid, p_id uuid, p_note text)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  update public.topo_appels set note = left(nullif(btrim(p_note), ''), 500)
   where id = p_id and appareil = p_appareil;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.topo_note(uuid, uuid, text) from public;
grant execute on function public.topo_note(uuid, uuid, text) to anon, authenticated;

drop function if exists public.topo_list(date, date);
create function public.topo_list(p_du date, p_au date)
returns table(id uuid, at timestamptz, jour date, agent text, categorie text, raison text, note text)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  return query
    select a.id, a.at, a.jour, a.agent, a.categorie, a.raison, a.note from public.topo_appels a
     where a.jour between coalesce(p_du, current_date) and coalesce(p_au, current_date)
     order by a.at desc limit 50000;
end $$;
revoke all on function public.topo_list(date, date) from public;
revoke execute on function public.topo_list(date, date) from anon;
grant execute on function public.topo_list(date, date) to authenticated;


-- 3 décembre 2026 : Topo Admin consultable sans mot de passe (lecture seule, 92 jours max par demande).
-- La suppression (topo_admin_del) reste réservée aux administrateurs.
create or replace function public.topo_list_pub(p_du date, p_au date)
returns table(id uuid, at timestamptz, jour date, agent text, categorie text, raison text, note text)
language sql stable security definer set search_path to 'public' as $$
  select a.id, a.at, a.jour, a.agent, a.categorie, a.raison, a.note from public.topo_appels a
   where a.jour between coalesce(p_du, current_date) and coalesce(p_au, current_date)
     and coalesce(p_au, current_date) - coalesce(p_du, current_date) <= 92
   order by a.at desc limit 20000;
$$;
revoke all on function public.topo_list_pub(date, date) from public;
grant execute on function public.topo_list_pub(date, date) to anon, authenticated;


-- 4 décembre 2026 : retour à l'accès réservé aux administrateurs (Topo Admin lit via topo_list).
drop function if exists public.topo_list_pub(date, date);


-- 7 décembre 2026 : Topo par appel (plusieurs questions par appel, cases Dom et HA, client ou autre appelant).
-- Le nom de l'autre appelant n'est jamais envoyé : il ne sert que dans le texte copié, puis il est oublié.
alter table public.topo_appels add column if not exists appel uuid;
alter table public.topo_appels add column if not exists dom boolean not null default false;
alter table public.topo_appels add column if not exists ha boolean not null default false;
alter table public.topo_appels add column if not exists autre boolean not null default false;
create index if not exists topo_appels_appel on public.topo_appels (appareil, appel);

drop function if exists public.topo_add(uuid, uuid, text, text, text, timestamptz);
create function public.topo_add(p_id uuid, p_appareil uuid, p_agent text, p_categorie text, p_raison text, p_at timestamptz,
  p_appel uuid default null, p_dom boolean default false, p_ha boolean default false, p_autre boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  r text := left(btrim(coalesce(p_raison, '')), 80);
  t timestamptz := p_at;
begin
  if p_id is null or p_appareil is null or r = '' then raise exception 'données invalides'; end if;
  if t is null or t > now() + interval '1 hour' or t < now() - interval '2 days' then t := now(); end if;
  if (select count(*) from public.topo_appels where appareil = p_appareil and created_at > now() - interval '1 hour') >= 500
     or (select count(*) from public.topo_appels where created_at > now() - interval '10 minutes') >= 5000 then
    raise exception 'trop d''envois, réessayez plus tard';
  end if;
  insert into public.topo_appels(id, at, jour, appareil, agent, categorie, raison, appel, dom, ha, autre)
  values (p_id, t, (t at time zone 'Europe/Brussels')::date, p_appareil,
          left(btrim(coalesce(p_agent, '')), 60), left(btrim(coalesce(p_categorie, '')), 60), r,
          coalesce(p_appel, p_id), coalesce(p_dom, false), coalesce(p_ha, false), coalesce(p_autre, false))
  on conflict (id) do nothing;
  return true;
end $$;
revoke all on function public.topo_add(uuid, uuid, text, text, text, timestamptz, uuid, boolean, boolean, boolean) from public;
grant execute on function public.topo_add(uuid, uuid, text, text, text, timestamptz, uuid, boolean, boolean, boolean) to anon, authenticated;

create or replace function public.topo_appel(p_appareil uuid, p_appel uuid, p_dom boolean, p_ha boolean, p_autre boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.topo_appels set dom = coalesce(p_dom, false), ha = coalesce(p_ha, false), autre = coalesce(p_autre, false)
   where appareil = p_appareil and appel = p_appel;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.topo_appel(uuid, uuid, boolean, boolean, boolean) from public;
grant execute on function public.topo_appel(uuid, uuid, boolean, boolean, boolean) to anon, authenticated;

drop function if exists public.topo_list(date, date);
create function public.topo_list(p_du date, p_au date)
returns table(id uuid, at timestamptz, jour date, agent text, categorie text, raison text, note text, appel uuid, dom boolean, ha boolean, autre boolean)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  return query
    select a.id, a.at, a.jour, a.agent, a.categorie, a.raison, a.note, coalesce(a.appel, a.id), a.dom, a.ha, a.autre from public.topo_appels a
     where a.jour between coalesce(p_du, current_date) and coalesce(p_au, current_date)
     order by a.at desc limit 50000;
end $$;
revoke all on function public.topo_list(date, date) from public;
revoke execute on function public.topo_list(date, date) from anon;
grant execute on function public.topo_list(date, date) to authenticated;
