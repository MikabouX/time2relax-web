-- 10 décembre 2026 : compte « cheffe » (e-mail + mot de passe Supabase Auth, créé par Michaël).
-- Donne accès à la page cheffe des sandwichs (/sandwichs-a1r7/chef/) et à Topo Admin en lecture
-- (pas de classement, pas de suppression). Les administrateurs T2R gardent tous les droits.
-- Le lien secret #k=CODE des sandwichs est abandonné au profit de ce compte.

create table if not exists public.t2r_roles (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('cheffe')),
  created_at timestamptz not null default now()
);
alter table public.t2r_roles enable row level security;
revoke all on public.t2r_roles from anon, authenticated;

-- 'admin', 'cheffe' ou null
create or replace function public.t2r_role()
returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then null
    when exists (select 1 from public.t2r_admins where user_id = auth.uid()) then 'admin'
    when exists (select 1 from public.t2r_roles where email = lower(coalesce(auth.jwt() ->> 'email', '')) and role = 'cheffe') then 'cheffe'
  end;
$$;
revoke all on function public.t2r_role() from public, anon;
grant execute on function public.t2r_role() to authenticated;

-- Topo Admin : lecture ouverte à la cheffe
create or replace function public.topo_list(p_du date, p_au date)
returns table(id uuid, at timestamptz, jour date, agent text, categorie text, raison text, note text, appel uuid, dom boolean, ha boolean, autre boolean, einv boolean)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if public.t2r_role() is null then raise exception 'réservé aux administrateurs'; end if;
  return query
    select a.id, a.at, a.jour, a.agent, a.categorie, a.raison, a.note, coalesce(a.appel, a.id), a.dom, a.ha, a.autre, a.einv from public.topo_appels a
     where a.jour between coalesce(p_du, current_date) and coalesce(p_au, current_date)
     order by a.at desc limit 50000;
end $$;

create or replace function public.topo_ref_admin()
returns table(raison text, n bigint, code text, dernier timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if public.t2r_role() is null then raise exception 'réservé aux administrateurs'; end if;
  return query
    with a as (select t.raison, count(*) n, max(t.at) d from public.topo_appels t group by t.raison)
    select coalesce(a.raison, m.raison), coalesce(a.n, 0), m.code, a.d
      from a full join public.topo_map m on m.raison = a.raison
     order by coalesce(a.n, 0) desc, 1;
end $$;

-- Sandwichs : fonctions cheffe sur compte (remplacent celles à code)
drop function if exists public.sw_chef(text, date);
drop function if exists public.sw_chef_modele(text, text, text, text, text);
drop function if exists public.sw_chef_envoye(text, date, boolean);
drop function if exists public.sw_chef_del(text, uuid);
drop function if exists public.sw_code_ok(text);
delete from public.sw_config where cle = 'code_chef';

create or replace function public.sw_chef(p_jour date default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare j date := coalesce(p_jour, public.sw_aujourdhui());
begin
  if public.t2r_role() is null then raise exception 'Ce compte n''a pas accès à la page cheffe.'; end if;
  return json_build_object(
    'jour', j,
    'envoye_at', (select envoye_at from public.sw_jours where jour = j),
    'commandes', coalesce((select json_agg(json_build_object('id', id, 'prenom', prenom, 'nom', nom, 'lignes', lignes,
        'total', total, 'remarque', remarque, 'updated_at', updated_at) order by lower(nom), lower(prenom))
        from public.sw_commandes where jour = j), '[]'),
    'config', (select json_object_agg(cle, valeur) from public.sw_config));
end $$;

create or replace function public.sw_chef_modele(p_dest text, p_cc text, p_objet text, p_corps text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if public.t2r_role() is null then raise exception 'Ce compte n''a pas accès à la page cheffe.'; end if;
  insert into public.sw_config(cle, valeur) values
    ('mail_dest', left(btrim(coalesce(p_dest, '')), 200)), ('mail_cc', left(btrim(coalesce(p_cc, '')), 300)),
    ('mail_objet', left(coalesce(p_objet, ''), 200)), ('mail_corps', left(coalesce(p_corps, ''), 4000)),
    ('mail_modifie', '1')
  on conflict (cle) do update set valeur = excluded.valeur;
  return true;
end $$;

create or replace function public.sw_chef_envoye(p_jour date, p_envoye boolean)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz := case when p_envoye then now() end;
begin
  if public.t2r_role() is null then raise exception 'Ce compte n''a pas accès à la page cheffe.'; end if;
  insert into public.sw_jours(jour, envoye_at) values (coalesce(p_jour, public.sw_aujourdhui()), t)
  on conflict (jour) do update set envoye_at = excluded.envoye_at;
  return t;
end $$;

create or replace function public.sw_chef_del(p_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if public.t2r_role() is null then raise exception 'Ce compte n''a pas accès à la page cheffe.'; end if;
  delete from public.sw_commandes where id = p_id;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.sw_chef(date) from public, anon;
revoke all on function public.sw_chef_modele(text, text, text, text) from public, anon;
revoke all on function public.sw_chef_envoye(date, boolean) from public, anon;
revoke all on function public.sw_chef_del(uuid) from public, anon;
grant execute on function public.sw_chef(date) to authenticated;
grant execute on function public.sw_chef_modele(text, text, text, text) to authenticated;
grant execute on function public.sw_chef_envoye(date, boolean) to authenticated;
grant execute on function public.sw_chef_del(uuid) to authenticated;

-- Ajouter la cheffe (après création de son compte dans Supabase → Authentication → Users) :
-- insert into public.t2r_roles(email, role) values ('prenom.nom@exemple.be', 'cheffe');
