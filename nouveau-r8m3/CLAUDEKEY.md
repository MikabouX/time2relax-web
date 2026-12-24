# CLAUDEKEY — Nouvelle page d'appel et Topo Admin simplifié (fiche de reprise pour Claude)

Dernière mise à jour : 24 décembre 2026. Michaël tutoie, parle français, veut des textes très concis et des changements testés.
Demande d'origine : une version beaucoup plus intuitive et organisée du simulateur, de Topo et des raisons d'appel, et un Topo Admin
réduit à la liste consultable et au top 3 ; puis « place-la sur une page annexe en gardant l'ancienne version ».

## Quoi
1. **Page d'appel** : https://time2relax.app/nouveau-r8m3/ — page à l'essai, non référencée. Ordre d'un appel : le client, sa question, la note, les raisons.
   Panneau bleu = l'appel (toujours visible), au milieu ce qu'on tape, à droite la réponse à donner. Jaune = étape suivante, orange = électricité, bleu = gaz.
2. **Topo Admin simplifié** : https://time2relax.app/nouveau-r8m3/admin/ — même connexion et mêmes données que `topo/admin/`.

**Les anciennes pages restent en ligne et ne changent pas** : `conso-estimation-r8m3/`, `topo/`, `topo/admin/`, `vianeo/`. Ne rien y toucher depuis ce dossier.

## Fichiers (vanilla JS, pas de compilation)
- `index.html` : gabarit de la page (`<script type="text/plain" id="gabarit">`) ; `appel.js` : état, données, valeurs du gabarit ; `appel.css`.
- `admin/index.html`, `admin/admin.js`, `admin/admin.css`.
- `moteur.js` : petit moteur d'affichage. `{{ valeur }}`, `<si v="…">`, `<pour l="…" en="x">`, `onClick/onChange/onKeyDown="{{ f }}"`, `foyer`, `montre`.
  Attributs entre guillemets doubles. `window.NV_TEST = true` signale les trous sans valeur.
- `calculs.js` : fonctions pures (prix, concurrents, régularisation mois par mois, plan, numéros, raisons, message du Topo) ; lisibles par Node.
- `donnees.js` : Supabase, mémoire de l'appareil, classement des raisons, copie, partage. `contenus.js` : liens ENGIE, contacts, lexique, phrases.
- `polices/` : Atkinson Hyperlegible Next, hébergée ici (licence OFL). Jamais de Google Fonts.
- Après un changement de JS ou de CSS : augmenter le `?v=` dans les deux `index.html` (sinon GitHub Pages garde 10 min l'ancien ; `maj.js` recharge alors les postes).

## Données
- Prix, tarif social, formules, coefficients, communes : mêmes fonctions que le simulateur (`conso_prix_get`, `conso_tarif_social_get`, `conso_formule_get`,
  `conso_gaz_coef_get`, `conso_cp_get`), `/prix-mobile/cp.json`, `/conso-estimation-r8m3/concurrence/cartes.json`. **Rien à encoder en plus chaque mois.**
- Contacts et liens : copiés dans `contenus.js`. S'ils changent dans l'ancienne page, les changer ici aussi.
- Topo : `topo_add`, `topo_del`, `topo_appel`, `topo_vente` avec le même `topo-appareil` ; envoi à « Copier la note » (ou à « Nouvel appel » si pas copié),
  puis seulement les différences. File d'attente si pas de réseau.
- **Mode « Essai » par défaut** : rien n'est envoyé au Topo. Pastille « Essai » → prénom + « Activer l'envoi » (par appareil, clé `nv-mode`).
  Un même appel encodé dans les deux pages compterait deux fois.
- Clés du navigateur : seulement `nv-…` (`nv-appel` appel en cours, `nv-jour` journée, `nv-file` envois, `nv-mode`, `nv-liens`, copies `nv-prix/form/soc/ref`),
  `nv-prec` en session. Les clés `topo…`, `vianeo…`, `cal…` sont lues, jamais modifiées (sauf `topo-appareil`, créée si absente).
- Topo Admin : `t2r_role` (`admin` = tout, `cheffe` = lecture seule), `topo_list`, `topo_ventes_list`, `topo_ref_get`, `topo_map_set`, `topo_admin_del`
  (envoyé quand « Annuler » a disparu). Session partagée avec l'ancien (`sessionStorage topo-admin`).

## Règles
- Site public : aucune donnée client sur le serveur ; nom, numéros et note jamais envoyés ; n° national et carte jamais gardés, même sur l'appareil.
- Adresses internes (intranet, ticket) jamais dans le code : sur le poste (`nv-liens`, sinon `vianeo-…`).
- Ne jamais contourner l'anti-robot d'ENGIE. Pas de compteur de visites ici.

## Pas encore refait : l'ancien outil s'ouvre par-dessus, déjà rempli
Panneaux solaires et batterie, appareils un par un, contrat changé en cours de période, facture à venir (`outil()` écrit `sessionStorage simu-maj`,
que l'ancien simulateur relit à l'ouverture). Absents : suggestions par IA, plusieurs EAN par énergie, fréquence des acomptes, photos des bornes Vianeo.

## Vérifié le 24 décembre 2026 (Playwright, vrais prix, serveur imité)
726 prix ENGIE, 1 368 prix de concurrents et 260 régularisations identiques à l'ancien simulateur (seule différence voulue : Dynamic n'a pas de gaz,
la nouvelle page l'écrit au lieu d'ajouter un gaz incomplet). Top 3, message et CSV identiques à l'ancien Topo Admin. 10 tailles d'écran, de 360 à 1920 px.

## Idées pour la suite
Si Michaël adopte la page : la mettre à la place de l'ancienne adresse (redirection), refaire les outils restants, puis retirer l'ancien code.
