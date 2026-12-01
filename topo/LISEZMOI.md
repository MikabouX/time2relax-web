# Topo (web) — time2relax.app/topo/

Version web de l'APK Topo : boutons de raisons d'appel rangés par catégorie, +1 au toucher, case
« Autre raison… », dernière raison et son heure, export « Top 3 » ou « Tout ».

- Tout reste dans le navigateur (localStorage `topo`), et chaque raison encodée est aussi envoyée à
  Supabase (table `topo_appels`, RPC `topo_add/del/maj/agent/effacer`, voir `supabase/topo.sql`).
  File d'attente `topo-file` si pas de connexion. Identifiant secret du navigateur : `topo-appareil`.
- Données envoyées : prénom saisi, catégorie, raison, heure. Aucune donnée client. Gardé 6 mois (cron).
- `admin/` : connexion compte admin T2R (`t2r_is_admin`), période, filtres personne / catégorie,
  totaux par raison, par personne, par heure, liste complète, CSV, suppression d'une ligne.
- L'APK Topo (Mac mini, `~/Claude/topo`) n'envoie rien : seule la version web alimente l'admin.
