-- Topo : IA autonome (22 décembre 2026).
-- Chaque exemple a un compteur de bonnes / mauvaises suggestions. Quand une suggestion venant d'un exemple est gardée
-- dans l'appel, il gagne un point ; quand elle est ignorée, il en perd un. Un exemple avec 3 mauvais de plus que de bons
-- n'est plus utilisé (il reste en base, rien n'est effacé à la main). Les votes ne contiennent aucun texte.
alter table public.topo_ia_ex add column if not exists bons integer not null default 0;
alter table public.topo_ia_ex add column if not exists mauvais integer not null default 0;

drop function if exists public.topo_ia_list();
create function public.topo_ia_list() returns table(id uuid, phrase text, raison text, bons integer, mauvais integer)
language sql stable security definer set search_path = public as $$
  select id, phrase, raison, bons, mauvais from public.topo_ia_ex where mauvais < bons + 3 order by cree desc limit 2000;
$$;

-- doublon exact (même phrase, même raison) : pas de nouvelle ligne
create or replace function public.topo_ia_add(p_code text, p_phrase text, p_raison text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.topo_ia_ok(p_code) then raise exception 'code incorrect'; end if;
  select id into v from public.topo_ia_ex where lower(phrase) = lower(left(trim(p_phrase),300)) and raison = left(trim(p_raison),120) limit 1;
  if v is not null then return v; end if;
  insert into public.topo_ia_ex(phrase, raison) values (left(trim(p_phrase),300), left(trim(p_raison),120)) returning id into v;
  return v;
end $$;

-- vote de n'importe quel poste (5 exemples maximum par appel, compteurs seulement)
create or replace function public.topo_ia_vote(p_ids uuid[], p_bon boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_ids is null or array_length(p_ids, 1) > 5 then return 0; end if;
  if p_bon then update public.topo_ia_ex set bons = least(bons + 1, 1000) where id = any(p_ids);
  else update public.topo_ia_ex set mauvais = least(mauvais + 1, 1000) where id = any(p_ids); end if;
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.topo_ia_list(), public.topo_ia_vote(uuid[], boolean) from public;
grant execute on function public.topo_ia_list(), public.topo_ia_add(text,text,text), public.topo_ia_vote(uuid[], boolean) to anon, authenticated;
