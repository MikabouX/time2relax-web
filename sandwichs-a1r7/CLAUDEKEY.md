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

## Rappel à 9 h (notifications push)
- Carte « ⏰ Rappel à 9 h » sur la page collègues : jours lu→ve au choix, abonnement Web Push (`rappel-sw.js`,
  portée `/sandwichs-a1r7/`, sans cache). iPhone : seulement si la page est ajoutée à l'écran d'accueil (`manifest.webmanifest`).
- SQL : `supabase/sandwichs_rappel.sql` (tables `sw_rappels`, `sw_prive` privée : vapid_pub, vapid_priv, cron_token).
- Fonction Edge `sw-rappel` (`supabase/functions/sw-rappel/index.ts`, sans JWT, protégée par l'en-tête x-cron) :
  n'envoie qu'à 9 h à Bruxelles, pas à ceux qui ont déjà commandé, rien si la journée est clôturée ;
  supprime les abonnements expirés (404/410). `?test=1` ignore l'heure.
- Cron `sandwichs-rappel-9h` : `0 7,8 * * 1-5` (UTC, couvre heure d'hiver et d'été) via pg_net.
- Testé le 10/12/2026 : faux abonnement → refusé par FCM (404) → retiré : chiffrement et envoi OK.

## Jours de commande
- Page cheffe : carte « 📅 Jours de commande » (lundi → vendredi) → RPC `sw_chef_jours` → `sw_config.jours_ouverts` (« 1,2,3,4,5 »).
- Samedi et dimanche toujours fermés. Hors jours ouverts : `sw_commander` refuse, la page collègues affiche
  « Pas de commande aujourd'hui · prochaine commande : … », le rappel de 9 h ne part pas (`sw_rappel_cibles`),
  et les jours fermés sont grisés dans le choix du rappel. SQL : `supabase/sandwichs_jours.sql`.
