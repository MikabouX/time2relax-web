-- 30 décembre 2026 : mois du relevé annuel des compteurs par code postal (Topo, à droite du bouton GRD).
-- conso_releve = calendrier officiel (Sibelga) ; conso_releve_vote = réponses des conseillers, une par poste et par code postal, modifiable.
-- 5 postes d'accord sur le même mois : le mois est validé et ne change plus.
create table public.conso_releve (
  code integer not null, mois smallint not null check (mois between 1 and 12), partie text not null default '',
  primary key (code, mois)
);
create table public.conso_releve_vote (
  code integer not null, appareil uuid not null, mois smallint not null check (mois between 1 and 12), maj timestamptz not null default now(),
  primary key (code, appareil)
);
alter table public.conso_releve enable row level security;
alter table public.conso_releve_vote enable row level security;
revoke all on public.conso_releve, public.conso_releve_vote from anon, authenticated;

insert into public.conso_releve(code, mois, partie) values
 (1000,2,'Bruxelles centre'),(1000,4,'quartier Ambiorix'),(1020,10,''),(1030,5,'partie 1'),(1030,7,'partie 2'),(1040,8,''),(1050,9,''),
 (1060,12,''),(1070,1,'partie 1'),(1070,10,'partie 2'),(1080,3,'partie 1'),(1080,7,'partie 2'),(1080,8,'partie 3'),(1081,4,''),(1082,3,''),
 (1083,6,''),(1090,4,''),(1120,10,''),(1130,10,''),(1140,3,''),(1150,6,''),(1160,3,''),(1170,5,''),(1180,11,''),(1190,1,''),(1200,6,''),(1210,2,'');

-- {off: [{m, p}], valide: mois|null, votes: [{m, n}] (le plus confirmé d'abord), moi: mois|null}
create function public.conso_releve_get(p_code integer, p_appareil uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with v as (select mois, count(*)::int n from public.conso_releve_vote where code = p_code group by mois)
  select jsonb_build_object(
    'off', coalesce((select jsonb_agg(jsonb_build_object('m', mois, 'p', partie) order by mois) from public.conso_releve where code = p_code), '[]'::jsonb),
    'valide', (select mois from v where n >= 5 order by n desc, mois limit 1),
    'votes', coalesce((select jsonb_agg(jsonb_build_object('m', mois, 'n', n) order by n desc, mois) from v), '[]'::jsonb),
    'moi', (select mois from public.conso_releve_vote where code = p_code and appareil = p_appareil));
$$;

-- Réponse de ce poste (p_mois null = la retirer). Déjà officiel ou validé : rien ne change, l'état actuel est renvoyé.
create function public.conso_releve_set(p_code integer, p_mois integer, p_appareil uuid, p_jeton text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e jsonb;
begin
  if public.acces_etat(p_jeton) = 'non' then raise exception 'accès refusé'; end if;
  if p_appareil is null or (p_mois is not null and p_mois not between 1 and 12) then raise exception 'données invalides'; end if;
  if not exists (select 1 from public.conso_cp_nom where code = p_code) then raise exception 'code postal inconnu'; end if;
  perform pg_advisory_xact_lock(74201, p_code);
  e := public.conso_releve_get(p_code, p_appareil);
  if jsonb_array_length(e->'off') > 0 or e->>'valide' is not null then return e; end if;
  if p_mois is null then
    delete from public.conso_releve_vote where code = p_code and appareil = p_appareil;
  else
    if (select count(*) from public.conso_releve_vote where appareil = p_appareil and maj > now() - interval '1 hour') >= 100 then
      raise exception 'trop d''envois, réessaie plus tard'; end if;
    insert into public.conso_releve_vote(code, appareil, mois) values (p_code, p_appareil, p_mois)
    on conflict (code, appareil) do update set mois = excluded.mois, maj = now();
  end if;
  return public.conso_releve_get(p_code, p_appareil);
end $$;
revoke all on function public.conso_releve_get(integer, uuid), public.conso_releve_set(integer, integer, uuid, text) from public;
grant execute on function public.conso_releve_get(integer, uuid), public.conso_releve_set(integer, integer, uuid, text) to anon, authenticated;
