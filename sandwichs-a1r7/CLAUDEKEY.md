# CLAUDEKEY — Sandwichs du jour (fiche de reprise pour Claude)

Créé le 10 décembre 2026. Michaël tutoie, parle français, veut des textes très concis.

## Quoi
Commande groupée de sandwichs chez Airport One (Jumet, info@airportone.be, commande avant 10 h).
- `index.html` : page des collègues (prénom + nom, carte, options, panier, prix estimé). Une commande par
  navigateur et par jour, modifiable jusqu'à la clôture.
- `chef/` : page de la cheffe (connexion e-mail + mot de passe Supabase Auth) : commandes du jour, récap,
  « Encoder une commande » (iframe `../index.html?saisie=1` : rien gardé dans le navigateur, nouvel identifiant par commande),
  modèle de mail enregistré (`{date} {commandes} {recap} {nombre} {total}`), mailto / copier, clôture.
- `menu.js` : la carte (prix de décembre 2026, d'après les photos du dépliant) + outils communs.
  « Sandwich à composer » (hors carte) : prix estimé = 5,50 € avec 1 garniture, +2,00 €/garniture, +0,35 €/légume (`SW.COMPO`).
- `sw.css` : style commun.

## Où
- Dépôt `MikabouX/time2relax-web`, branche `main` (GitHub Pages). URL : https://time2relax.app/sandwichs-a1r7/
- SQL : `supabase/sandwichs.sql` puis `supabase/acces_cheffe.sql` (le second remplace le lien à code).
- Supabase `gxftbzbvbveocwpdavtt` : tables `sw_commandes`, `sw_jours` (clôture), `sw_config` (modèle de mail),
  `t2r_roles` (email → rôle « cheffe »). RPC collègues : `sw_etat`, `sw_ma_commande`, `sw_commander`, `sw_annuler`.
  RPC cheffe (authentifiée) : `sw_chef`, `sw_chef_modele`, `sw_chef_envoye`, `sw_chef_del`. Purge 60 jours (cron).

## Rôle « cheffe »
`t2r_role()` → 'admin' (t2r_admins) | 'cheffe' (t2r_roles, par e-mail) | null.
La cheffe lit aussi Topo Admin (`topo_list`, `topo_ref_admin`), sans classement ni suppression.
Ajouter une cheffe : créer le compte dans Supabase → Authentication → Users (Auto Confirm), puis
`insert into public.t2r_roles(email, role) values ('adresse@exemple.be', 'cheffe');`
