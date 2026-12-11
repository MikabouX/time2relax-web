# Topo — time2relax.app/topo/

Outil des conseillers pour noter les **raisons d'appel** pendant l'appel, copier la note pour le programme
officiel et envoyer le **Topo des questions du jour** au chef. Aussi intégré dans le simulateur
(bouton « ＋ Log raison d'appel », `?embed=1`).

- `index.html` : la page (une seule, HTML + CSS + JavaScript sans bibliothèque).
- `admin/` : **Topo Admin** (compte admin T2R) : statistiques, Top 3, envoi « tous agents », classement officiel des raisons.
- `admin-gp1izb/` : ancienne adresse, redirige vers `admin/`.
- `manifest.webmanifest`, `icon-*.png` : icône (bâtonnets de comptage).
- Base de données : `supabase/topo.sql` (tables `topo_appels`, `topo_codes`, `topo_map`, fonctions `topo_*`).
- `HISTORIQUE.md` : toutes les demandes et changements, dans l'ordre.
- `CLAUDEKEY.md` : fiche de reprise détaillée (pour Claude).

L'APK Android d'origine (compteur hors ligne, sans serveur) est sur le Mac mini : `~/Claude/topo`.
- Bloc « 🔢 Compte bancaire et codes EAN » (10/12/2026) : IBAN contrôlé (longueur par pays, modulo 97), 4 EAN contrôlés
  (18 chiffres, commence par 54, chiffre de contrôle GS1) ; gardés dans le navigateur (`topo-ids`), jamais envoyés.
  📋 à côté de chaque IBAN/EAN : copie le code (IBAN avec espaces, EAN en chiffres seuls). « ❌ Effacer » (à côté de « 📋 Copier ») vide tous les champs de saisie de la page (note, calculs, TVA, BCE, compte, EAN), pas les compteurs.
- « 🔎 Nom » (10/12/2026) : recherche phonétique BCE par nom (+ code postal facultatif), entreprises actives, dans un nouvel onglet.
- Case « BP ou CA » (numéro de client) au-dessus de la note : copiable (📋), nombre de chiffres, gardée dans le navigateur (`topo-cli`), jamais envoyée ; « 🆕 Nouveau » et « ❌ Effacer » la vident.
- IBAN belge valide : la banque s'affiche (code à 3 chiffres → liste BNB des codes d'identification, version 01/01/2026, tirée de python-stdnum stdnum/be/banks.dat ; tableau BANQUES dans index.html, à mettre à jour si une banque change).

## Bouton 💾 (fichier de l'appel) — 11/12/2026
Télécharge un .txt avec tout l'appel : date/heure, conseiller, n° de client, appelant (nom de l'autre appelant
gardé en mémoire jusqu'à « Nouveau », même après la copie), options Dom/HA/e-invoice, raisons d'appel cliquées,
compte (+ banque), EAN, n° d'entreprise, société, note libre. Rien n'est envoyé au serveur (`texteFichier()`).
