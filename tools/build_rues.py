#!/usr/bin/env python3
"""Rues par code postal pour Topo : topo/rues/NN.json = {"7390": ["Rue de la Gare", ["Rue X", "X-straat"], ...]}.
Source : Statbel, « Fichier d'adresses avec secteur statistique » (TXT dans un ZIP, colonnes séparées par |),
https://statbel.fgov.be/fr/open-data -> python3 tools/build_rues.py <fichier.zip|.txt> [dossier de sortie] ; --entete montre les colonnes."""
import csv, io, json, os, re, sys, zipfile
args = [a for a in sys.argv[1:] if not a.startswith('--')]; src = args[0]; out = args[1] if len(args) > 1 else os.path.join(os.path.dirname(__file__), '..', 'topo', 'rues')
if src.lower().endswith('.zip'):
    z = zipfile.ZipFile(src); nom = max(z.infolist(), key=lambda i: i.file_size).filename; brut = z.open(nom)
else: brut = open(src, 'rb')
csv.field_size_limit(10**7)
L = csv.reader(io.TextIOWrapper(brut, 'utf-8-sig', errors='replace', newline=''), delimiter='|', quoting=csv.QUOTE_MINIMAL)
H = [h.strip() for h in next(L)]
if '--entete' in sys.argv:
    print(H); [print(next(L)) for _ in range(3)]; sys.exit()
def col(*motifs):
    for m in motifs:
        c = [i for i, h in enumerate(H) if re.search(m, h, re.I)]
        if c: return c[0]
    return None
cp = col(r'^(cd_)?(post(al)?_?code|zip)', r'post.*(code|cd)|zip')
fr, nl, de = (col(r'(street|str|rue|road).*[_ ]%s$' % x, r'(street|str|rue).*%s' % x) for x in ('fr', 'nl', 'de'))
assert cp is not None and (fr is not None or nl is not None), H
print('colonnes :', H[cp], *[H[i] for i in (fr, nl, de) if i is not None])
def net(t):   # le fichier Statbel remplace « œ » et « ’ » par le caractère 0x1A à certains endroits
    t = re.sub(r"\b([dl])\x1a", r"\1'", t, flags=re.I); t = re.sub(r"\x1a(?=[a-zà-ÿ])", 'œ', t).replace('\x1a', "'")
    return re.sub(r'\s+', ' ', t).strip()
R = {}; vus = set(); K = [i for i in (cp, fr, nl, de) if i is not None]
for r in L:
    try: k = tuple([r[i] for i in K])
    except IndexError: continue
    if k in vus: continue
    vus.add(k)
    if not re.fullmatch(r'[1-9]\d{3}', r[cp].strip()): continue
    n = [net(r[i]) if i is not None else '' for i in (fr, nl, de)]
    n = [x for x in n if x and x.upper() != 'NULL']
    if n: R.setdefault(r[cp].strip(), set()).add((n[0], n[1] if len(n) > 1 and n[1] != n[0] else ''))
F = {}
for c, s in sorted(R.items()):
    avec = {a for a, b in s if b}
    F.setdefault(c[:2], {})[c] = [[a, b] if b else a for a, b in sorted(s) if b or a not in avec]
os.makedirs(out, exist_ok=True)
for k, d in F.items(): json.dump(d, open(os.path.join(out, k + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(R), 'codes postaux,', sum(map(len, R.values())), 'rues,', len(F), 'fichiers')
