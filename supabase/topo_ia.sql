-- Topo : mémoire de l'IA des suggestions de raisons (21 décembre 2026).
-- Exemples = phrases de note SANS donnée client + raison retenue, ajoutés uniquement par le contributeur (code secret, seul son empreinte est ici).
-- Lecture ouverte à tous les postes (pour comparer leur note aux exemples dans le navigateur) ; écriture/suppression avec le code.
create table if not exists public.topo_ia_ex (
  id uuid primary key default gen_random_uuid(),
  phrase text not null check (char_length(phrase) between 3 and 300),
  raison text not null check (char_length(raison) between 2 and 120),
  cree timestamptz not null default now()
);
alter table public.topo_ia_ex enable row level security;
revoke all on public.topo_ia_ex from anon, authenticated;
create table if not exists public.topo_ia_cfg (hash text primary key);
alter table public.topo_ia_cfg enable row level security;
revoke all on public.topo_ia_cfg from anon, authenticated;
insert into public.topo_ia_cfg(hash) values ('275d54decafa738c9eaf73507ba01c132f30782d7d932c6fe9aae6c3b3aaf50b') on conflict do nothing;

create or replace function public.topo_ia_ok(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.topo_ia_cfg where hash = encode(sha256(convert_to(coalesce(p_code,''),'UTF8')),'hex'));
$$;
create or replace function public.topo_ia_list() returns table(id uuid, phrase text, raison text)
language sql stable security definer set search_path = public as $$
  select id, phrase, raison from public.topo_ia_ex order by cree desc limit 2000;
$$;
create or replace function public.topo_ia_add(p_code text, p_phrase text, p_raison text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.topo_ia_ok(p_code) then raise exception 'code incorrect'; end if;
  insert into public.topo_ia_ex(phrase, raison) values (left(trim(p_phrase),300), left(trim(p_raison),120)) returning id into v;
  return v;
end $$;
create or replace function public.topo_ia_del(p_code text, p_ids uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.topo_ia_ok(p_code) then raise exception 'code incorrect'; end if;
  delete from public.topo_ia_ex where id = any(p_ids); get diagnostics n = row_count; return n;
end $$;
revoke all on function public.topo_ia_ok(text), public.topo_ia_list(), public.topo_ia_add(text,text,text), public.topo_ia_del(text,uuid[]) from public;
grant execute on function public.topo_ia_ok(text), public.topo_ia_list(), public.topo_ia_add(text,text,text), public.topo_ia_del(text,uuid[]) to anon, authenticated;
