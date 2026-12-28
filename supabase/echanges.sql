-- Échange d'horaire (time2relax.app/echange-h4t9/) : les collègues demandent, le planning de Michaël répond.
-- Une seule ligne : le lien Calabrio (jamais renvoyé à une page) et l'état (demandes, jours libres, heures bloquées).
-- Aucun accès direct : seule la fonction Edge « echanges » lit et écrit. Le planning lui-même n'est jamais enregistré.
create table if not exists public.ech_etat (
  id integer primary key check (id = 1),
  version integer not null default 1,          -- évite que deux demandes simultanées s'écrasent
  lien text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.ech_etat enable row level security;
revoke all on public.ech_etat from anon, authenticated;
grant select, insert, update on public.ech_etat to service_role;
insert into public.ech_etat(id) values (1) on conflict do nothing;
