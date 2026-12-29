-- 29 décembre 2026 : un mot de passe commun pour ouvrir Topo (/topo/) et Vianeo (/vianeo/).
-- Choisi par un administrateur dans Topo Admin ; seul un hachage est gardé. Tant qu'il n'existe pas, les pages restent ouvertes.
create table public.acces_pages (
  id boolean primary key default true check (id),
  hash text not null,
  sel text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  modifie timestamptz not null default now(),
  essais integer not null default 0,
  essais_depuis timestamptz not null default now()
);
alter table public.acces_pages enable row level security;
revoke all on public.acces_pages from anon, authenticated;

create function public.acces_jeton() returns text
language sql stable security definer set search_path = '' as $$
  select encode(extensions.digest(hash || sel, 'sha256'), 'hex') from public.acces_pages;
$$;
revoke all on function public.acces_jeton() from public, anon, authenticated;

-- 'libre' (pas de mot de passe), 'ok' (jeton valable) ou 'non'
create function public.acces_etat(p_jeton text default '') returns text
language sql stable security definer set search_path = '' as $$
  select case when public.acces_jeton() is null then 'libre' when p_jeton = public.acces_jeton() then 'ok' else 'non' end;
$$;

-- Rend le jeton si le mot de passe est bon, sinon null ; 30 erreurs maximum par 10 minutes
create function public.acces_ouvrir(p_mdp text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.acces_pages;
begin
  select * into r from public.acces_pages for update;
  if not found then return 'libre'; end if;
  if r.essais_depuis < now() - interval '10 minutes' then
    update public.acces_pages set essais = 0, essais_depuis = now() where id; r.essais := 0;
  end if;
  if r.essais >= 30 then raise exception 'Trop d''essais. Réessaie dans 10 minutes.'; end if;
  if r.hash = extensions.crypt(left(coalesce(p_mdp, ''), 72), r.hash) then return public.acces_jeton(); end if;
  update public.acces_pages set essais = essais + 1 where id;
  return null;
end $$;

create function public.acces_definir(p_mdp text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if public.t2r_role() is distinct from 'admin' then raise exception 'réservé aux administrateurs'; end if;
  if length(coalesce(p_mdp, '')) < 6 or octet_length(p_mdp) > 72 then raise exception 'Le mot de passe doit faire de 6 à 72 caractères.'; end if;
  insert into public.acces_pages(id, hash) values (true, extensions.crypt(p_mdp, extensions.gen_salt('bf', 8)))
  on conflict (id) do update set hash = excluded.hash, sel = encode(extensions.gen_random_bytes(24), 'hex'), modifie = now(), essais = 0;
  return true;
end $$;

revoke all on function public.acces_etat(text), public.acces_ouvrir(text), public.acces_definir(text) from public, anon, authenticated;
grant execute on function public.acces_etat(text), public.acces_ouvrir(text) to anon, authenticated;
grant execute on function public.acces_definir(text) to authenticated;
