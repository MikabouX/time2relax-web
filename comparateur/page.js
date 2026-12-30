(function(){
  'use strict';
  var C = window.CALCUL, D = null, CP = null, NOMS = [], $ = function(i){ return document.getElementById(i); };
  var E = {grd: {e: 'ores', g: 'ores'}, region: 'Wallonie', cp: '', nom: '', voir: 'e', pris: {e: null, g: null}, tout: false};
  var NOM = {e: 'électricité', g: 'gaz'};
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function n0(x){ return Math.round(x).toLocaleString('fr-BE'); }
  function n2(x){ return x.toLocaleString('fr-BE', {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
  function lire(id){ var v = String($(id).value).replace(/[\s€]/g, '').replace(',', '.'); return /^\d*\.?\d+$/.test(v) ? +v : null; }
  function sans(t){ return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function coche(n){ return document.querySelector('input[name=' + n + ']:checked').value; }
  function moisTxt(m){ return new Date(m + '-15T12:00:00').toLocaleDateString('fr-BE', {month: 'long', year: 'numeric'}); }
  function grd(en){ return D.grd.filter(function(g){ return g.id === E.grd[en]; })[0]; }
  function energies(){ var v = coche('en'); return v === 'eg' ? ['e', 'g'] : [v]; }
  function cle(of){ return of.f + '|' + of.c + '|' + of.type; }

  // ---------- Compteur ----------
  function compteur(v){
    var t = String(Math.min(99999, Math.round(v))).padStart(5, '0'), z = $('tambours');
    if (!z.children.length) z.innerHTML = '01234'.replace(/./g, '<div class="tambour"><i>' + '0123456789'.replace(/./g, '<span>$&</span>') + '</i></div>');
    t.split('').forEach(function(c, k){ z.children[k].firstChild.style.transform = 'translateY(-' + (+c * 10) + '%)'; });
  }

  // ---------- Commune et gestionnaire de réseau ----------
  function proposer(){
    var q = sans($('lieu').value), l = [], z = $('lieux'); E.i = -1;
    if (q.length >= 2 && CP) l = /^\d/.test(q) ? NOMS.filter(function(x){ return x.cp.indexOf(q) === 0; }) : NOMS.filter(function(x){ return x.s.indexOf(q) === 0; }).concat(NOMS.filter(function(x){ return x.s.indexOf(' ' + q) > 0; }));
    l = l.slice(0, 12); z.innerHTML = l.map(function(x, k){ return '<li role="option" id="lx' + k + '" data-cp="' + x.cp + '" data-n="' + esc(x.n) + '" aria-selected="false">' + x.cp + ' ' + esc(x.n) + '</li>'; }).join('');
    z.hidden = !l.length; $('lieu').setAttribute('aria-expanded', l.length ? 'true' : 'false'); $('lieu').removeAttribute('aria-activedescendant');
    if (/^\d{4}$/.test(q)){ if (CP && CP[q]){ if (l.length === 1) return choisir(q, l[0].n); if (E.cp !== q) poser(q, ''); } else if (CP) dire('Ce code postal n\'existe pas dans notre liste. Essayez avec le nom de la commune.'); }
  }
  function fermer(){ $('lieux').hidden = true; $('lieu').setAttribute('aria-expanded', 'false'); }
  function choisir(cp, nom){ $('lieu').value = cp + ' ' + nom; fermer(); poser(cp, nom); }
  function dire(t){ $('lieuDit').textContent = t; }
  function poser(cp, nom){
    var x = CP[cp]; E.cp = cp; E.nom = nom || x.n[0] || '';
    E.grd = {e: x.e[0] || null, g: x.g[0] || null}; var g = grd('e') || grd('g'); E.region = g.region; E.tout = false;
    var h = '';
    ['e', 'g'].forEach(function(en){ if (x[en].length > 1) h += '<label for="gx' + en + '">Plusieurs réseaux d' + (en === 'e' ? '\'électricité' : 'e gaz') + ' ici. Le vôtre est sur votre facture :</label><select id="gx' + en + '" data-g="' + en + '">' + x[en].map(function(i){ var k = D.grd.filter(function(z){ return z.id === i; })[0]; return '<option value="' + i + '">' + esc(k ? k.nom : i) + '</option>'; }).join('') + '</select>'; });
    $('grdChoix').innerHTML = h; dire(E.region + '. Réseau : ' + [grd('e') ? grd('e').nom + ' (électricité)' : '', grd('g') ? grd('g').nom + ' (gaz)' : 'pas de gaz naturel'].filter(Boolean).join(', ') + '.');
    maj();
  }

  // ---------- Consommation ----------
  function logement(){ return {pers: +$('pers').value, m2: +$('m2').value, iso: $('iso').value, chauffe: $('chauffe').value, eau: $('eau').value, km: +$('km').value || 0, kwc: +$('kwc').value || 0}; }
  function estimer(){ var r = C.estimer(logement()); $('ke').value = r.e; $('kg').value = r.g; }
  function options(en){ return {grd: E.grd[en], kwh: Math.max(0, +$(en === 'e' ? 'ke' : 'kg').value || 0), bi: $('bi').value === '1', nuit: +$('nuit').value, promo: $('promo').checked, type: $('type').value}; }

  // ---------- Affichage ----------
  function choisie(en){   // l'offre retenue pour cette énergie : celle que la personne a prise, sinon la moins chère sans condition
    var o = options(en); if (!E.grd[en] || !o.kwh) return null; var l;
    if (E.pris[en]){ o.type = 'tous'; l = C.classer(D, en, o).filter(function(x){ return cle(x.of) === E.pris[en]; })[0]; if (l) return l; E.pris[en] = null; o = options(en); }
    l = C.classer(D, en, o); return l.filter(function(x){ return !C.sousCondition(x.of); })[0] || l[0] || null;
  }
  function maj(){
    if (!D) return; var es = energies(), est = coche('mode') === 'est';
    $('mEst').hidden = !est; if (est) estimer();
    $('persV').textContent = $('pers').value === '5' ? '5 et +' : $('pers').value; $('m2V').textContent = $('m2').value + ' m²'; $('nuitV').textContent = $('nuit').value + ' %';
    document.querySelector('.kwh .e').hidden = es.indexOf('e') < 0; document.querySelector('.kwh .g').hidden = es.indexOf('g') < 0; document.querySelector('.kwh').classList.toggle('seul', es.length === 1);
    $('cptBox').hidden = es.indexOf('e') < 0; $('nuitBox').hidden = $('bi').value !== '1';
    $('kwhDit').textContent = est ? 'Estimation. Vous pouvez corriger ces chiffres avec ceux de votre dernier décompte.' : 'Le total des 12 derniers mois, sur votre décompte annuel. Un m³ de gaz vaut environ 11,5 kWh.';
    if (es.indexOf(E.voir) < 0) E.voir = es[0];
    document.querySelector('.onglets').hidden = es.length < 2;
    document.querySelectorAll('[data-voir]').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.voir === E.voir ? 'true' : 'false'); });
    var R = {}; es.forEach(function(en){ R[en] = choisie(en); });
    var tot = es.reduce(function(s, en){ return s + (R[en] ? R[en].total : 0); }, 0);
    compteur(tot); var quoi = es.filter(function(en){ return R[en]; }).map(function(en){ return R[en].of.f + ' ' + R[en].of.c + ' en ' + NOM[en]; }).join(' et ');
    var auto = es.every(function(en){ return !E.pris[en]; });
    $('cptDit').textContent = quoi ? 'Avec ' + quoi + (auto ? ', le moins cher sans condition particulière' : '') + (E.cp ? ', à ' + E.nom : ', exemple en Wallonie') + '.' : 'Indiquez une consommation pour voir un montant.';
    $('compteur').setAttribute('aria-label', n0(tot) + ' euros par an');
    liste(R); parts(es, R, tot); acompte(es, R, tot); reseau(es);
  }
  function fournisseurs(){   // la liste suit la région ; le filtre ne change que l'affichage, pas le contrat retenu
    var v = $('four').value, x = D.offres[E.region], L = [];
    ['e', 'g'].forEach(function(en){ (x[en] || []).forEach(function(o){ if (L.indexOf(o.f) < 0) L.push(o.f); }); }); L.sort(function(a, b){ return a.localeCompare(b, 'fr'); });
    $('four').innerHTML = '<option value="">tous</option>' + L.map(function(f){ return '<option>' + esc(f) + '</option>'; }).join(''); $('four').value = L.indexOf(v) < 0 ? '' : v; return $('four').value;
  }
  function liste(R){
    var four = fournisseurs();
    var en = E.voir, z = $('liste'), o = options(en); z.classList.toggle('g', en === 'g');
    if (!E.grd[en]){ z.innerHTML = '<li class="vide">Pas de réseau de gaz naturel connu à ' + esc(E.nom) + '.</li>'; $('plus').hidden = true; $('offresDit').textContent = ''; $('notes').textContent = ''; return; }
    if (!o.kwh){ z.innerHTML = '<li class="vide">Indiquez votre consommation ' + (en === 'e' ? 'd\'électricité' : 'de gaz') + ' pour voir les contrats.</li>'; $('plus').hidden = true; $('offresDit').textContent = ''; $('notes').textContent = ''; return; }
    var L = C.classer(D, en, o), p = R[en] ? cle(R[en].of) : '', m = mien(en, o), max = L.length ? L[L.length - 1].total : 1;
    var b = L.filter(function(l){ return !C.sousCondition(l.of); })[0]; if (four) L = L.filter(function(l){ return l.of.f === four; });
    if (m){ max = Math.max(max, m.total); L.push(m); L.sort(function(a, b){ return a.total - b.total; }); }
    $('offresDit').textContent = 'Pour ' + n0(o.kwh) + ' kWh ' + (en === 'e' ? 'd\'électricité' : 'de gaz') + ' par an ' + (E.cp ? 'à ' + E.nom : 'en Wallonie (indiquez votre commune pour un calcul juste)') + ', prix de ' + moisTxt(D.mois) + '.';
    var vus = E.tout ? L : L.filter(function(l, k){ return k < 6 || l.mien || cle(l.of) === p; });
    z.innerHTML = vus.map(function(l){
      var f = l.of; if (l.mien) return '<li class="mien"><div><h3>Votre contrat actuel</h3><p>' + n2(l.prix) + ' c€/kWh, redevance ' + n0(f.red) + ' €</p><div class="barre"><i style="width:' + (100 * l.total / max) + '%"></i></div></div><div class="montant"><b>' + n0(l.total) + ' €</b><small>' + n0(l.total / 12) + ' € par mois</small></div><span></span></li>';
      var pris = cle(f) === p, d = [f.type[0].toUpperCase() + f.type.slice(1) + (f.duree ? ', ' + f.duree : ''), (f.est ? 'environ ' : '') + n2(l.prix) + ' c€/kWh', 'redevance ' + n0(f.red) + ' €'].join(', ');
      var x = f.promo && o.promo ? f.promo.t : '', r = [f.rem, x, f.carte !== D.mois ? 'prix de ' + moisTxt(f.carte) : ''].filter(Boolean).join('. ');
      return '<li' + (pris ? ' class="pris"' : '') + '><div><h3>' + esc(f.f) + ' ' + esc(f.c) + '</h3><p>' + esc(d) + '</p>' + (r ? '<p' + (C.sousCondition(f) ? ' class="cond"' : '') + '>' + esc(r) + '</p>' : '') + '<div class="barre"><i style="width:' + (100 * l.total / max) + '%"></i></div></div><div class="montant"><b>' + n0(l.total) + ' €</b><small>' + n0(l.total / 12) + ' € par mois</small></div><button type="button" data-prend="' + esc(cle(f)) + '" aria-pressed="' + pris + '" aria-label="' + (pris ? 'Retenu' : 'Retenir') + ' : ' + esc(f.f + ' ' + f.c) + '">' + (pris ? 'Retenu' : 'Retenir') + '</button></li>';
    }).join('') || '<li class="vide">' + (four ? 'Pas de contrat ' + (en === 'e' ? 'd\'électricité' : 'de gaz') + ' de ce type chez ' + esc(four) + ' ici.' : 'Aucun contrat de ce type dans cette région.') + '</li>';
    $('plus').hidden = L.length <= 6; $('plus').textContent = E.tout ? 'Montrer seulement les premiers' : 'Montrer les ' + (L.length - (m ? 1 : 0)) + ' contrats';
    $('notes').textContent = [D.notes[E.region], D.partiel].filter(Boolean).join(' ');
    $('mVertBox').hidden = en === 'g';
    $('mDit').textContent = !m ? '' : b && b.total < m.total - 5 ? 'Votre contrat revient à ' + n0(m.total) + ' € par an. Le moins cher sans condition, ' + b.of.f + ' ' + b.of.c + ', coûterait ' + n0(m.total - b.total) + ' € de moins.' : 'Votre contrat revient à ' + n0(m.total) + ' € par an. Aucune offre sans condition n\'est nettement moins chère : gardez-le.';
  }
  function mien(en, o){ var k = lire('mPrix'); if (k === null || k <= 0) return null; var l = C.chiffrer(D, en, {f: '', c: 'mien', type: 'fixe', red: lire('mRed') || 0, k: k, j: null, n: null, vert: en === 'e' ? lire('mVert') || 0 : 0}, o); if (l) l.mien = true; return l; }
  function parts(es, R, tot){
    var h = '', four = 0;
    es.forEach(function(en){
      var l = R[en]; if (!l) return; four += l.energie + l.verte;
      var P = [['Énergie et redevance', l.energie, en === 'e' ? 'var(--elec)' : 'var(--gaz)'], ['Énergie verte', l.verte, 'var(--vert)'], ['Réseau', l.reseau, 'var(--reseau)'], ['Taxes et accises', l.taxes, 'var(--taxes)']].filter(function(x){ return x[1] > 0.5; });
      h += '<div class="part"><h3>' + (en === 'e' ? 'Électricité' : 'Gaz') + ', ' + n0(l.total) + ' € par an</h3><div class="pile" aria-hidden="true">' + P.map(function(x){ return '<i style="width:' + (100 * x[1] / l.total) + '%;background:' + x[2] + '"></i>'; }).join('') + '</div><ul class="cles">' + P.map(function(x){ return '<li><i style="background:' + x[2] + '"></i><span>' + x[0] + '</span><b>' + n0(x[1]) + ' € (' + Math.round(100 * x[1] / l.total) + ' %)</b></li>'; }).join('') + '</ul></div>';
    });
    $('parts').innerHTML = h; $('partDit').textContent = tot ? 'Changer de fournisseur ne joue que sur l\'énergie et l\'énergie verte, soit ' + Math.round(100 * four / tot) + ' % de ce total. Le reste dépend de votre adresse et de votre consommation.' : '';
  }
  function acompte(es, R, tot){
    $('acDit').textContent = tot ? 'Avec les contrats retenus, comptez ' + n0(Math.ceil(tot / 12)) + ' € par mois.' : ''; var a = lire('acPaye'), z = $('acRes');
    if (a === null || !tot){ z.textContent = ''; return; }
    var d = a * 12 - tot, t = Math.abs(d) < 60 ? 'Votre acompte colle à cette consommation.' : d > 0 ? 'Vous payez environ ' + n0(d) + ' € de trop sur un an. Ce montant vous reviendrait au décompte.' : 'Il manquerait environ ' + n0(-d) + ' € au décompte annuel.';
    if (es.length === 1 && R[es[0]]) t += ' ' + n0(a) + ' € par mois couvrent ' + n0(C.couverts(R[es[0]], a)) + ' kWh par an.';
    z.textContent = t;
  }
  function reseau(es){
    var h = ['e', 'g'].map(function(en){ return E.grd[en] ? grd(en) : null; }).filter(function(g, i, t){ return g && t.indexOf(g) === i; }).map(function(g){ return '<p><b>' + esc(g.nom) + '</b> gère le réseau et les compteurs' + (E.cp ? ' à ' + esc(E.nom) : '') + '. Pour une panne, un relevé ou un déplacement de compteur, c\'est lui qu\'il faut appeler, pas le fournisseur : <a href="tel:+32' + g.tel.replace(/\s/g, '').slice(1) + '">' + g.tel + '</a>, <a href="https://www.' + g.site + '" target="_blank" rel="noopener">' + g.site + '</a>.</p>'; }).join('');
    if (D.releve[E.cp]) h += '<p>Relevé annuel des compteurs à ' + esc(E.nom) + ' : ' + D.releve[E.cp] + ', selon le calendrier de Sibelga.</p>';
    $('reseauBox').innerHTML = h;
  }
  function formule(){ var a = lire('fa'), b = lire('fb'), i = lire('fi'); if (a === null || b === null || i === null){ $('fDit').textContent = ''; return; } var p = a + b * i; $('fDit').innerHTML = n2(a) + ' + ' + b.toLocaleString('fr-BE', {maximumFractionDigits: 4}) + ' × ' + n2(i) + ' = <b>' + n2(p) + ' c€/kWh</b> hors TVA, soit <b>' + n2(p * C.TVA) + ' c€/kWh</b> avec la TVA de 6 %.'; }

  // ---------- Gestes ----------
  $('lieu').addEventListener('input', proposer);
  $('lieu').addEventListener('focus', function(){ this.select(); });
  $('lieu').addEventListener('keydown', function(e){
    var l = $('lieux').children; if (e.key === 'Escape') return fermer(); if (e.key === 'Enter'){ e.preventDefault(); var x = l[Math.max(0, E.i)]; if (x && !$('lieux').hidden) choisir(x.dataset.cp, x.dataset.n); return; }
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !l.length) return; e.preventDefault(); E.i = (E.i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length;
    [].forEach.call(l, function(y, k){ y.setAttribute('aria-selected', k === E.i ? 'true' : 'false'); }); l[E.i].scrollIntoView({block: 'nearest'}); this.setAttribute('aria-activedescendant', 'lx' + E.i);
  });
  $('lieu').addEventListener('blur', function(){ setTimeout(fermer, 150); });
  $('lieux').addEventListener('mousedown', function(e){ var x = e.target.closest('li'); if (x){ e.preventDefault(); choisir(x.dataset.cp, x.dataset.n); } });
  $('grdChoix').addEventListener('change', function(e){ E.grd[e.target.dataset.g] = e.target.value; maj(); });
  $('vous').addEventListener('submit', function(e){ e.preventDefault(); });
  $('vous').addEventListener('input', function(e){
    if (e.target.id === 'lieu' || e.target.dataset.g) return;
    if (e.target.id === 'ke' || e.target.id === 'kg') document.querySelector('input[name=mode][value=sais]').checked = true;
    if (e.target.name === 'en'){ E.tout = false; }
    maj();
  });
  ['type', 'promo'].forEach(function(i){ $(i).addEventListener('change', function(){ if (i === 'type') E.pris[E.voir] = null; maj(); }); });
  ['mPrix', 'mRed', 'mVert', 'acPaye'].forEach(function(i){ $(i).addEventListener('input', maj); });
  ['fa', 'fb', 'fi'].forEach(function(i){ $(i).addEventListener('input', formule); });
  document.querySelector('.onglets').addEventListener('click', function(e){ var b = e.target.closest('[data-voir]'); if (b){ E.voir = b.dataset.voir; E.tout = false; ['mPrix', 'mRed', 'mVert'].forEach(function(i){ $(i).value = ''; }); maj(); } });
  $('liste').addEventListener('click', function(e){ var b = e.target.closest('[data-prend]'); if (!b) return; E.pris[E.voir] = E.pris[E.voir] === b.dataset.prend ? null : b.dataset.prend; var c = b.dataset.prend; maj(); var n = [].filter.call(document.querySelectorAll('[data-prend]'), function(x){ return x.dataset.prend === c; })[0]; if (n) n.focus({preventScroll: true}); });
  $('four').addEventListener('change', function(){ E.tout = false; maj(); });
  $('plus').addEventListener('click', function(){ E.tout = !E.tout; maj(); });

  compteur(0);
  Promise.all(['donnees.json', 'cp.json'].map(function(u){ return fetch(u).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); }); })).then(function(r){
    D = r[0]; CP = r[1]; Object.keys(CP).forEach(function(c){ CP[c].n.forEach(function(n){ NOMS.push({cp: c, n: n, s: sans(n)}); }); });
    var a = new Date().toISOString().slice(0, 7), vieux = a > D.mois;
    $('srcDit').textContent = 'Prix relevés sur les cartes tarifaires publiques des fournisseurs, ' + moisTxt(D.mois) + ' (relevé du ' + D.maj + '). Tarifs de réseau, taxes et accises : ' + moisTxt(D.reseauMois) + '.' + (vieux ? ' Attention : de nouvelles cartes sont sans doute parues depuis.' : '');
    maj(); if ($('lieu').value) proposer();
  }).catch(function(){ $('liste').innerHTML = '<li class="vide">Les prix n\'ont pas pu être chargés. Vérifiez votre connexion, puis rechargez la page.</li>'; $('cptDit').textContent = ''; });
})();
