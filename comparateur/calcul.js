// Calculs de la page /comparateur/ : sans affichage, donc testables à part. Prix en c€/kWh TVAC, montants en € par an.
(function(X){
  'use strict';
  var TVA = 1.06;
  // Estimation : ordres de grandeur publiés (voir « Sources et méthode »), calée sur un ménage belge moyen (3 500 kWh d'électricité, 18 000 kWh de gaz).
  var P = {base: [0, 1200, 2350, 3200, 3500, 4200], m2: {bonne: 60, moyenne: 120, faible: 180}, eauElec: 640, rendement: 0.9, eauGaz: 800, cop: 3, ve: 18, pv: 900, auto: 0.3};
  function c100(x){ return Math.round(x / 100) * 100; }
  function estimer(o){
    var n = Math.min(5, Math.max(1, o.pers)), chaleur = o.m2 * P.m2[o.iso], L = [['Vie courante, ' + n + (n === 5 ? ' personnes ou plus' : n > 1 ? ' personnes' : ' personne'), P.base[n], 0]];
    if (o.chauffe === 'gaz') L.push(['Chauffage au gaz', 0, chaleur]);
    if (o.chauffe === 'elec') L.push(['Chauffage électrique', chaleur * P.rendement, 0]);
    if (o.chauffe === 'pac') L.push(['Pompe à chaleur', chaleur * P.rendement / P.cop, 0]);
    if (o.eau === 'gaz') L.push(['Eau chaude au gaz', 0, n * P.eauGaz]);
    if (o.eau === 'elec') L.push(['Boiler électrique', n * P.eauElec, 0]);
    if (o.km > 0) L.push(['Voiture électrique chargée à la maison', o.km * P.ve / 100, 0]);
    var e = L.reduce(function(s, x){ return s + x[1]; }, 0), g = L.reduce(function(s, x){ return s + x[2]; }, 0);
    if (o.kwc > 0){ var a = Math.min(e * 0.8, o.kwc * P.pv * P.auto); L.push(['Panneaux solaires consommés sur place', -a, 0]); e -= a; }
    return {e: c100(e), g: c100(g), lignes: L};
  }
  // Une offre pour une consommation donnée, avec le détail de la facture
  function chiffrer(D, en, of, o){
    var g = D.grd.filter(function(x){ return x.id === o.grd; })[0], r = g && g[en], t = g && D.taxes[g.region][en], kwh = o.kwh; if (!r || !t) return null;
    var bi = en === 'e' && o.bi, nuit = bi ? o.nuit / 100 : 0;
    function mix(j, n, k){ j = j == null ? k : j; n = n == null ? k : n; return j * (1 - nuit) + n * nuit; }
    var prix = bi && of.type !== 'dynamique' ? mix(of.j, of.n, of.k) : of.k, vert = of.vert || 0, energie = prix * kwh / 100 + of.red, verte = vert * kwh / 100, promo = 0, pr = of.promo;
    if (o.promo && pr) promo = Math.min(energie, ((pr.k || 0) + (pr.p ? (prix + vert) * pr.p / 100 : 0)) * kwh / 100 + (pr.f || 0) + (pr.n || 0) * of.k / 100);
    var rk = (bi ? mix(r.j, r.n, r.k) : r.k) * TVA, tk = t.k * TVA, reseau = rk * kwh / 100 + r.f * TVA, taxes = tk * kwh / 100 + t.f * TVA;
    return {of: of, energie: energie - promo, verte: verte, reseau: reseau, taxes: taxes, promo: promo, total: energie - promo + verte + reseau + taxes, unit: prix + vert + rk + tk, fixe: of.red + (r.f + t.f) * TVA, prix: prix};
  }
  function sousCondition(of){ return /voiture électrique|compteur communicant|avec le contrat/i.test(of.rem || ''); }
  function classer(D, en, o){
    var g = D.grd.filter(function(x){ return x.id === o.grd; })[0]; if (!g) return [];
    return (D.offres[g.region][en] || []).filter(function(x){ return o.type === 'tous' ? true : o.type === 'fv' ? x.type !== 'dynamique' : x.type === o.type; })
      .map(function(x){ return chiffrer(D, en, x, o); }).filter(Boolean).sort(function(a, b){ return a.total - b.total; });
  }
  // kWh par an couverts par un acompte mensuel
  function couverts(l, acompte){ return Math.max(0, (acompte * 12 - l.fixe + (l.promo || 0)) / l.unit * 100); }
  X.CALCUL = {estimer: estimer, chiffrer: chiffrer, classer: classer, couverts: couverts, sousCondition: sousCondition, P: P, TVA: TVA};
})(typeof window === 'undefined' ? module.exports : window);
