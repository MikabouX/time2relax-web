# Topo (web) — historique des changements (nov.–déc. 2026)

Journal brut, dans l'ordre des demandes. État actuel : voir LISEZMOI.md et CLAUDEKEY.md.

Version web de l'APK Topo : boutons de raisons d'appel rangés par catégorie, +1 au toucher, case
« Autre raison… », dernière raison et son heure, export « Top 3 » ou « Tout ».

- Tout reste dans le navigateur (localStorage `topo`), et chaque raison encodée est aussi envoyée à
  Supabase (table `topo_appels`, RPC `topo_add/del/maj/agent/effacer`, voir `supabase/topo.sql`).
  File d'attente `topo-file` si pas de connexion. Identifiant secret du navigateur : `topo-appareil`.
- Données envoyées : prénom saisi, catégorie, raison, heure. Aucune donnée client. Gardé 6 mois (cron).
- `admin/` (remis à l'adresse simple le 8/12/2026, accès par mot de passe ; `admin-gp1izb/` redirige vers `admin/`) : connexion compte admin T2R (`t2r_is_admin`), période, filtres personne / catégorie,
  totaux par raison, par personne, par heure, liste complète, CSV, suppression d'une ligne.
- L'APK Topo (Mac mini, `~/Claude/topo`) n'envoie rien : seule la version web alimente l'admin.
- Case modifiable sous la dernière raison (préremplie avec son nom à chaque nouvelle raison) + bouton « 📋 Copier la raison d'appel » qui copie tout le texte de la case.
- Prénom demandé avant la première raison encodée s'il manque.
- `?embed=1` : version intégrée dans le simulateur (bouton « ＋ Log raison d'appel » à côté de 🧰 Outils,
  volet `#topoPan` de conso-estimation-r8m3, aussi dans prix-mobile). Même navigateur = mêmes données que /topo/.
- « 🆕 Nouvel appel » : vide la case ; « Copier » reste grisé tant qu'aucune raison n'a été cliquée ou ajoutée pour cet appel (`S.cur`).
- Note : le texte copié devient la note de la raison d'appel (colonne `note`, RPC `topo_note`, 500 caractères max ;
  vide s'il n'est que le nom de la raison). Visible dans Topo Admin (📝 sous la raison) et dans le CSV.
- Case « Autre raison… » : dès 2 lettres, propositions parmi les raisons existantes juste au-dessus (sans accents, tous les mots) ; clic = +1.
- Topo Admin : réservé au compte admin (4/12/2026 ; `topo_list_pub` supprimée). Rubrique « 🏆 Top 3 du jour » (toutes les personnes).
  « ✉️ Envoyer » : résumé + détail de ce qui est affiché (période, filtres) ; ✉️ sur chaque ligne : une raison d'appel.
  Partage du système (téléphone, Mac) s'il existe, sinon e-mail (texte complet aussi copié).
  Raisons qui se ressemblent regroupées dans les stats (majuscules, accents, ponctuation, pluriels, mots vides,
  1 faute de frappe, 2 au-delà de 12 lettres) ; nom affiché = variante la plus fréquente, « (+n variantes) » au survol.
- **Par appel (7/12/2026)** : bloc « 📞 Appel en cours » : ① Client / ② Autre appelant (case nom), cases Dom et HA,
  plusieurs questions par appel (clic = ajoute, re-clic = retire de l'appel en cours, bouton marqué ✓).
  « 📋 Copier l'appel » : `+DOM +HA` en 1re ligne si cochés, « Appelant : client/e » ou le nom, puis la case (questions, modifiable).
  Le nom de l'autre appelant n'est ni enregistré ni envoyé : seulement dans le texte copié, effacé juste après.
  Supabase : colonnes `appel`, `dom`, `ha`, `autre` ; RPC `topo_appel` ; note = texte de la case (sans le nom) sur la 1re question.
  Compteur du haut = appels (+ questions) ; export et Topo Admin : appels, questions, Dom, HA, autre appelant.
- Case de note : propositions pendant la frappe (derniers mots tapés, sans accents) parmi les raisons pas encore dans l'appel ; clic = question ajoutée (✓, +1) et mots tapés retirés.
- **Classement officiel (7/12/2026)** : `topo_codes` (catégories / sous-catégories du programme, numérotées « 5.1 ») et
  `topo_map` (raison → code ; `0` = masquée ; `=Nom` = ancien nom renommé/fusionné). RPC `topo_ref_get` (public),
  `topo_ref_admin` et `topo_map_set` (admin). Topo Admin : carte « 🗂️ Classement des raisons d'appel » (classer, masquer,
  renommer/fusionner, ajouter) + tableau par catégorie / sous-catégorie. Page Topo : boutons rangés par catégorie
  numérotée, code sur chaque bouton, raisons perso dans « Non classé ».
- Sous « Copier / Nouvel appel » : bloc « 🧾 Clôture · Informative question » par question de l'appel : code, deux mini-listes (ligne à choisir surlignée) et lignes « - N. nom » (numéro de ligne en gras : catégorie puis sous-catégorie).
- Annuler une question : ✕ sur sa ligne de clôture, ou effacer sa ligne « - Nom (code) » dans la case (retirée de l'appel, du compteur et du serveur après ~1 s).
- Export (Top 3 et Tout) : questions par appel (moyenne + répartition 1 / 2 / 3 / 4 et +).
- Grand écran (≥ 780 px, PC ou volet du simulateur élargi à 1280 px) : appel en cours à gauche, boutons à droite. Pastilles « raisons sélectionnées » avec ✕ dans le bloc d'appel.
- ✕ en haut à droite d'un bouton (si compteur > 0) : retirer N encodages de cette raison (les plus récents), N au choix avec −/+ ou « Tout », avec confirmation.
- Dom / HA sur une 2e ligne. Clôture : pour une raison non classée, chacun peut taper son code (« 6.4 ») et 💾 ;
  gardé dans son navigateur (`S.perso`), étiquette « perso », ✏️ pour corriger ; le code de l'admin reste prioritaire.
- « ⭐ Tes raisons les plus fréquentes » tout en bas du bloc d'appel (cumul `S.freq` dans le navigateur, 5 max) : clic = ajoutée à l'appel.
- Case « e-invoice » à côté de Dom / HA (colonne `einv`) : compté dans l'export et dans Topo Admin.
- Dom / HA / e-invoice ne sont plus dans le texte copié (seulement export Top 3 / Tout et Topo Admin).
- Topo Admin : le Top 3 suit la période choisie (aujourd'hui, hier, 7 jours, 30 jours, dates libres), titre adapté.
- Export (9/12/2026) : « Topo des questions du jour (date) », Top 3 / Tout, « Échantillon sur N appels », questions par appel (moyenne seule), cases Dom / HA / e-invoice / autre appelant seulement si cochées dans la fenêtre d'envoi, prénom en signature à la fin.
- Topo Admin : bouton « 📤 Envoyer le Topo » (même message que la page Topo, période choisie, Top 3 / Tout, cases au choix), signature « Tous agents confondus (N agents) ».
- Case « 🔒 Infos confidentielles » sous la note : en mémoire seulement (ni enregistrée, ni envoyée, ni copiée), vidée à « Nouvel appel » ; propose des raisons pendant la frappe (clic = ajoutée à l'appel, texte inchangé).
- « 🧮 Calculatrice et TVA » toujours affichée en bas du bloc d'appel : + − × ÷, parenthèses, % (200 - 15 % = 170), Entrée garde le résultat, 📋 copie ; TVA hors TVA ↔ 6 % ↔ 21 % comme dans le simulateur.
- (9/12/2026) La case de texte devient la **note libre** : gardée dans ce navigateur (localStorage, `S.appel.txt`) même après rafraîchissement, effacée à « Nouvel appel », jamais envoyée au serveur (plus de `note` envoyée). Les raisons viennent des pastilles. Texte copié : « Appelant : Nom » (seulement si autre appelant), « - raison » par raison, puis la note libre.
- (9/12/2026) Case 🔒 confidentielle (jaune) retirée.
- (9/12/2026) Boutons de raisons compacts (26 px, une ligne, nom complet au survol). Case « 🏢 N° d'entreprise » sous la calculatrice : contrôle modulo 97, « 🔎 BCE » ouvre la fiche kbopub (rien gardé ni envoyé). Même outil dans le volet Outils du simulateur.
- (9/12/2026) N° d'entreprise : bloc séparé tout en bas, sans texte d'aide (case verte = valide, rouge = invalide) ; aide de la calculatrice retirée.
- Calculatrice : 🕘 affiche l'historique (calculs gardés avec Entrée ou 📋, 30 derniers, dans ce navigateur, `topo-calc-hist`) ; clic = reprendre le calcul ; « Effacer l'historique ».
- (9/12/2026) Propositions de la note libre d'après TOUT le texte (tapé ou collé, mots n'importe où, racines « conteste » ~ « contestation », sans accents, mots vides ignorés) : 5 au plus, restent affichées tant que les mots sont dans la note ; clic = raison ajoutée, la note ne change pas.
- (9/12/2026) 💾 Fichier texte : bouton 💾 à côté de « Nouvel appel » (texte de l'appel → « Appel AAAA-MM-JJ HHhMM.txt ») et « 💾 Fichier » dans la fenêtre d'export (« Topo AAAA-MM-JJ [top 3].txt »). Téléchargé sur l'ordinateur, rien d'envoyé.
- (9/12/2026) Texte copié (et 💾 de l'appel) : seulement « Appelant : Nom » si autre appelant, puis la note libre. Les raisons restent pour le Topo (export, admin).
- (9/12/2026) Code EAN (18 chiffres commençant par 54) dans la note : propositions de la liste 4 en premier (Info sur mon achat 4.1, Info sur mon contrat actuel 4.2, Take over, PRIV -> PRO, PRO -> PRIV) ; deux raisons ajoutées au classement (4.1, 4.2).
- ✕ en haut à droite de la note libre : efface la note (et le nom de l'appelant) sans enregistrer ni nouvel appel ; les raisons restent.
- (9/12/2026) 📅 Planning Calabrio (`../planning.js`, partagé avec le simulateur) : bandeau fin dans l'en-tête ; lien gardé dans le navigateur (`cal-lien`, cache `cal-cache`), 3 activités suivantes + fin ; clic = 3 avant / 3 après / fin. Lecture directe sinon relais Supabase `cal-relais` (ne garde rien, hôtes Calabrio/Teleopti seulement).
- (9/12/2026) Planning : événement en cours en gras à gauche de l'heure ; case « M'avertir x min avant chaque changement » (`cal-alerte`) : le bouton clignote 1 min (clic = arrêt) et notification du navigateur (si permise) x min avant et au changement ; un seul avertissement entre onglets (`cal-alerte-faite`).

## 2026-12-09 — Topo ⇄ Outils
- 🧰 dans l’en-tête de Topo (volet du simulateur) : remplace le volet Topo par celui des Outils.
- Boutons de bascule dans les deux en-têtes (🧰 Outils / 📞 Raisons d’appel).
- Volet Outils aussi large que Topo, outils en grille (code postal + ENGIE à gauche, outils en 2 colonnes à droite).

## 2026-12-09 — Synonymes dans la note libre
- « BBP » et « acompte » (acomptes, accompte) sont équivalents pour les propositions de raisons.

## 2026-12-09 — Mise à jour automatique
- maj.js (racine) : toutes les 5 min, détecte une nouvelle version en ligne et recharge la page quand elle est au repos (2 min sans clavier/souris ou onglet caché, pas dans un champ, pas de nom d’appelant tapé).
- Simulateur : simulation, corrections de prix, ristourne, défilement et volet ouvert repris après le rechargement (sessionStorage « simu-maj »). Il surveille aussi /topo/.
- Topo : tout est déjà gardé dans le navigateur.

## 2026-12-09 — Sigles de 2 lettres
- Note libre : les sigles de 2 lettres écrits en majuscules dans les raisons (HM, HA…) sont reconnus (avant : 3 lettres minimum).
- 11/12/2026 : deux Top 3 (général et hors catégorie 7 « Mon produit ou service ») dans l'export « Ma journée » et dans Topo Admin (écran et envoi).
- 11/12/2026 : code 0 « Hors scope » (bouton « Question hors scope », en dernier) ; « masquée » = 'x' dans topo_map.
