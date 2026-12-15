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
-- 7 décembre 2026 : classement officiel des raisons d'appel (catégories / sous-catégories du programme, numérotées)
create table if not exists public.topo_codes (
  code text primary key,          -- « 5.1 »
  cat smallint not null, sub smallint not null,
  cat_nom text not null, libelle text not null
);
alter table public.topo_codes enable row level security;
revoke all on public.topo_codes from anon, authenticated;

create table if not exists public.topo_map (
  raison text primary key check (char_length(raison) between 1 and 80),
  code text not null,             -- un code de topo_codes, '0' = raison masquée, '=Nom' = ancien nom de « Nom »
  updated_at timestamptz not null default now()
);
alter table public.topo_map enable row level security;
revoke all on public.topo_map from anon, authenticated;

insert into public.topo_codes(code, cat, sub, cat_nom, libelle) values
('1.1',1,1,'Informations générales','Info sur les règles du marché'),
('1.2',1,2,'Informations générales','Engie/Energie dans l''actualité'),
('1.3',1,3,'Informations générales','Autre question générale'),
('2.1',2,1,'Ma situation de vie','Info sur mon déménagement'),
('2.2',2,2,'Ma situation de vie','Info en tant que bailleur'),
('2.3',2,3,'Ma situation de vie','Info décès/divorce'),
('2.4',2,4,'Ma situation de vie','Info tarif social'),
('2.5',2,5,'Ma situation de vie','Info sur un autre event (naissance, starter, …)'),
('3.1',3,1,'Intéressé dans un contrat','Info sur un contrat d''énergie'),
('3.2',3,2,'Intéressé dans un contrat','Info sur un produit smart (p.e. SmartApp)'),
('3.3',3,3,'Intéressé dans un contrat','Info sur un produit home'),
('3.4',3,4,'Intéressé dans un contrat','Info sur un produit d''investissement (p.e. panneaux solaires)'),
('3.5',3,5,'Intéressé dans un contrat','Info sur un autre type de produit/contrat'),
('4.1',4,1,'Mon contrat d''énergie/achat','Info sur mon achat'),
('4.2',4,2,'Mon contrat d''énergie/achat','Info sur mon contrat actuel'),
('4.3',4,3,'Mon contrat d''énergie/achat','Info sur l''annulation de mon contrat'),
('4.4',4,4,'Mon contrat d''énergie/achat','Autre information sur mon contrat/mon achat'),
('4.5',4,5,'Mon contrat d''énergie/achat','Campaign Up For Free'),
('5.1',5,1,'Ma facture d''énergie','Info sur le calcul de ma facture d''énergie'),
('5.2',5,2,'Ma facture d''énergie','Info sur la facturation de mes produits & services'),
('5.3',5,3,'Ma facture d''énergie','Info sur la rectification effectuée'),
('5.4',5,4,'Ma facture d''énergie','Info sur la rectification demandée'),
('5.5',5,5,'Ma facture d''énergie','Info sur mon forfait intermédiaire'),
('5.6',5,6,'Ma facture d''énergie','Info sur ma prochaine facture'),
('5.7',5,7,'Ma facture d''énergie','Autre information sur ma facture'),
('5.8',5,8,'Ma facture d''énergie','Info nouveau format facture 2 pager'),
('6.1',6,1,'Mes paiements','Info sur mon solde'),
('6.2',6,2,'Mes paiements','Info sur les modalités de paiement'),
('6.3',6,3,'Mes paiements','Info sur les frais facturés'),
('6.4',6,4,'Mes paiements','Info sur un plan de paiement'),
('6.5',6,5,'Mes paiements','Info sur le mode de paiement'),
('6.6',6,6,'Mes paiements','Info sur un remboursement'),
('6.7',6,7,'Mes paiements','Info sur un drop/BM/CB'),
('6.8',6,8,'Mes paiements','Autre information sur mes paiements'),
('7.1',7,1,'Mon produit ou service','Info sur mon Home Maintenance'),
('7.2',7,2,'Mon produit ou service','Info sur mon Home Assistance / Home Repair'),
('7.3',7,3,'Mon produit ou service','Autre question sur mon produit ou service'),
('7.4',7,4,'Mon produit ou service','Info sur Heating Repair'),
('7.5',7,5,'Mon produit ou service','Info sur Heating Replacement'),
('7.6',7,6,'Mon produit ou service','Info sur PV'),
('7.7',7,7,'Mon produit ou service','Info sur Insulation'),
('7.8',7,8,'Mon produit ou service','TVA Home Maintenance'),
('8.1',8,1,'Site web','Info sur le site web'),
('9.1',9,1,'Autre question','Question sur un autre sujet'),
('10.1',10,1,'Detractor','Detractor attitude général'),
('10.2',10,2,'Detractor','Detractor mauvaise manipulation pendant le remissage de l''enquête'),
('10.3',10,3,'Detractor','Detractor business rules'),
('10.4',10,4,'Detractor','Detractor injoignable')
on conflict (code) do nothing;

-- Classement de départ (proposé par Claude, à corriger dans Topo Admin)
insert into public.topo_map(raison, code) values
('Transfert GRD - Question','1.1'),('Info contact','1.3'),
('Move out','2.1'),('Déménagement','2.1'),('Déménagement (Move In / Move Out)','2.1'),('Take over','2.1'),('New opening','2.1'),('titulaire non present','2.1'),('Changement d''adresse par la commune','2.1'),
('Info Tarif Social','2.4'),('Appel CPAS','2.4'),
('Demande Flextime','3.1'),('Demande contrat HM mais plus dispo','3.3'),('Info Boxxx','3.3'),
('Contrat / tarif','4.2'),('Info Contrat / tarif','4.2'),('Variable vers fixe','4.2'),('PRO -> PRIV','4.2'),('Seal off','4.2'),('Mauvaise inscription','4.2'),('Mauvais scénario via web','4.2'),('Demande meilleur tarif Fixe que proposition','4.2'),('Info Demande de garantie','4.2'),
('Rétractation','4.3'),('Annulation loss','4.3'),('Annulation draft','4.3'),('SSL - demande de bloquer concurent','4.3'),('Tranfert Rétention POK','4.3'),
('Master Data','4.4'),
('Info facture','5.1'),('Facture','5.1'),('Contestation Facture','5.1'),('Facture inattendue','5.1'),('Simulation','5.1'),
('Rectif explications','5.3'),('Relevé d''index','5.4'),
('Acompte','5.5'),('BBP Adaptation','5.5'),('BBP Nouvelle Proposition','5.5'),('PI attendue','5.5'),('Index pour PI','5.5'),
('Facture en retard','5.6'),('Duplicata','5.7'),('UCMC','5.7'),('LRAB Transfert','5.7'),
('Info solde','6.1'),('Etat des comptes','6.1'),('Recherche de paiement','6.1'),
('Info modalités de paiement','6.2'),('Délais demandé','6.2'),('Plan de paiement','6.4'),('Domiciliation','6.5'),('Drop','6.7'),
('Plainte HM','7.1'),('Changement date préférée HM','7.1'),('Demande document entretien','7.1'),('HM Contrat','7.1'),
('Demande Assistance','7.2'),('Demande Assistance HA','7.2'),('HA Demande intervention','7.2'),
('Heating Repair','7.4'),('Info PV','7.6'),
('Espace client','8.1'),('Application','8.1'),('Réclamation','9.1')
on conflict (raison) do nothing;

-- Page Topo (anonyme) : codes + classement
create or replace function public.topo_ref_get()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'codes', coalesce((select jsonb_agg(jsonb_build_array(code, cat, sub, cat_nom, libelle) order by cat, sub) from public.topo_codes), '[]'),
    'map', coalesce((select jsonb_object_agg(raison, code) from public.topo_map), '{}'));
$$;
revoke all on function public.topo_ref_get() from public;
grant execute on function public.topo_ref_get() to anon, authenticated;

-- Admin : toutes les raisons connues (encodées ou classées) avec leur nombre et leur code
create or replace function public.topo_ref_admin()
returns table(raison text, n bigint, code text, dernier timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  return query
    with a as (select t.raison, count(*) n, max(t.at) d from public.topo_appels t group by t.raison)
    select coalesce(a.raison, m.raison), coalesce(a.n, 0), m.code, a.d
      from a full join public.topo_map m on m.raison = a.raison
     order by coalesce(a.n, 0) desc, 1;
end $$;
revoke all on function public.topo_ref_admin() from public, anon;
grant execute on function public.topo_ref_admin() to authenticated;

-- Admin : classer (code), masquer ('0') ou déclasser (null) une raison ; renommer en option
create or replace function public.topo_map_set(p_raison text, p_code text, p_nouveau text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare r text := left(btrim(coalesce(p_raison, '')), 80); nv text := left(btrim(coalesce(p_nouveau, '')), 80);
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if r = '' then raise exception 'raison vide'; end if;
  if p_code is not null and p_code <> '0' and left(p_code, 1) <> '=' and not exists (select 1 from public.topo_codes where code = p_code) then raise exception 'code inconnu'; end if;
  if nv <> '' and nv <> r then
    update public.topo_appels set raison = nv where raison = r;
    update public.topo_map set code = '=' || nv where code = '=' || r;   -- anciens alias suivent
    insert into public.topo_map(raison, code) values (r, '=' || nv) on conflict (raison) do update set code = excluded.code, updated_at = now();
    r := nv;
  end if;
  if p_code is null then delete from public.topo_map where raison = r;
  else insert into public.topo_map(raison, code) values (r, p_code) on conflict (raison) do update set code = excluded.code, updated_at = now();
  end if;
  return true;
end $$;
revoke all on function public.topo_map_set(text, text, text) from public, anon;
grant execute on function public.topo_map_set(text, text, text) to authenticated;


-- 7 décembre 2026 : case « e-invoice » (colonne einv ; p_einv ajouté à topo_add et topo_appel ; einv renvoyé par topo_list).
-- Appliqué sur Supabase (migration « topo_einvoice ») : mêmes fonctions que ci-dessus avec ce paramètre / cette colonne en plus.
alter table public.topo_appels add column if not exists einv boolean not null default false;

-- ===== Code 0 « Hors scope » (migration topo_code_0_hors_scope, 11 décembre 2026) =====
-- topo_codes ('0', 0, 0, 'Hors scope', 'Question hors scope') ; topo_map « Question hors scope » -> '0'.
-- La marque « masquée » de topo_map passe de '0' à 'x' (topo_map_set accepte 'x' sans code existant).


-- ===== 15 décembre 2026 : ventes Dom / HA du jour (cases Dom et HA de l'appel, compteur « vendu(s) ») =====
-- Une ligne par appel (appareil + appel) ; aucune donnée client. Gardé 6 mois. Lu par Topo Admin.
create table if not exists public.topo_ventes (
  appareil uuid not null,
  appel uuid not null,
  jour date not null,                       -- jour à Bruxelles (calculé par le serveur)
  at timestamptz not null default now(),
  agent text not null default '' check (char_length(agent) <= 60),
  dom integer not null default 0 check (dom between 0 and 20),
  ha integer not null default 0 check (ha between 0 and 20),
  primary key (appareil, appel)
);
create index if not exists topo_ventes_jour on public.topo_ventes (jour);
alter table public.topo_ventes enable row level security;
revoke all on public.topo_ventes from anon, authenticated;

-- Page web (anonyme) : fixe le nombre de ventes d'un appel ; 0 et 0 = ligne supprimée. Purge 6 mois au passage.
create or replace function public.topo_vente(p_appareil uuid, p_appel uuid, p_agent text, p_dom integer, p_ha integer)
returns void language plpgsql security definer set search_path = public as $$
declare
  d integer := greatest(0, least(20, coalesce(p_dom, 0)));
  h integer := greatest(0, least(20, coalesce(p_ha, 0)));
begin
  if d = 0 and h = 0 then
    delete from public.topo_ventes where appareil = p_appareil and appel = p_appel;
    return;
  end if;
  insert into public.topo_ventes(appareil, appel, jour, at, agent, dom, ha)
  values (p_appareil, p_appel, (now() at time zone 'Europe/Brussels')::date, now(), left(coalesce(p_agent, ''), 60), d, h)
  on conflict (appareil, appel) do update set agent = excluded.agent, dom = excluded.dom, ha = excluded.ha;
  delete from public.topo_ventes where jour < (now() at time zone 'Europe/Brussels')::date - interval '6 months';
end $$;

create or replace function public.topo_ventes_effacer(p_appareil uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.topo_ventes where appareil = p_appareil;
  get diagnostics n = row_count;
  return n;
end $$;

-- Admin : ventes entre deux jours (inclus)
create or replace function public.topo_ventes_list(p_du date, p_au date)
returns table(appel uuid, at timestamptz, jour date, agent text, dom integer, ha integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.t2r_is_admin() then raise exception 'réservé aux administrateurs'; end if;
  return query
    select v.appel, v.at, v.jour, v.agent, v.dom, v.ha from public.topo_ventes v
     where v.jour between coalesce(p_du, current_date) and coalesce(p_au, current_date)
     order by v.at desc limit 50000;
end $$;

revoke all on function public.topo_vente(uuid, uuid, text, integer, integer) from public;
revoke all on function public.topo_ventes_effacer(uuid) from public;
revoke all on function public.topo_ventes_list(date, date) from public, anon;
grant execute on function public.topo_vente(uuid, uuid, text, integer, integer) to anon, authenticated;
grant execute on function public.topo_ventes_effacer(uuid) to anon, authenticated;
grant execute on function public.topo_ventes_list(date, date) to authenticated;
