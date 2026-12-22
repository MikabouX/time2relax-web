-- Boîte de dépôt privée (22 décembre 2026) : petits textes que Michaël envoie depuis la page Vianeo pour les retrouver ailleurs.
-- Pas de donnée client. Écriture, lecture et suppression avec le code contributeur (empreinte dans topo_ia_cfg). Effacé après 30 jours.
create table if not exists public.depot (
  id uuid primary key default gen_random_uuid(),
  texte text not null check (char_length(texte) between 1 and 5000),
  cree timestamptz not null default now()
);
alter table public.depot enable row level security;
revoke all on public.depot from anon, authenticated;

create or replace function public.depot_add(p_code text, p_texte text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.topo_ia_ok(p_code) then raise exception 'code incorrect'; end if;
  if char_length(trim(coalesce(p_texte,''))) not between 1 and 5000 then raise exception 'texte vide ou trop long (5000 caractères maximum)'; end if;
  if (select count(*) from public.depot) >= 200 then raise exception 'boîte pleine : supprime des textes'; end if;
  insert into public.depot(texte) values (trim(p_texte)) returning id into v;
  return v;
end $$;
create or replace function public.depot_list(p_code text) returns table(id uuid, texte text, cree timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.topo_ia_ok(p_code) then raise exception 'code incorrect'; end if;
  return query select d.id, d.texte, d.cree from public.depot d order by d.cree desc limit 200;
end $$;
create or replace function public.depot_del(p_code text, p_id uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.topo_ia_ok(p_code) then raise exception 'code incorrect'; end if;
  delete from public.depot where id = p_id; get diagnostics n = row_count; return n;
end $$;
create or replace function public.depot_purge() returns void
language sql security definer set search_path = public as $$
  delete from public.depot where cree < now() - interval '30 days';
$$;
revoke all on function public.depot_add(text,text), public.depot_list(text), public.depot_del(text,uuid) from public;
grant execute on function public.depot_add(text,text), public.depot_list(text), public.depot_del(text,uuid) to anon, authenticated;
revoke all on function public.depot_purge() from public, anon, authenticated;
select cron.schedule('depot-purge-30-jours', '37 3 * * *', 'select public.depot_purge()');
