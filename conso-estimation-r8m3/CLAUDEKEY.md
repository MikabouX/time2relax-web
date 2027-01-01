# CLAUDEKEY — Simulateur énergie (fiche de reprise pour Claude)

Dernière mise à jour : 26 novembre 2026 (Ave Maria). Michaël tutoie, parle français, veut des textes très concis.

## Quoi
Outil interne pour les collègues de Michaël (centre de contact, sous-traitant d'ENGIE) :
https://time2relax.app/conso-estimation-r8m3/ (page non référencée). Une seule page avec :
- vignettes : TVA (HT ↔ 6 % ↔ 21 %), HR helper (lien pulse Teams + 4,5 ↔ 4 h 30), calendrier « Échéance et domiciliation » (jours calendrier après facture : domiciliation privé J+4, domiciliation pro J+18, échéance J+18), code postal → gestionnaire de réseau
  (secteur ORES, téléphones par énergie) ;
- barre commune : code postal + consommation (élec ☀️ HI + 🌙 LO | ☀️/🌙 TH = total auto, ou mono-horaire tapé dans TH ; gaz) + 3 boutons de zone :
  1. **Estimation** (grille du formateur, profils Économe −20 %, Relax −10 %, Calories + +10 %) ;
  2. **Les détails de prix** (iframe `prix/?embed=1`) + « Coût annuel et acompte » ;
  3. **La régularisation** (segments de contrats, profils Synergrid).
- `admin-prix/` : encodage des prix, tarif social, avis (réponses), cartes ENGIE du mois.
- `avis/` : avis publics des collègues avec réponses.
- `prix/` : seule, redirige vers `../#prix` ; avec `?embed=1`, c'est l'outil « détails de prix ».

## Où
- Dépôt GitHub `MikabouX/time2relax-web`, branche `main` (GitHub Pages, publié en 1–2 min).
  Dossier `conso-estimation-r8m3/`. SQL : `supabase/conso_prix.sql`, `supabase/conso_avis.sql`.
- Copie du SQL aussi dans `MikabouX/appli-pauses`, `docs/sql/2026-11-20-conso-prix.sql` (branche `v1.9`,
  puis fusionner `v1.9` dans `proto-partage` et pousser — consigne du CLAUDE.md de ce dépôt).
- Supabase : projet `gxftbzbvbveocwpdavtt` (clé publique dans les pages ; admin = compte Supabase de Michaël).
- Mac mini : `~/Claude/Tarifs/AAAA-MM/` (cartes PDF ENGIE du mois en cours seulement), `Tarifs/Concurrence/AAAA-MM/`,
  `Tarifs/a trier/` (dépôt de Michaël), `Tarifs/_outils/` (scripts de lecture des cartes).
- Archives (depuis le 2 décembre 2026) : OneDrive « Stock Claude/Tarifs/ » = `~/Library/CloudStorage/OneDrive-Personnel/Stock Claude/Tarifs/`
  (cartes ENGIE août 2025 → novembre 2026, Concurrence 2026-11, Synergrid). Chaque mois : déplacer le mois écoulé
  vers ce dossier (copie + contrôle md5, puis suppression sur le Mac avec l'accord de Michaël).
  Archive figée : `~/Claude/20261126 Simulateur énergie/`.

## Données (Supabase, tout en HTVA sauf `conso_detail` R)
- `conso_prix` (mois, segment R/P/*, type energie/reseau/taxes, energie e/g, cle, region, prix…) : prix
  agrégés par mois encodé (garde 17 mois, `conso_prix_purge`). RPC `conso_prix_get(p_mois)` → grd, prix, mois_dispo.
- `conso_formule` (mois, segment, energie, cle, param, k/j/n/x/t1/t2/t3 _a/_b, fixe_an, doc) :
  prix = a + b × indice (€/MWh) en c€/kWh HTVA ; param `FIXE` = prix fixe (b = 0).
  R : août 2025 → nov. 2026 ; P : mars → nov. 2026. `conso_indice(param, mois, valeur)` :
  ENDEX101, ZTP101, EPEXDAM, ZTPDAM. RPC `conso_formule_get()`.
- `conso_detail` (mois, segment, energie, region, data jsonb) : réseau + suppléments comme sur les fiches,
  valable jusqu'au suivant. data = {l: mise en page eW/eW25/eV/eB/gW/gV/gB, t: tableaux
  [[code, nom, [valeurs]]], p: [[titre, libellé, valeur]], v: énergie verte, s: fiche source, ht: true pour P}.
  R = valeurs TVAC des fiches ; P = HTVA. Réseau pro = réseau particulier hors TVA (vérifié).
- `conso_tarif_social`, `conso_grd`, `conso_cp` (+ `conso_cp_get`, `conso_cp_search`), `conso_avis`,
  `conso_prix_propositions`.

## Encoder un nouveau mois (skill « prix-engie-simulateur »)
1. Michaël télécharge les cartes du mois (bouton admin-prix) dans `Tarifs/a trier`.
2. Ranger par mois (`mv` d'après le suffixe `_AAAAMM.pdf`).
3. Particuliers : formules (`parse.py`, `fixe.py`), contrôle carte = formule × indice.
4. Pros : `python3 pro.py AAAAMM` (contrôle « True » partout), `detail.py` puis `pro_sql.py` → `pro.sql`.
5. Comparer au mois précédent ; n'écrire que ce qui change (`conso_detail` vaut jusqu'au suivant).
6. Écrire avec `execute_sql` (récap à Michaël ; pour les pros il a donné son accord permanent).
7. Indices : ENDEX101/ZTP101 du mois ; EPEXDAM/ZTPDAM connus en fin de mois (rappel le 1er).

- Outil 2 (`prix/`) : mois de signature propre à chaque énergie (le gaz suit l'élec tant qu'on ne l'a pas choisi) ; « Réseau et taxes : les derniers en date » (coché) sinon fiche choisie par énergie ; énergie verte liée au mois de signature (16/12/2026).

## Pièges vécus
- Les archives ENGIE (mois passés) refusent tout lien direct (401, anti-robot) : pas de liens d'archives
  dans l'outil, Michaël télécharge à la main sur engie.be. Ne jamais contourner.
- Le Mac n'a pas de réseau ni d'identifiants GitHub ; le container n'atteint pas supabase.co (tests avec mocks
  Playwright, voir `tests/` de la session).
- Impact (tri-horaire wallon) : PIC et MEDIUM = prix heures pleines, ECO = heures creuses.
- Tarif capacitaire flamand : minimum 2,5 kW, saisissable.
- Accise : moyenne pondérée par tranches selon la consommation ; pros : 1,11/0,90/0,83 c€ depuis nov. 2026.
- Fichiers envoyés au Mac : nom unique. `$HOME/work` du shell distant disparaît : garder les scripts dans `Tarifs/_outils`.

## Règles de Michaël
- Aucune donnée client. Textes très concis. Rien supprimé sans lui (déplacer dans `_A SUPPRIMER`).
- Ne pas télécharger les PDF ENGIE soi-même. Dynamic (quart d'heure) ignoré.

## Pistes
- Coefficients gaz : RESA, Fluvius, Sibelga ; secteur ORES de l'ouest du Brabant wallon à confirmer.
- Fiches pros Bruxelles de novembre (repris d'octobre avec la nouvelle accise).
- Mise à jour annuelle des profils Synergrid.

## Version mobile (time2relax.app/prix-mobile/)
- Fichier généré : `prix-mobile/index.html`. Après chaque modification de `conso-estimation-r8m3/index.html`, lancer `python3 tools/build_prix_mobile.py` puis committer les deux.
- Différences : sans outils TVA et HR helper, installable (manifest, sw.js et icônes dans `prix-mobile/`). Mise en page téléphone (barre d'onglets en bas, une colonne) seulement sous 820 px de large ; sur ordinateur, mise en page normale.
- Le script copie aussi `prix/` et `concurrence/` dans `prix-mobile/` (pour que tout reste dans la portée du service worker). Après une modification de ces pages, relancer le script.
- Hors ligne (`prix-mobile/sw.js`) : pages en cache ; réponses des rpc Supabase (POST) gardées dans le cache `prix-mobile-data` et resservies sans connexion ; à chaque activation, téléchargement d'avance de conso_prix_get (tous les mois), formules, détails, tarif social. Codes postaux hors ligne : `prix-mobile/cp.json` (copie de conso_cp et conso_cp_nom, 28/11/2026 ; à régénérer si ces tables changent). Bandeau jaune « Hors ligne » en haut. Changer `CACHE` (prix-mobile-vN) quand le sw.js change.
- Une balise `<base href="/conso-estimation-r8m3/">` fait pointer les sous-pages (prix, concurrence, avis) vers celles du simulateur.

## Concurrence
- Page `conso-estimation-r8m3/concurrence/` ; données dans `concurrence/cartes.json` (prix TVAC relevés sur les cartes, par région, élec et gaz ; ENGIE repris des cartes ENGIE).
- Cartes du mois : admin-prix/#concurrence → « Tout télécharger » (fonction Supabase `conc-cartes`, ZIP) ; Luminus à prendre via Chrome (son site refuse le serveur).
- Chaque ligne se termine par `[date de mise à jour, mois de la carte]` (affiché sous le contrat, orange si ancienne carte) : à actualiser à chaque relevé.

## Coefficient gaz (m³ → kWh)
- Table `conso_gaz_coef` (code postal → PCS moyen 12 mois de la station ORES, 12/2025 à 11/2026), rpc `conso_gaz_coef_get`. 267 codes postaux ; ailleurs 11,55 (moyenne).
- Sources : ORES `pcs-par-sra.xlsx` et carte des SRA d'octobre 2023. Détail : doc du projet claude.ai « ores-communes-coefficients ». Le coefficient de la facture prime (saisie à la main gardée).
- Correction par Michaël : admin-prix → « Codes postaux » (réseaux + coefficient ; rpc `conso_cp_admin_get/save`, journal `conso_cp_journal`). Coefficient saisi à la main : `station = ''`, à conserver lors d'un recalcul ORES. La liste hors ligne `prix-mobile/cp.json` ne suit pas : la régénérer (et changer CACHE dans sw.js).

## Icône (figée — ne plus jamais la changer)
Décision de Michaël (11/12/2026) : l'icône du simulateur est la **boîte à outils blanche avec éclair jaune sur fond bleu**
(`conso-estimation-r8m3/icon.svg`, `icon-32.png`, `icon-180.png` ; `prix-mobile/icon-180/192/512.png`).
Ne jamais la remplacer, même pour une autre page du site (sandwichs, Topo… gardent leurs propres icônes dans leur dossier).
Les liens portent `?v=2` pour forcer le rafraîchissement des caches.

## Changement des cartes ENGIE (préparé le 11/12/2026)
- **Injection** sur des fiches séparées : lignes `conso_prix` de type `injection` (électricité, par segment / région, même nom
  de contrat que la consommation) : prix de rachat simple / jour / nuit + redevance €/an. admin-prix : tableau « 1 bis. Injection ».
  Régularisation (outil 3, panneaux « injection ») : prix d'injection vide = fiche du contrat choisi (jour/nuit si bi-horaire) ;
  redevance payée une seule fois si même contrat ; case « Injection sur un autre contrat » = redevance d'injection en plus (prorata, TVA).
  Prix du mois : colonne « ☀️ Injection » dès qu'il y a des lignes d'injection (rachat le plus élevé en vert).
- **Tarif social** plus sur les cartes : `socFromCreg()` crée les lignes énergie « Tarif social » (R, 3 régions) depuis
  `conso_tarif_social` (trimestre du mois) quand le mois n'en a pas. Continuer à encoder chaque mois la ligne **taxes « Tarif social »**.
- Onglet **🏛️ CREG** (`cregDraw()`) : trimestre en cours HTVA / TVAC, évolution, trimestre suivant, historique, liens CREG.
- Tarif social écart (21/12) : deux cases par énergie, acompte tarif social (p30A*) et acompte Easy variable du mois (p30C*) ; on tape dans l'une, l'autre se calcule (Easy = soc × écart + fixe/12, min 5 € ; inverse = (Easy − fixe/12) ÷ écart). Flow affiché à côté. Mobile reconstruit, sw CACHE v13.

- 2026-12-21 : 4 pages (Simulation, Outils, Mails, Appels) : nav #pgnav à côté du ↺ ; les anciens volets (#outils, #mailPan, #topoPan) sont des pages entières via CSS ; body[data-page] ; #hash ; ↺ remet la page courante à zéro. Topo (hors embed) : mêmes onglets en liens + ↺ #hdrRaz ; ≥1400px VISION IP et FUNNEL toujours visibles (body.pgwide).
- 2026-12-21 : look plus convivial (CSS) des pages Outils/Mails/Appels (scopé body[data-page]) et de Topo ; la page Simulation et l'appli Time2Relax racine ne sont PAS touchées (demande de Michaël).
- 2026-12-21 : aide « ? » (#pgHelp, dialog #pgHelpDlg, texte par page) ; Outils groupés en rubriques (h3.tsec + style order) ; Appels : intitulés .sech (Dossier du client, Coordonnées), jauge sur la ligne du ⋮ en grand écran.
- 2026-12-21 : onglet unique « Concurrence et marché » (section .mar en data-zone=conc, zone 'mar' redirigée) ; Nouveautés = petit lien #newsLnk dans l'iframe concurrence (postMessage t2rNews) ; coordonnées fournisseurs repliées (#flT.nocoord, #coordTg) ; comparaisons repliées sauf le moins cher + ENGIE (plier(e), bouton .cmpTg par énergie).
- 2026-12-21 : Outils réorganisés en 3 rubriques (Montants, Dossier du client avec ENGIE, Pour moi avec fichier de simulation et liens) ; code postal centré en haut ; grille 3 colonnes ≥900px.
- 2026-12-21 : Enregistrer/Ouvrir une simulation déplacés de Outils vers la barre d'onglets de la page Simulation (.simfile2, mêmes ids).
- 2026-12-21 : /finjour.js (partagé) : confettis + message aléatoire à la fin de la journée (planning Calabrio sinon topo-jauge), une fois par jour (finjour-vu), dans les 3 h après la fin ; finJourneeTest() pour essayer ; inclus dans simulateur (donc prix-mobile) et Topo hors embed.
- 2026-12-21 : /jauge.js : jauge fine (7px) en bas de l'en-tête du simulateur sur toutes les pages, barbier après la fin, clic = régler les horaires (topo-jauge partagé). Topo : jauge affinée, masquée en mode intégré.
- 2026-12-21 : message de fin de journée adapté (finjour.js message()) : fêtes du jour (Noël, Nouvel An, Saint-Nicolas, Pâques…), veille de férié, vendredi/week-end, et avec planning : congés reconnus (planning.js CONGE, travail(), congeDemain(), prochain()) ; journee() ignore les congés. Test : finJourneeMessage('2026-12-24T17:00').
- 2026-12-21 : concurrence : toute la liste des fournisseurs (noms compris) repliée dans #flBox, bouton #coordTg « Voir les N fournisseurs ».
- 2026-12-22 : outil « Acompte → prix de l'énergie » (.tool.acpt, ids ac0/acT/acA/acR/acCp) sous la TVA dans une colonne .tcol : énergie TVAC = acompte − service × (1 + TVA 6/21 %).
- 2026-12-22 : 5e page « 🔌 Vianeo » (#vianeoPan/#vianeoBtn/#vianeoFrame, D.vianeo dans la nav, aide « ? »), voir vianeo/CLAUDEKEY.md.
- 2026-12-24 : actualité vide = energy-charts.info en panne et fonction conso-marche sans limite de temps (tout attendait). Version 2 : 8 s max par source, dernière version gardée (table conso_marche_cache), réessai après 10 min ; code de la fonction dans Supabase. Graphique « Cours au jour le jour » : + gaz belge ZTP (moyenne mensuelle ZTPDAM, en paliers ; pas de cours quotidien libre), message si une source est en panne. Articles IndexBox écartés.
- 2026-12-24 : le pulse Teams a sa propre case « Agile » dans Outils > Pour moi (.agtool), à côté de HR helper qui ne garde que les heures SDWorks.
- 2026-12-24 : boîte à outils sans trous : 4 colonnes indépendantes section.tz.tz1-4 (Montants, Tarif social, Dossier du client, Pour moi) dans .tools ; ≥1240 px 4 colonnes, 980-1239 3 + « Pour moi » en rangée, 700-979 2, sinon 1. Un nouvel outil = une div .tool dans la bonne section (plus de style order).
- 2026-12-30 : outil « Prix variable selon l'indice » (Outils, section .tz5 pleine largeur, ids pvx*, fonctions pvx*, état IXS) sur le modèle de l'Excel ENGIE CALCULATOR E / G : (a + b × indice) × TVA par mois depuis la signature, ou annuel (indice déduit de est_* / formule, cartes de nov. et déc. 2026 seulement). Indice modifiable pour simuler ; mois sans indice = dernier connu, « ! provisoire ». Injection : pas de formules en base, passer par « Autre formule ».

## 30/12/2026 : page publique `/comparateur/`
- Comparateur pour particuliers, sans rien d'interne : `index.html`, `style.css`, `page.js` (affichage), `calcul.js` (calculs seuls), polices locales. Aucune requête externe, rien d'enregistré.
- Données générées : après chaque mise à jour de `concurrence/cartes.json`, lancer `python3 tools/build_comparateur.py` puis pousser `comparateur/donnees.json`. Tarifs de réseau et taxes : `tools/comparateur_reseau.json` (à revoir en janvier, les tarifs changent).
- Encore cachée (`noindex, nofollow`) et sans lien depuis le site : retirer la balise seulement quand Michaël le demande.
- Aucun lien ni mention des pages de travail dans cette page. ENGIE y est un fournisseur comme un autre.

## 30/12/2026 : onglet gardé au rechargement
- Le rechargement automatique (`maj.js`) refermait Outils et Appels : `restaurer` recliquait sur le bouton du volet déjà rouvert par le `#` de l adresse. Le `#` suffit, ne plus recliquer. `restaurer` ne déclenche plus que le ↺ de la simulation.

## 30/12/2026 : ENTSO-E et EPEXDAM calculé
- Fonction Supabase `conso-marche` (versions 5 et 6, code dans Supabase : `index.ts`, `entsoe.ts`) : électricité belge = ENTSO-E (document A44, secret `ENTSOE_TOKEN`), sinon energy-charts. Moyenne par jour belge, gardée dans `conso_marche_cache` ; les trous des 60 derniers jours sont redemandés.
- `beMois` = moyenne simple des jours du mois. Comparé aux cartes ENGIE : sept. 156,41 et oct. 174,40 identiques ; nov. 233,65 au lieu de 232,86 (le 20/11 manque chez ENTSO-E). Déc. = 183,41, mois complet.
- Page : `ixCalc` donne cette moyenne pour EPEXDAM si l'indice du mois n'est pas encodé et que 10 jours sont connus (« ≈ calculé »). L'indice encodé dans `conso_indice` passe toujours avant : continuer à l'encoder depuis la carte ENGIE.
- ZTPDAM : pas de source quotidienne libre, reste au dernier indice connu.
- Gaz à titre informatif : lignes `ZTPDAM_INFO` / `ZTP101_INFO` dans `conso_indice` (source = « texte|lien »), renvoyées dans `infos` par `conso_formule_get`. Petite étiquette (source sous le « i ») dans « Prix variables » (gaz) et « Marché ». Saisies à la main, jamais dans les calculs sauf clic sur « Utiliser dans ce calcul ». L'encadré disparaît quand l'indice officiel du mois est encodé.

## 01/01/2027 : nouvelle gamme ENGIE et énergie verte comprise
- Prix fixes : « Easy fixe » et « Flextime fixe » (confirmé par Michaël). Flextime remplace Empower : électricité seule, 3 prix (`prix_t1` pleines, `prix_t2` creuses, `prix_t3` super-creuses, `prix_kwh` vide), pas pour les particuliers à Bruxelles. Clés : « Flextime fixe », « Flextime variable ».
- Énergie verte et cogénération comprises dans le prix du kWh des cartes dès janvier 2027 : laisser `vert_kwh` vide (ou 0). `vertInclus(mois)` évite de reprendre le coût d'un autre contrat. Contrat signé avant 2027 : énergie verte toujours à part (valeur de décembre 2026), voir `formSet`.
- Un prix fixe dure autant que le contrat : `dureePrix()` (1 an, 3 ans pour un particulier à Bruxelles).
- Contrats plus vendus (Empower…) : groupe « Plus en vente » des listes, repris de `conso_formule`. Ne pas supprimer ces formules.
- admin-prix : colonnes Flextime ajoutées, avertissement si une énergie verte est encodée à part en 2027. Liens des cartes : voir ci-dessous.
- Structure SQL inchangée.

## 01/01/2027 : nouveaux codes des cartes ENGIE (admin-prix, `PRODUITS`)
- Électricité `E_<PRODUIT>_<S>_RWB_C_<I|F>_<durée>_<V|B|W>_F_<O|I>` : `O` = prélèvement, `I` = injection (fiche séparée). Gaz `G_…_GREY_…_O`. Exceptions : Basic Online et Maison vide restent en `GREY` pour l'électricité aussi.
- Gamme : Easy var./fixe, Flow var./fixe (pas pour les particuliers à Bruxelles), Flextime var./fixe (élec, 12 mois, pas pour les particuliers à Bruxelles), Dynamic, Direct Online ; autres : Basic Online (R, V/W), Maison vide / Bâtiment vide. Empower et Tarif social retirés (plus de carte).
- Vérifié sur les 27 cartes particuliers Wallonie téléchargées le 01/01/2027. Pros et Bruxelles déduits du même schéma (36/48 mois pour les particuliers à Bruxelles) : 143 liens dont 24 « autres tarifs ».
- Encodage janvier 2027 (01/01) : contrats fixes, injection des fixes (Flextime : `prix_t1..t3`), réseau et taxes 2027. Variables, Dynamic, Basic Online et Maison vide attendent les indices officiels (4 janvier).
- Pros : l'énergie verte reste à part sur les cartes 2027 (`vert_kwh` : Wallonie 2,470, Flandre 1,459, Bruxelles 2,448). Particuliers : comprise.
- Cartes de janvier : les indices imprimés (ENDEX101 19,47 ; ZTP101 8,775 ; ZTPDAM 7,153 ; EPEXDAM 18,34 c€/kWh) gardent des libellés de novembre/décembre : provisoires.
