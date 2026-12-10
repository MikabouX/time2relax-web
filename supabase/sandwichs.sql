-- Sandwichs (time2relax.app/sandwichs-a1r7/) : commande groupée chez Airport One (Jumet).
-- Les collègues commandent sur la page ; la cheffe voit tout sur /sandwichs-a1r7/chef/ (compte : acces_cheffe.sql),
-- envoie le mail récapitulatif et verrouille la journée. Données : prénom, nom, commande.
-- Gardé 60 jours (purge chaque nuit). Appliqué sur Supabase le 10 décembre 2026 (migration « sandwichs »).

create table if not exists public.sw_commandes (
  id uuid primary key,                       -- créé par la page (une commande par navigateur et par jour)
  jour date not null,                        -- jour à Bruxelles
  appareil uuid not null,                    -- identifiant secret du navigateur (jamais renvoyé)
  prenom text not null check (char_length(prenom) between 1 and 40),
  nom text not null default '' check (char_length(nom) <= 60),
  lignes jsonb not null default '[]',        -- [{t: texte lisible, q: quantité, p: prix unitaire}]
  total numeric(8,2) not null default 0,
  remarque text not null default '' check (char_length(remarque) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sw_commandes_jour on public.sw_commandes (jour);
alter table public.sw_commandes enable row level security;
revoke all on public.sw_commandes from anon, authenticated;

create table if not exists public.sw_jours (
  jour date primary key,
  envoye_at timestamptz                      -- non nul = mail envoyé, commandes verrouillées
);
alter table public.sw_jours enable row level security;
revoke all on public.sw_jours from anon, authenticated;

create table if not exists public.sw_config (
  cle text primary key,
  valeur text not null default ''
);
alter table public.sw_config enable row level security;
revoke all on public.sw_config from anon, authenticated;

insert into public.sw_config(cle, valeur) values
  ('code_chef', ''),                -- vide = page cheffe fermée ; le vrai code est posé à part (dépôt public)
  ('mail_dest', 'info@airportone.be'),
  ('mail_cc', ''),
  ('mail_objet', 'Commande sandwichs – {date}'),
  ('mail_corps', E'Bonjour,\n\nVoici notre commande pour aujourd''hui ({date}), à livrer à :\n[nom de la société – adresse de livraison]\n\n{commandes}\n\n{nombre} commande(s) – total estimé : {total} €\n\nMerci beaucoup et bonne journée,\n[ton prénom]'),
  ('mail_modifie', '0')
on conflict (cle) do nothing;

create or replace function public.sw_aujourdhui() returns date language sql stable as $$
  select (now() at time zone 'Europe/Brussels')::date;
$$;

-- Collègue : état du jour (commande envoyée ? combien de commandes ?)
create or replace function public.sw_etat()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'jour', public.sw_aujourdhui(),
    'envoye_at', (select envoye_at from public.sw_jours where jour = public.sw_aujourdhui()),
    'nombre', (select count(*) from public.sw_commandes where jour = public.sw_aujourdhui()));
$$;

-- Collègue : ma commande du jour
create or replace function public.sw_ma_commande(p_appareil uuid)
returns json language sql stable security definer set search_path = public as $$
  select row_to_json(c) from (
    select id, prenom, nom, lignes, total, remarque, updated_at from public.sw_commandes
     where appareil = p_appareil and jour = public.sw_aujourdhui()
     order by updated_at desc limit 1) c;
$$;

-- Collègue : enregistrer / modifier sa commande (refusé si la cheffe a déjà envoyé le mail)
create or replace function public.sw_commander(p_id uuid, p_appareil uuid, p_prenom text, p_nom text,
  p_lignes jsonb, p_total numeric, p_remarque text)
returns json language plpgsql security definer set search_path = public as $$
declare j date := public.sw_aujourdhui(); pr text := left(btrim(coalesce(p_prenom, '')), 40);
begin
  if p_id is null or p_appareil is null or pr = '' then raise exception 'prénom manquant'; end if;
  if jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) = 0 then raise exception 'commande vide'; end if;
  if jsonb_array_length(p_lignes) > 30 or octet_length(p_lignes::text) > 8000 then raise exception 'commande trop longue'; end if;
  if exists (select 1 from public.sw_jours where jour = j and envoye_at is not null) then
    raise exception 'La commande du jour est déjà partie chez la sandwicherie.';
  end if;
  if (select count(*) from public.sw_commandes where jour = j) >= 200 then raise exception 'trop de commandes aujourd''hui'; end if;
  insert into public.sw_commandes(id, jour, appareil, prenom, nom, lignes, total, remarque)
  values (p_id, j, p_appareil, pr, left(btrim(coalesce(p_nom, '')), 60), p_lignes,
          least(greatest(coalesce(p_total, 0), 0), 999), left(btrim(coalesce(p_remarque, '')), 300))
  on conflict (id) do update set prenom = excluded.prenom, nom = excluded.nom, lignes = excluded.lignes,
     total = excluded.total, remarque = excluded.remarque, updated_at = now()
   where sw_commandes.appareil = p_appareil and sw_commandes.jour = j;
  return public.sw_etat();
end $$;

-- Collègue : annuler sa commande
create or replace function public.sw_annuler(p_id uuid, p_appareil uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if exists (select 1 from public.sw_jours where jour = public.sw_aujourdhui() and envoye_at is not null) then
    raise exception 'La commande du jour est déjà partie chez la sandwicherie.';
  end if;
  delete from public.sw_commandes where id = p_id and appareil = p_appareil;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.sw_code_ok(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_code, '') <> '' and exists (select 1 from public.sw_config where cle = 'code_chef' and valeur = p_code);
$$;

-- Cheffe : commandes, modèle de mail et état d'un jour
create or replace function public.sw_chef(p_code text, p_jour date default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare j date := coalesce(p_jour, public.sw_aujourdhui());
begin
  if not public.sw_code_ok(p_code) then raise exception 'lien de la cheffe invalide'; end if;
  return json_build_object(
    'jour', j,
    'envoye_at', (select envoye_at from public.sw_jours where jour = j),
    'commandes', coalesce((select json_agg(json_build_object('id', id, 'prenom', prenom, 'nom', nom, 'lignes', lignes,
        'total', total, 'remarque', remarque, 'updated_at', updated_at) order by lower(nom), lower(prenom))
        from public.sw_commandes where jour = j), '[]'),
    'config', (select json_object_agg(cle, valeur) from public.sw_config where cle <> 'code_chef'));
end $$;

-- Cheffe : enregistrer le modèle de mail (gardé pour les fois suivantes)
create or replace function public.sw_chef_modele(p_code text, p_dest text, p_cc text, p_objet text, p_corps text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.sw_code_ok(p_code) then raise exception 'lien de la cheffe invalide'; end if;
  insert into public.sw_config(cle, valeur) values
    ('mail_dest', left(btrim(coalesce(p_dest, '')), 200)), ('mail_cc', left(btrim(coalesce(p_cc, '')), 300)),
    ('mail_objet', left(coalesce(p_objet, ''), 200)), ('mail_corps', left(coalesce(p_corps, ''), 4000)),
    ('mail_modifie', '1')
  on conflict (cle) do update set valeur = excluded.valeur;
  return true;
end $$;

-- Cheffe : marquer le jour comme envoyé (verrouille) ou le rouvrir
create or replace function public.sw_chef_envoye(p_code text, p_jour date, p_envoye boolean)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz := case when p_envoye then now() end;
begin
  if not public.sw_code_ok(p_code) then raise exception 'lien de la cheffe invalide'; end if;
  insert into public.sw_jours(jour, envoye_at) values (coalesce(p_jour, public.sw_aujourdhui()), t)
  on conflict (jour) do update set envoye_at = excluded.envoye_at;
  return t;
end $$;

-- Cheffe : retirer une commande
create or replace function public.sw_chef_del(p_code text, p_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.sw_code_ok(p_code) then raise exception 'lien de la cheffe invalide'; end if;
  delete from public.sw_commandes where id = p_id;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.sw_purge()
returns void language sql security definer set search_path = public as $$
  delete from public.sw_commandes where jour < public.sw_aujourdhui() - 60;
  delete from public.sw_jours where jour < public.sw_aujourdhui() - 60;
$$;

revoke all on function public.sw_etat() from public;
revoke all on function public.sw_ma_commande(uuid) from public;
revoke all on function public.sw_commander(uuid, uuid, text, text, jsonb, numeric, text) from public;
revoke all on function public.sw_annuler(uuid, uuid) from public;
revoke all on function public.sw_code_ok(text) from public, anon, authenticated;
revoke all on function public.sw_chef(text, date) from public;
revoke all on function public.sw_chef_modele(text, text, text, text, text) from public;
revoke all on function public.sw_chef_envoye(text, date, boolean) from public;
revoke all on function public.sw_chef_del(text, uuid) from public;
revoke all on function public.sw_purge() from public, anon, authenticated;
grant execute on function public.sw_etat() to anon, authenticated;
grant execute on function public.sw_ma_commande(uuid) to anon, authenticated;
grant execute on function public.sw_commander(uuid, uuid, text, text, jsonb, numeric, text) to anon, authenticated;
grant execute on function public.sw_annuler(uuid, uuid) to anon, authenticated;
grant execute on function public.sw_chef(text, date) to anon, authenticated;
grant execute on function public.sw_chef_modele(text, text, text, text, text) to anon, authenticated;
grant execute on function public.sw_chef_envoye(text, date, boolean) to anon, authenticated;
grant execute on function public.sw_chef_del(text, uuid) to anon, authenticated;

select cron.schedule('sandwichs-purge-60-jours', '37 3 * * *', 'select public.sw_purge()');
