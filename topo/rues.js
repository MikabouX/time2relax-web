// Recherche d'une rue dans un code postal : début du nom, fautes de frappe (distance de Damerau-Levenshtein) et sons proches (clé phonétique française).
// Données : topo/rues/NN.json (NN = 2 premiers chiffres du code postal), fabriquées par tools/build_rues.py. Tout se passe dans le navigateur.
(function(R){
  'use strict';
  var ABR = {r: 'rue', av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', bvd: 'boulevard', boul: 'boulevard', ch: 'chaussee', chee: 'chaussee', chssee: 'chaussee', pl: 'place', rte: 'route', all: 'allee', imp: 'impasse', sq: 'square', res: 'residence', st: 'saint', ste: 'sainte', dr: 'docteur', gen: 'general', prof: 'professeur', str: 'straat', stwg: 'steenweg'};
  var TYPES = {rue: 1, avenue: 1, boulevard: 1, chaussee: 1, place: 1, route: 1, allee: 1, impasse: 1, square: 1, residence: 1, chemin: 1, quai: 1, clos: 1, dreve: 1, sentier: 1, ruelle: 1, cite: 1, venelle: 1, cour: 1, voie: 1, rond: 1, point: 1};
  var ART = {de: 1, du: 1, des: 1, la: 1, le: 1, les: 1, l: 1, d: 1, a: 1, au: 1, aux: 1, et: 1, en: 1, van: 1, der: 1, den: 1, het: 1, t: 1};
  function norm(t){ return String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function mots(t){ return norm(t).split(' ').filter(Boolean).map(function(w, i){ return ABR[w] || w; }); }
  function coeur(m){ var c = m.filter(function(w){ return !TYPES[w] && !ART[w]; }); return c.length ? c : m; }
  // Clé phonétique d'un mot (sans accents) : deux écritures qui se prononcent pareil donnent la même clé
  function son(w){
    if (/\d/.test(w)) return w;
    return w.replace(/sch|sh|ch/g, 'C').replace(/ph/g, 'f').replace(/h/g, '')
      .replace(/([^aeiouy])\1+/g, '$1').replace(/(?:[tdpsxz]|es|ent)$/, function(x, i){ return i > 1 ? '' : x; })
      .replace(/gn/g, 'N').replace(/ill/g, 'i').replace(/eaux?|aux?|ault/g, 'o').replace(/oe?u/g, function(x){ return x === 'ou' ? 'U' : 'E'; }).replace(/eu/g, 'E')
      .replace(/(?:ain|ein|aim|in|im|yn|ym|un|um)(?![aeiouy])/g, 'I').replace(/(?:an|am|en|em)(?![aeiouy])/g, 'A').replace(/(?:on|om)(?![aeiouy])/g, 'O').replace(/oi|oy/g, 'wa')
      .replace(/ai|ei|ay|ey|er$|ez$|et$/g, 'e').replace(/sc(?=[eiyIE])/g, 's').replace(/c(?=[eiyIE])/g, 's').replace(/qu?|ck?|k/g, 'k')
      .replace(/gu(?=[eiyIE])/g, 'G').replace(/ge(?=[aoOAU])/g, 'j').replace(/g(?=[eiyIE])/g, 'j').replace(/G/g, 'g')
      .replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1').replace(/e$/, function(x, i){ return i > 1 ? '' : x; });
  }
  // Distance d'édition ; libre = la fin de b ne compte pas (l'utilisateur n'a pas fini d'écrire)
  function dist(a, b, libre){
    var n = a.length, m = b.length, p2 = null, p = [], c, i, j; for (j = 0; j <= m; j++) p[j] = j;
    for (i = 1; i <= n; i++){ c = [i];
      for (j = 1; j <= m; j++){ var k = a[i - 1] === b[j - 1] ? 0 : 1; c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + k); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); }
      p2 = p; p = c; }
    return libre ? Math.min.apply(null, p) : p[m];
  }
  function ecart(a, b, libre){ return a === b ? 0 : dist(a, b, libre) / Math.max(a.length, libre ? 1 : b.length, 1); }   // 0 = identique, 1 = tout différent
  function prep(nom){ var m = mots(nom), c = coeur(m); var b = m.filter(function(w){ return !TYPES[w]; }).join(''); return {n: m.join(' '), m: m, b: b, bs: son(b), c: c, j: c.join(''), s: c.map(son), sj: c.map(son).join('')}; }
  function comparer(q, x){   // q : saisie préparée ; note entre 0 (sans rapport) et 1 (exact)
    if (q.n === x.n) return 1;
    if (x.n.indexOf(q.n) === 0) return .97;
    if (q.c.every(function(w){ return x.m.some(function(y){ return y.indexOf(w) === 0; }); })) return .95 - .02 * Math.min(1, Math.abs(x.c.length - q.c.length)) - .001 * Math.min(9, Math.abs(x.j.length - q.j.length)) + (x.m[0] === q.m[0] ? .01 : 0);
    if (q.j.length < 3) return 0;
    var e = Math.min(ecart(q.j, x.j, true) + .02, ecart(q.sj, x.sj, true) + .03), t = 0, poids = 0;
    // noms écrits en un ou plusieurs mots (« van der velde » = « Vandervelde »)
    if (q.b.length > 4) x.c.forEach(function(y, k){ e = Math.min(e, ecart(q.b, y) + .03, ecart(q.bs, x.s[k]) + .04); });
    // mot à mot : l'ordre des mots ne compte pas
    q.c.forEach(function(w, i){ var b = 1; x.c.forEach(function(y, k){ b = Math.min(b, ecart(w, y, i === q.c.length - 1 && w.length > 3), ecart(q.s[i], x.s[k], false) + .02); }); t += b * w.length; poids += w.length; });
    e = Math.min(e, t / poids + .03);
    return Math.max(0, .9 - e) - .004 * Math.min(10, Math.abs(x.j.length - q.j.length)) + (x.m[0] === q.m[0] ? .01 : 0);
  }
  function typeProche(t){   // « shemain du flux », « chein du moulin » : le premier mot mal écrit redevient « chemin »
    var m = mots(t), w = m[0], b = null, d0 = 9; if (m.length < 2 || TYPES[w] || ART[w] || w.length < 3) return null;
    Object.keys(TYPES).forEach(function(k){ var d = son(k) === son(w) ? .5 : dist(w, k); if (d < d0){ d0 = d; b = k; } });
    return d0 <= (w.length > 5 ? 2 : 1) ? [b].concat(m.slice(1)).join(' ') : null;
  }
  function chercher(liste, saisie, max, large){   // large : candidats lointains, pour l'IA
    var q = prep(saisie), tp = typeProche(saisie), q2 = tp ? prep(tp) : null; if (!q.n || (q.c.length === 1 && TYPES[q.c[0]]) || q.j.length < 2) return [];
    return liste.map(function(r){ var f = function(x){ return x ? Math.max(comparer(q, x), q2 ? comparer(q2, x) - .01 : 0) : 0; }, a = f(r.p[0]), b = f(r.p[1]); return {nom: r.nom, alt: r.alt, v: Math.max(a, b), parAlt: b > a}; })
      .filter(function(r){ return r.v >= (large ? .2 : .56); }).sort(function(a, b){ return b.v - a.v || a.nom.localeCompare(b.nom, 'fr'); })
      .filter(function(r, i, t){ return large || r.v >= t[0].v - .22; }).slice(0, max || 6);
  }
  function preparer(l){ return l.map(function(x){ var a = typeof x === 'string' ? [x] : x; return {nom: a[0], alt: a[1] || '', p: a.map(prep)}; }); }
  var FIC = {}, CP = {};
  function charger(cp){   // liste préparée du code postal, ou null s'il n'y a pas de données
    if (CP[cp]) return Promise.resolve(CP[cp]); var k = cp.slice(0, 2);
    FIC[k] = FIC[k] || fetch('rues/' + k + '.json').then(function(r){ if (r.status === 404) return {}; if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function(e){ delete FIC[k]; throw e; });
    return FIC[k].then(function(d){ return d[cp] ? (CP[cp] = preparer(d[cp])) : null; });
  }
  R.RUES = {chercher: chercher, preparer: preparer, charger: charger, norm: function(t){ return mots(t).join(' '); }, son: son};
})(typeof window === 'undefined' ? module.exports : window);
