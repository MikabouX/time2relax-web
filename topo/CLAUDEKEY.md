# CLAUDEKEY — Topo (fiche de reprise pour Claude)

Dernière mise à jour : 9 décembre 2026 (Ave Maria). Michaël tutoie, parle français, veut des textes très concis
et des changements testés. Il travaille dans un centre de contact (sous-traitant d'ENGIE) : Topo sert à ses collègues.

## Quoi
1. **Topo web** — https://time2relax.app/topo/ (page non référencée) et dans le simulateur
   (`conso-estimation-r8m3`, bouton « ＋ Log raison d'appel » → volet `#topoPan` avec `topo/?embed=1`, 1280 px).
   Pendant un appel : on clique les raisons (questions) du client, on écrit une note libre, on copie la note pour le
   programme officiel, on voit où clôturer (codes du programme). En fin de journée : export « Topo des questions du jour ».
2. **Topo Admin** — https://time2relax.app/topo/admin/ (connexion Supabase Auth, compte admin T2R, `t2r_is_admin()`).
   Stats par période, Top 3, envoi « Tous agents confondus (N agents) », classement officiel des raisons.
3. **APK Android Topo** (première version, 21–26 nov.) — `~/Claude/topo` sur le Mac mini, Flutter, hors ligne, rien n'est envoyé.
   Source en 1.2.0 (Top 3 / Tout, « raisons d'appel ») ; dernier APK compilé : `Topo_1.1.0-5.apk`. Michaël utilise surtout le web.

## Où
- Dépôt GitHub `MikabouX/time2relax-web`, branche `main` → GitHub Pages (publié en ~1 min, vérifier avec `gh run list`).
  Dossier `topo/` (`index.html`, `admin/index.html`, `admin-gp1izb/` = redirection), SQL `supabase/topo.sql`
  (historique des migrations, la fin du fichier fait foi ; certaines migrations y sont résumées en commentaire).
- Supabase : projet `gxftbzbvbveocwpdavtt` (clé publique dans les pages). Outils MCP Supabase : `apply_migration`, `execute_sql`.
- Mac mini : `~/Claude/topo` (APK : `lib/main.dart`, `pubspec.yaml`, `tools/patch_android.py`, `android-icon/`,
  `compiler-topo.sh`), compilation via `~/Claude/Menu Claude.command` entrée **13** ; journal
  `~/Claude/Outils/journaux/compiler-topo-log.txt`, compteur `~/Claude/Outils/numeros/numero-topo.txt`, APK dans `~/Claude/APK`
  (+ Google Drive « Time2Relax APK »). Archive figée : `~/Claude/20261209 Topo/`.

## Page Topo (`topo/index.html`, ~1100 lignes, vanilla JS dans une IIFE)
- Stockage navigateur : `topo` (état `S` : `categories`, `jour`, `journal` [{id, r, c, at, ap}], `appels` {id: {dom, ha, einv, autre}},
  `appel` (appel en cours : id, dom, ha, einv, autre, txt = note libre), `fermees`, `cible`, `nom`, `top3`, `freq`, `perso` {raison: code},
  `central`), `topo-appareil` (uuid secret du navigateur), `topo-file` (file d'envois), `topo-ref` (classement en cache),
  `topo-vu`, `topo-calc-hist` (30 calculs). Nouveau jour → compteurs à zéro.
- Envois (file `envoyer(op)` → `vider()`, rejoués si pas de réseau) : `add` (`topo_add`), `del`, `maj` (renommer / changer de
  catégorie), `agent` (prénom), `eff` (effacer mes données), `appel` (cases Dom/HA/e-invoice/autre). `note` existe mais n'est plus utilisé.
- **Jamais envoyés** : nom de l'autre appelant (variable `NOM_APPELANT`, mémoire seulement, effacé après copie), note libre
  (`S.appel.txt`, gardée dans le navigateur jusqu'à « Nouvel appel »), n° d'entreprise, calculs.
- Bloc d'appel (colonne gauche ≥ 780 px) : ① Client/e / ② Autre appelant (+ nom), Dom · HA · e-invoice, pastilles des raisons (✕),
  note libre (✕ efface, propositions d'après tout le texte, 10 max en petits boutons compacts ; code EAN 54… → choix de la liste 4 en premier),
  📋 Copier l'appel (= « Appelant : Nom » si autre + note libre ; pas de raisons ni de codes), 🆕 Nouvel appel, 💾 .txt,
  🧾 Clôture (code, deux mini-listes, « - N. nom » ; code perso pour une raison non classée), ⭐ 5 fréquentes,
  🧮 calculatrice (parseur maison sans eval : + − × x ÷ : % parenthèses, € et 1.250,50 ; 🕘 historique) + TVA 0/6/21 %,
  🏢 n° d'entreprise (modulo 97, ouvre `kbopub…/toonondernemingps.html?lang=fr&ondernemingsnummer=…`).
- En-tête : 📅 planning Calabrio (`/planning.js`, même widget dans la barre du haut du simulateur) : lien de partage MyTime
  gardé dans le navigateur (`cal-lien`, `cal-cache`), 3 activités suivantes + heure de fin, détail 3 avant / 3 après.
  Lecture directe, sinon Edge Function Supabase `cal-relais` (verify_jwt off, hôtes calabrio/teleopti seulement, ne garde rien).
- Appel précédent (18/12/2026) : `Nouveau` garde dans `S.prec` {at, q: raisons, txt: note} (navigateur seulement, jamais envoyé, effacé au nouveau jour / remise à zéro) ; bloc `#prec` sous la Clôture : premier code décimal, raisons, note, bouton « 📋 Copier raison préc. » (texte : `Code : 5.1`, raisons, note).
- Échéancier (18/12/2026, `#payBox`, à la fin du bloc EAN) : date de facture (une facture CHAQUE mois, même jour ; échéance +4 j si case Dom, +18 j sinon), montant facture, date + montant de la 1re mensualité, montant des mensualités, mois affichés (2 à 24, défaut 6, factures et mensualités) ; détail par date et total du jour quand plusieurs lignes tombent le même jour ; jour du mois conservé (31 → fin de mois) ; stockage `topo-pay` (navigateur seulement), effacé par ❌ Effacer.
- Boutons (colonne droite) : catégories numérotées du programme (classement admin), code sur le bouton, compteur du jour,
  ✕ = retirer N encodages, appui long / clic droit = menu (retirer 1 ; renommer/supprimer seulement pour les non classées).
- Export « Ma journée » : `Topo des questions du jour (date)`, Top 3 ou Tout (par catégorie), `Échantillon sur N appels`,
  `Questions par appel : x en moyenne`, cases cochées à l'envoi seulement, prénom en signature ; Copier / 💾 / Envoyer
  (`navigator.share`, sinon mailto).

## Données (Supabase)
- `topo_appels` (une ligne = une question) : id, at, jour (Bruxelles), appareil, agent, categorie, raison, appel (uuid de l'appel),
  dom, ha, autre, einv, note (ancien). RLS sans politique : accès uniquement par fonctions `security definer`.
  Purge 6 mois : cron `topo-purge-6-mois` (03:23). Limites : 500 envois/h par navigateur, 5000/10 min au total.
- `topo_codes` : 48 sous-catégories du programme (« Informative question », liste 1 = catégorie, liste 2 = sous-catégorie), code « 5.1 ».
- `topo_map` : raison → code ; `0` = masquée ; `=Nom` = alias (raison renommée/fusionnée). Géré dans Topo Admin.
- Fonctions publiques : `topo_add`, `topo_del`, `topo_maj`, `topo_agent`, `topo_appel`, `topo_effacer`, `topo_ref_get`.
  Admin (authenticated + `t2r_is_admin`) : `topo_list`, `topo_admin_del`, `topo_ref_admin`, `topo_map_set`. `topo_note` : plus utilisé.
- Au 9/12/2026 : ~230 lignes, 2 prénoms, depuis le 1/12/2026.

## Topo Admin (`topo/admin/index.html`)
Connexion mot de passe (sessionStorage `topo-admin`). Période (aujourd'hui, hier, 7 j, 30 j, dates), filtres personne/catégorie,
chiffres (appels, questions/appel, +DOM, +HA, +E-INVOICE, autre appelant), 🏆 Top 3 de la période, 📤 Envoyer le Topo
(tous agents), tableaux par catégorie/sous-catégorie, par raison (variantes regroupées), par personne, par heure, liste (🗑️), CSV,
carte 🗂️ Classement (Non classées / Toutes / Masquées, liste déroulante des 48 codes, renommer/fusionner, ajouter).

## Tester
Le container n'atteint ni time2relax.app ni supabase.co : tester la page servie depuis le clone avec Playwright
(`/opt/pw-browsers/chromium-*/chrome-linux64/chrome`) et `page.route` qui sert les fichiers locaux et simule les RPC.
Vérifier qu'aucun nom d'appelant / note ne part dans les requêtes.

## Pièges vécus
- `.total b{display:block;font-size:30px}` : tout `<b>` dans la colonne gauche devient énorme → utiliser des `<span class>`.
- `var URL = 'https://…supabase.co'` masque `window.URL` : écrire `window.URL.createObjectURL`.
- Envoi de fichiers au Mac : un commit a été « perdu » (la 1.2.0 de l'APK n'était pas sur le Mac le 9/12) → toujours un nom unique,
  copier, puis vérifier le md5.
- D'autres sessions modifient le dépôt : toujours `git pull --rebase` avant de modifier.
- Michaël change souvent d'avis sur le texte copié : la règle actuelle est ci-dessus (note seule).

## Règles de Michaël
- Aucune donnée client sur le serveur ; nom de l'appelant et note libre jamais envoyés. Textes très concis dans l'outil.
- Ne rien supprimer sans lui (déplacer dans `~/Claude/_A SUPPRIMER AAAAMMJJ`). Un seul lanceur sur le Mac (Menu Claude.command),
  scripts / journaux / compteurs dans `~/Claude/Outils`.
- Tradition « Ave Maria » en fin de projet (dossier daté, lisez-moi Word, claudekey).

## Pistes
- Compiler l'APK 1.2.0 (Menu 13) si l'APK sert encore ; l'APK ne parle pas au serveur.
- Codes « perso » des collègues remontés à l'admin comme propositions.
- Accès « teamcoach » depuis la page Topo (demandé puis annulé le 7/12/2026).
- Calculatrice : historique aussi dans le simulateur.
- Supprimer `topo_note` et la colonne `note` si plus jamais utilisés.

- maj.js (racine) : rechargement auto quand une nouvelle version est en ligne ; hooks MAJ.avant / MAJ.occupe / MAJ.chemins ; window.topoOccupe() = nom d’appelant tapé.

- Volet VISION IP : tiroir escamotable à gauche (bouton « VISION IP » dans l'en-tête, état dans localStorage `topo-vip`) ; contient l'Échéancier (#payBox, sorti de #idsBox). Grand écran : 3e colonne à gauche (body.vip-on) ; petit écran : tiroir fixe.
- Volet FUNNEL : même principe que VISION IP (#fun, bouton #funBtn, un seul volet ouvert à la fois, état dans `topo-vip` = vip|fun) ; contient les blocs EAN électricité et gaz, scénarios, copie structurée (sortis de #idsBox, qui garde code postal et compte).
- Échéancier : la date affichée est celle du prélèvement = échéance reportée au jour ouvrable suivant si week-end ou jour férié légal belge (fixes + lundi de Pâques, Ascension, lundi de Pentecôte ; PAS le 26/12 ni le Vendredi saint). Fonctions payPaques/payFerie/payOuvre/payProch.
- Volets gauche (grand écran) : la page GARDE sa largeur et s'agrandit vers la gauche (body width = --w0 + 404px, html.vopen overflow-x:auto) ; défilement horizontal si l'écran est trop étroit.
- FUNNEL (suite) : EAN pleine largeur ; bouton ＋ EAN par bloc (lignes dynamiques classes ean2/cpt2/idx2/idn2, stockage topo-xe, ✕ pour retirer) ; Adresse postale (topo-adr) ; Identité (N° national avec clé modulo 97, N° carte/passeport, validité) = JAMAIS gardée ni dans les copies (vidée au rechargement, nouvel appel, Effacer). Adresse et EAN suppl. vont dans « Copier le dossier » et « Copier l'appel ».
- Volets VISION IP / FUNNEL : s'ouvrent maintenant en PLEIN ÉCRAN (fixed, 100vw, contenu centré max 760px) ; ✕ ou Échap pour fermer (plus de colonne ni de défilement horizontal).
- CORRECTION volets : ils ne sont PAS plein écran. Grand écran : la page occupe toute la largeur (body max-width none), colonne de gauche = volet (VISION IP ou FUNNEL, un seul à la fois), puis appel puis raisons ; l'appel et les raisons ne sont jamais masqués. Mobile : le volet s'affiche dans le flux au-dessus de l'appel. ✕ ou Échap ferme.
- Boutons de mode VISION IP / FUNNEL : dans l'en-tête, à gauche juste après « Topo » (donc au-dessus de la colonne de gauche) ; planning, 🧰, Gestion de l'appel et ⋮ restent à droite.
- Jauge de journée (#jauge, dans l'en-tête, pleine largeur) : début/fin = Planning.journee() (planning.js, 1er début → dernier fin du jour) sinon horaires manuels `topo-jauge` (défaut 08:00-16:30, clic sur la jauge). Orange < 30 min, rouge < 10 min.
- Un seul EAN par énergie au départ (indices : idsIn=[iban,elec,gaz], idnIn=[elec] ; les autres via ＋ EAN, topo-xe) ; migration de l'ancien format (flag topo-ean1). E-mail client #apMail sous les cases Dom/HA/e-invoice (topo-mail, copie 📋, vidé au nouvel appel / Effacer, inclus dans Copier le dossier et Copier l'appel).
- Bouton 🧽 RàZ (#raz, à côté de Nouveau) : nouvelAppel(false) puis clic sur #toutEff ; l'appel précédent reste dans S.prec.
- BLOCNOTE (#rtools.bloc, textarea #bloc, topo-bloc, vidé au nouvel appel/RàZ) + encodage AUTOMATIQUE (autoAjout, règles AUTO_MOTS / AUTO_SIMU en haut du moteur) : mots du blocnote+note, EAN valide saisi (→ « Funnel »), échéancier rempli (→ « Plan de paiement »), usage du simulateur (postMessage {topoSig:'simu', zone} envoyé par conso-estimation) ; pastille 🤖 (e.auto), une fois par clé et par appel (S.appel.auto), pas de pop-up prénom.
- Mode BLOCNOTE+ (body.bnp, défaut ; localStorage topo-bnp='0' = affichage Topo complet ; bascule dans le menu ⋮) : titre « BLOCNOTE+ », cache compteur, raisons, zone des boutons, ajout, export, Copier/Effacer/Nouveau ; reste RàZ + 💾 + note + gestion d'appel + BLOCNOTE ; les raisons s'encodent seules (autoAjout).
- Jauge : une fois la journée finie (jusqu'au lendemain, où elle repart de 0), elle devient une enseigne de barbier multicolore animée (classe .fini).
- BLOCNOTE+ : les raisons identifiées s'affichent en tout petit sous la note (#selz déplacé dans #cpbox), avec ✕ pour retirer.
- BLOCNOTE+ : envoi différé (ATT, localStorage topo-att, raisons/appel seulement) : les ops add/del/appel/vente sont retenues et partent via liberer() au clic Copier, à RàZ/nouvel appel ; ✕ avant envoi annule la raison sans rien envoyer. Hors BLOCNOTE+ (affichage Topo) : envoi immédiat comme avant.
- Encodage auto : en plus des mots-clés (AUTO_MOTS), le nom complet d'une raison de la liste (≥6 lettres, mots entiers, sans accents) tapé dans la note l'active (ex. « espace client »). Les adresses e-mail (mots avec @) sont ignorées.
- IA des suggestions (dossier topo/ia/ : transformers.min.js, ort-wasm asyncify, modèle e5-multilingual-small quantifié découpé en 4 parties + tokenizer + descriptions.json ; supabase/topo_ia.sql : tables topo_ia_ex/topo_ia_cfg, RPC topo_ia_list/ok/add/del avec code contributeur hashé). Calcul dans le navigateur, activation par poste (menu ⋮ > IA des suggestions), pastilles « ＋ raison » sous la note (seuil 0,88). Contributeur = code saisi dans le menu : à Copier/RàZ la note nettoyée (sans @, chiffres, liens) + raisons retenues partent comme exemples. env.fetch de transformers.js est remplacé pour assembler le modèle depuis les parties (cache Cache API topo-ia-v1).

- BP/CA (21/12) : n° de client en haut de la fiche, en arbre (`#cliRows`, localStorage `topo-cli2` = [{n, t(note), c:[{n,t}]}], local seulement) : ligne = BP (10 chiffres, commence par 1, ＋ CA ajoute ses CA en dessous, indentés) ou CA seul (commence par 2), chacun avec une petite note ; « ＋ BP / CA » ajoute une ligne ; coller plusieurs numéros d'un coup les range seul (CA suivent le BP précédent) ; RàZ/Effacer vident ; repris dans le 💾.
- BP/CA : un « 00 » au début est ignoré (et retiré à la copie) ; CA de plus de 10 chiffres = rouge « Erreur ou client Business » (autre CRM, non traité).
- Compteurs Dom / HA / e-invoice (21/12) : visibles en BLOCNOTE+, sous chaque case ; − / + ou saisie à la main (#vDom, #vHa, #vEi). Dom et HA remontent au serveur comme avant (nombres seuls) ; e-invoice reste local (S.ventes.einv, ap.einvV). Repris dans le 💾 (« Dom ×2 »).
- Tél. / adresse (21/12) : bouton « 📞 Tél. / 🏠 adresse » sous l'e-mail → panneau #coordBox (téléphone topo-tel + bloc Adresse postale DÉPLACÉ depuis le volet FUNNEL, mêmes champs .adr / topo-adr). Code postal 4 chiffres → localité (rpc conso_cp_search ; plusieurs choix = pastilles #adrSug) ; début de nom de localité → propositions avec CP. Effacés par RàZ/nouvel appel ; repris dans 💾/copie FUNNEL.
- Suppression (21/12) : petite croix ✕ À GAUCHE de chaque BP (supprime le BP et tous ses CA), de chaque CA, des EAN supplémentaires et des EAN principaux (.mainx : efface code, compteur, index).

- 2026-12-21 : 4 pages (Simulation, Outils, Mails, Appels) : nav #pgnav à côté du ↺ ; les anciens volets (#outils, #mailPan, #topoPan) sont des pages entières via CSS ; body[data-page] ; #hash ; ↺ remet la page courante à zéro. Topo (hors embed) : mêmes onglets en liens + ↺ #hdrRaz ; ≥1400px VISION IP et FUNNEL toujours visibles (body.pgwide).
- 2026-12-21 : téléphones multiples (topo-tel = [{p,n}], préfixe au choix, copie sans le 0 de début, ✕ / ＋ n°) ; 📋 par champ d'adresse ; champ Pays retiré.
- 2026-12-21 : le volet « VISION IP » s'appelle désormais « Facturation » (ids #vip/#vipBtn inchangés).
- 2026-12-21 : bouton 🧽 Effacer (#payClr) dans Facturation (vide l'échéancier, mois remis à 6).
- 2026-12-21 : calculatrice+TVA de Topo = volet fixe en bas (#calc position:fixed, --calch pour le padding, ▾/▴ #calcTg, état topo-calcmin). Celle de l'onglet Outils du simulateur reste inchangée.
- 2026-12-21 : look plus convivial (CSS) des pages Outils/Mails/Appels (scopé body[data-page]) et de Topo ; la page Simulation et l'appli Time2Relax racine ne sont PAS touchées (demande de Michaël).
- 2026-12-21 : aide « ? » (#pgHelp, dialog #pgHelpDlg, texte par page) ; Outils groupés en rubriques (h3.tsec + style order) ; Appels : intitulés .sech (Dossier du client, Coordonnées), jauge sur la ligne du ⋮ en grand écran.
- 2026-12-21 : /finjour.js (partagé) : confettis + message aléatoire à la fin de la journée (planning Calabrio sinon topo-jauge), une fois par jour (finjour-vu), dans les 3 h après la fin ; finJourneeTest() pour essayer ; inclus dans simulateur (donc prix-mobile) et Topo hors embed.
- 2026-12-21 : /jauge.js : jauge fine (7px) en bas de l'en-tête du simulateur sur toutes les pages, barbier après la fin, clic = régler les horaires (topo-jauge partagé). Topo : jauge affinée, masquée en mode intégré.
- 2026-12-21 : message de fin de journée adapté (finjour.js message()) : fêtes du jour (Noël, Nouvel An, Saint-Nicolas, Pâques…), veille de férié, vendredi/week-end, et avec planning : congés reconnus (planning.js CONGE, travail(), congeDemain(), prochain()) ; journee() ignore les congés. Test : finJourneeMessage('2026-12-24T17:00').
- 2026-12-22 : nom de l'autre appelant gardé (localStorage topo-apnom) jusqu'à la RàZ : plus effacé à la copie, à l'effacement de la note, ni en décochant « autre » ; survit au rafraîchissement.
- 2026-12-22 : Tél./adresse toujours déployés (#coordBtn caché, coordOuvrir forcé) ; #apnom déplacé juste sous Client/Autre appelant.
- 2026-12-22 : planning (.calw) garde au moins 300 px dans l'en-tête de Topo (passe à la ligne si besoin) au lieu d'être tronqué.
- 2026-12-22 : EAN (input.ean/.ean2) : suffixe « _ID1 » (ou ID2…) retiré à la saisie/au collage (écouteur input en capture).
- 2026-12-22 : échéancier Facturation simplifié : Date | Quoi (Échéance facture N / Tranche N) | Montant ; total seulement si même jour ; plus de cumul ni de détails.
- 2026-12-22 : IA autonome : nettoyage renforcé (adresses, noms propres en 2+ mots, nombres, e-mails), apprentissage par phrase rattachée à la raison la plus proche (iaMorceaux, iaRang ≤ 8), doublons évités (cos > 0,97 + serveur), votes bons/mauvais à Copier/RàZ (topo_ia_vote, exemple masqué si mauvais ≥ bons + 3), tri quotidien sur le poste contributeur (iaTrier : suppression si donnée client ou 4+ raisons, incohérents ignorés). Migration supabase/topo_ia_auto.sql appliquée.
- 2026-12-23 : champ Compte : IBAN d'ENGIE (BE46 0003 2544 8336, ancien BE30 0960 1312 3111, avec ou sans BE..) = alerte rouge clignotante « COMPTE INCORRECT » ; liste IBANENGIE dans topo/index.html (12 derniers chiffres).
- 2026-12-23 : ajouté BE21 3101 8027 5903 (refusé d'après Michaël, titulaire inconnu).
- 2026-12-23 : bouton Dom de l'échéancier (#payDom) INDÉPENDANT de la case Dom de l'appel : info du dossier (déjà domicilié), pas une vente ; variable PAYDOM, gardée dans topo-pay.dom, remise à zéro par 🧽 Effacer et RàZ, jamais envoyée.
- 2026-12-23 : coller dans BP / CA ne garde que les chiffres (lettres, espaces, points, 00 de début retirés) ; numéro complet collé = remplace la case ; plusieurs numéros = rangés comme avant, même avec « BP »/« CA » collés devant.
- 2026-12-23 : 🙈 (#ibanSec) à côté du 📋 du compte : copie masquée « BE12 **** **** *123 » (4 premiers + 3 derniers caractères) ; compte incomplet = rien copié.
- 2026-12-28 : préfixe +221 retiré de la liste des téléphones (demande de Michaël : inutile, ou alors toute l'Europe).
- 2026-12-28 : préfixes du monde entier (PAYS, code ISO + indicatif, noms via Intl.DisplayNames ; TEL garde p et c) : courants d'abord, puis alphabétique. GARDE0 = pays où le 0 de début reste (Italie, Saint-Marin, Côte d'Ivoire, Bénin, Congo).
- Case brune (29/12/2026) : `#prec` est dans `#idsBox`, sous le compte en banque, visible aussi en BLOCNOTE+. À chaque RàZ / Nouveau : `S.prec` = code + note de l'appel fini ; note vide => `S.prec = null` (case vidée).
- Mot de passe commun Topo + Vianeo (29/12/2026) : `acces.js` (1er script du <head>) bloque la page sans jeton (localStorage `acces-pages`) ; défini dans Topo Admin (admin seul) ; `supabase/acces_pages.sql`. Aucun mot de passe défini = pages ouvertes. Dépôt et code restent lisibles : c'est un verrou d'écran.
- FUNNEL (30/12/2026) : chaque EAN a une note (`.ent`) et une case « Traité » (`.efait`, ligne verte `.fait`). EAN principaux : localStorage `topo-eannt` [{t, v}] ; supplémentaires : `t`, `v` dans `topo-xe`. Note copiée entre parenthèses (dossier, fichier 💾) ; « Traité » reste à l'écran, se décoche si l'EAN change. Vidés par ✕ et RàZ, jamais envoyés.
- Mois du relevé (30/12/2026) : `#rel` à droite de GRD. `conso_releve_get/set` (`supabase/conso_releve.sql`) : table `conso_releve` = officiel (Sibelga, copie de RELEVE_SIBELGA du simulateur), `conso_releve_vote` = 1 réponse par poste (`topo-appareil`) et par CP, modifiable ; 5 identiques = validé et figé. Corriger un mois validé : supprimer ses lignes dans `conso_releve_vote`.
- Volets (30/12/2026) : sur grand écran, FUNNEL ou FACTURE occupe les 2 colonnes de gauche, bouton `.volsw` en haut du volet (plus côte à côte). Défaut FUNNEL, choix gardé dans `topo-vip`.
- Index d'injection jour / nuit (30/12/2026) : `input.inj` sur les EAN électricité ; localStorage `topo-inj` [jour, nuit], supplémentaires `jj`, `jn` dans `topo-xe`. Dans « Copier le dossier » et 💾, vidés par ✕ et RàZ, jamais envoyés.
- EAN traité (30/12/2026) : ligne réduite à un résumé `.resu` (champs masqués en CSS par `.fait`, décocher pour modifier). `📋` = EAN seul, `📋 Tout` (`.cpall`, `eanTout`) = EAN, Compteur #, Hi, Lo, inj Hi, inj Lo (kWh ; gaz : Index en m³), Note ; lignes vides omises.
- EAN traités (30/12/2026) : regroupés en haut du bloc (CSS `order` + `:has(.fait)`), ligne noire `::after`, puis zone d'édition.
- Rues (30/12/2026) : `topo/rues.js` (recherche : début de nom, Damerau-Levenshtein, clé phonétique `son`), `#rueSug` sous la rue, Entrée = 1re proposition ; données `topo/rues/NN.json` par `tools/build_rues.py` (Statbel, TXT, 1×/an ; édition 15/01/2026, 144 627 rues, 1 146 CP ; essai sur 1 500 vraies rues : 1 faute 99 % en 1er, sons 98 %, 2 fautes 92 %). IA e5 en secours seulement (si activée et si rien n'est proche) : essai 35/39 contre 39/39 pour les sons, et 27 ms par texte.
- Zone `#cliTxt` au-dessus des BP / CA (30/12/2026) : texte collé → `cliExtraire` (10 chiffres, 1… / 2…, espaces ou points admis, « BE 1… » ignoré) → `cliInteger` : BP existant = CA ajoutés dessous, doublons ignorés, CA seul rejoint son BP avec sa note. Texte jamais gardé.
- Adresses multiples (30/12/2026) : `ADRS` (localStorage `topo-adr`, tableau ; ancien objet converti), `adrCarte` = une carte par adresse avec ses propositions de rue et de localité, note `t`, traité `v` (réduite à une ligne), `📋 Adresse` = adresse entière sans la note. BP : case `.bfait` (`v` dans `topo-cli2`), ligne verte, champs visibles.
- Coller une adresse (30/12/2026) : `#adrTxt` → `RUES.lire` (`topo/rues.js`) avec la liste des CP `prix-mobile/cp.json` : code postal + localité, sinon localité seule, sinon CP du champ ; rue corrigée ; plusieurs adresses possibles. Essai : 1 495 / 1 500 adresses fabriquées.
- (i) « C'est quoi, un code EAN ? » (30/12/2026) : `details.eanx` tout en bas de `#fun`. Zones d'après Energuide (Sibelga) : 54, 144, 88/89/90, 10 chiffres, contrôle.
