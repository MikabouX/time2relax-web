-- 10 décembre 2026 : jours de commande choisis par la cheffe/l'admin (lundi → vendredi ; samedi et dimanche
-- toujours fermés). Hors de ces jours : pas de commande possible et pas de rappel de 9 h.

insert into public.sw_config(cle, valeur) values ('jours_ouverts', '1,2,3,4,5') on conflict (cle) do nothing;

create or replace function public.sw_jours_ouverts()
returns smallint[] language sql stable security definer set search_path = public as $$
  select coalesce(array(select x::smallint from unnest(string_to_array(
    (select valeur from public.sw_config where cle = 'jours_ouverts'), ',')) x where x ~ '^[1-5]$' order by 1), '{}');
$$;

create or replace function public.sw_ouvert(p_jour date)
returns boolean language sql stable security definer set search_path = public as $$
  select extract(isodow from p_jour)::smallint = any(public.sw_jours_ouverts());
$$;

create or replace function public.sw_etat()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'jour', public.sw_aujourdhui(),
    'ouvert', public.sw_ouvert(public.sw_aujourdhui()),
    'jours', public.sw_jours_ouverts(),
    'envoye_at', (select envoye_at from public.sw_jours where jour = public.sw_aujourdhui()),
    'nombre', (select count(*) from public.sw_commandes where jour = public.sw_aujourdhui()));
$$;

create or replace function public.sw_commander(p_id uuid, p_appareil uuid, p_prenom text, p_nom text,
  p_lignes jsonb, p_total numeric, p_remarque text)
returns json language plpgsql security definer set search_path = public as $$
declare j date := public.sw_aujourdhui(); pr text := left(btrim(coalesce(p_prenom, '')), 40);
begin
  if p_id is null or p_appareil is null or pr = '' then raise exception 'prénom manquant'; end if;
  if not public.sw_ouvert(j) then raise exception 'Pas de commande de sandwichs aujourd''hui.'; end if;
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

create or replace function public.sw_rappel_cibles()
returns table(endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select r.endpoint, r.p256dh, r.auth from public.sw_rappels r
   where public.sw_ouvert(public.sw_aujourdhui())
     and extract(isodow from public.sw_aujourdhui())::smallint = any(r.jours)
     and r.dernier_envoi is distinct from public.sw_aujourdhui()
     and not exists (select 1 from public.sw_jours d where d.jour = public.sw_aujourdhui() and d.envoye_at is not null)
     and not exists (select 1 from public.sw_commandes c where c.appareil = r.appareil and c.jour = public.sw_aujourdhui());
$$;

-- Cheffe / admin : choisir les jours ouverts (1 = lundi … 5 = vendredi)
create or replace function public.sw_chef_jours(p_jours smallint[])
returns smallint[] language plpgsql security definer set search_path = public as $$
declare j smallint[] := array(select distinct x from unnest(coalesce(p_jours, '{}')) x where x between 1 and 5 order by 1);
begin
  if public.t2r_role() is null then raise exception 'Ce compte n''a pas accès à la page cheffe.'; end if;
  insert into public.sw_config(cle, valeur) values ('jours_ouverts', array_to_string(j, ','))
  on conflict (cle) do update set valeur = excluded.valeur;
  return j;
end $$;

revoke all on function public.sw_jours_ouverts() from public, anon, authenticated;
revoke all on function public.sw_ouvert(date) from public, anon, authenticated;
revoke all on function public.sw_chef_jours(smallint[]) from public, anon;
grant execute on function public.sw_chef_jours(smallint[]) to authenticated;
