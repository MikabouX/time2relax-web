#!/usr/bin/env python3
"""Données de la page publique time2relax.app/comparateur/ (comparateur/donnees.json et cp.json).
Chaque mois : 1) mettre à jour concurrence/cartes.json comme d'habitude ; 2) recopier dans tools/comparateur_reseau.json
les lignes « reseau » et « taxes » (segment R) de conso_prix, HTVA ; 3) python3 tools/build_comparateur.py.
N'y mettre que des informations publiques (cartes tarifaires, gestionnaires de réseau, régulateurs)."""
import json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
c = json.load(open(R / 'conso-estimation-r8m3/concurrence/cartes.json', encoding='utf-8')); n = json.load(open(R / 'tools/comparateur_reseau.json', encoding='utf-8')); p = json.load(open(R / 'prix-mobile/cp.json', encoding='utf-8'))
K = ['f', 'c', 'type', 'duree', 'red', 'k', 'j', 'n', 'x', 'vert', 'est', 'promo', 'rem']
off = {r: {e: [dict(zip(K, l), carte=l[13][1]) for l in L] for e, L in x.items()} for r, x in c['regions'].items()}
json.dump({'mois': c['mois'], 'maj': c['maj'], 'offres': off, 'notes': c['note_regions'], 'partiel': c['partiel'], 'reseauMois': n['mois'],
  'grd': [dict(zip(['id', 'nom', 'region', 'e', 'g', 'tel', 'site'], g)) for g in n['grd']], 'taxes': n['taxes'], 'releve': n['releve']}, open(R / 'comparateur/donnees.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
cp = {}
for code, en, g in p['g']: cp.setdefault(str(code), {'e': [], 'g': [], 'n': []})[en].append(g)
for code, nom, com in p['n']:
    if str(code) in cp and nom not in cp[str(code)]['n']: cp[str(code)]['n'].append(nom)
json.dump(cp, open(R / 'comparateur/cp.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(c['mois'], {r: {e: len(L) for e, L in x.items()} for r, x in off.items()}, len(cp), 'codes postaux')
