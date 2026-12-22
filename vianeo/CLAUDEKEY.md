# Vianeo (recharge de véhicules électriques ENGIE) — fiche d'appel
- Page : /vianeo/ (onglet « 🔌 Vianeo » du simulateur, à gauche d'Appels ; iframe #vianeoFrame → /vianeo/?embed=1).
- Tout est local (localStorage vianeo, vianeo-qt, vianeo-gf) ; rien n'est envoyé.
- Amazon Connect : on colle le texte copié dans #acIn → Interaction ID (UUID) et téléphone extraits (lireConnect). Lecture directe d'Amazon Connect impossible depuis le site (autre domaine) : collage.
- Chargeurs multiples (F.chg, ✕ / ＋, collage multiple séparé), localisation + lien Google Maps, lien Greenflux réglable (⚙️, à mettre à la bonne adresse).
- Phrases toutes faites (QT0, modifiables ✏️) ajoutées à la note ; 📋 Copier la fiche ; RàZ (window.vianeoRaz, aussi ↺ du simulateur).
- 2026-12-22 : création.
- 2026-12-22 : bandeau « EN TEST · déploiement en cours » et cordon de chantier jaune/noir (.travaux) autour de la zone ; à retirer au lancement.
- 2026-12-22 : code chargeur = 6 chiffres-2 chiffres(-1 chiffre) : validation (input.bad), mise en forme auto (12345601 → 123456-01), extraction des codes dans tout texte collé (codesDans, aussi depuis la case Amazon Connect).
- 2026-12-22 : codes chargeur mis en forme pendant la frappe (tirets après 6 et 8 chiffres, pas pendant l'effacement).
