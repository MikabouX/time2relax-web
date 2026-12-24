/* Calculs de la nouvelle page d'appel : fonctions pures (aucun affichage, aucun réseau), aussi lisibles par Node pour les essais.
   Les montants suivent le simulateur (conso-estimation-r8m3) : énergie + énergie verte + réseau + taxes, puis TVA. */
(function (g) {
  'use strict';
  const C = {};

  // ---------- Textes et nombres ----------
  const NB = C.NB = '\u00a0';
  C.sa = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  C.N = t => String(t).replace(/ ([:;?!»€%])/g, NB + '$1').replace(/« /g, '«' + NB);
  const deux = C.deux = n => String(n).padStart(2, '0');
  C.JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  C.MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  C.nb = t => { t = String(t == null ? '' : t).replace(/[\s\u202f\u00a0€]/g, ''); if (/,/.test(t)) t = t.replace(/\.(?=\d{3})/g, '').replace(',', '.'); if (t === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return null; const x = parseFloat(t); return isFinite(x) ? x : null; };
  C.f0 = x => Math.round(x).toLocaleString('fr-BE');
  C.f2 = x => x.toLocaleString('fr-BE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  C.eu = x => C.f0(x) + NB + '€';
  C.eu2 = x => C.f2(x) + NB + '€';
  C.liste = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0] || '';
  C.uniques = l => l.filter((x, i) => x && l.indexOf(x) === i);

  // Calculatrice (même grammaire que celle du site) : + − × ÷, parenthèses, « 200 - 15 % » = 170
  C.calculer = src => {
    const t = String(src).replace(/[×xX]/g, '*').replace(/[÷:]/g, '/').replace(/−/g, '-').replace(/[\s\u202f\u00a0€]+/g, '').replace(/\d[\d.,]*/g, n => n.indexOf(',') >= 0 ? n.replace(/\./g, '').replace(',', '.') : n);
    if (!t) return null; let i = 0; const voir = () => t.charAt(i);
    const facteur = () => {
      let v, neg = false; while (voir() === '-' || voir() === '+') { if (t.charAt(i++) === '-') neg = !neg; }
      if (voir() === '(') { i++; v = expr(); if (voir() === ')') i++; } else { const m = /^\d*\.?\d+/.exec(t.slice(i)); if (!m) throw 0; v = parseFloat(m[0]); i += m[0].length; }
      let pct = false; if (voir() === '%') { i++; v /= 100; pct = true; } return {v: neg ? -v : v, pct};
    };
    const terme = () => { const f = facteur(); let v = f.v, pct = f.pct; while (voir() === '*' || voir() === '/') { const op = t.charAt(i++), x = facteur(); pct = false; v = op === '*' ? v * x.v : v / x.v; } return {v, pct}; };
    const expr = () => { let v = terme().v; while (voir() === '+' || voir() === '-') { const op = t.charAt(i++), d = terme(); if (d.pct) d.v = v * d.v; v = op === '+' ? v + d.v : v - d.v; } return v; };
    try { const r = expr(); return i === t.length && isFinite(r) ? r : null; } catch (e) { return null; }
  };

  // ---------- Dates : échéance +4 jours (domicilié) ou +18, week-ends et jours fériés belges reportés ----------
  C.iso = d => d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate());
  C.lire = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  C.plusJ = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  C.plusM = (d, k) => { const m = d.getMonth() + k, der = new Date(d.getFullYear(), m + 1, 0).getDate(); return new Date(d.getFullYear(), m, Math.min(d.getDate(), der)); };
  const paques = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), h0 = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - h0 + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), j = (h + l - 7 * m + 114) % 31 + 1; return new Date(y, mo - 1, j); };
  C.ferie = d => { if ([101, 501, 721, 815, 1101, 1111, 1225].includes((d.getMonth() + 1) * 100 + d.getDate())) return true; const p = paques(d.getFullYear()); return [1, 39, 50].some(n => C.iso(C.plusJ(p, n)) === C.iso(d)); };
  C.ouvrable = d => { let x = d; while (x.getDay() === 0 || x.getDay() === 6 || C.ferie(x)) x = C.plusJ(x, 1); return x; };
  C.court = d => deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + '/' + d.getFullYear();
  C.long = d => C.JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + C.MOIS[d.getMonth()] + ' ' + d.getFullYear();
  C.moisLbl = i => { const m = /^(\d{4})-(\d\d)/.exec(i || ''); return m ? C.MOIS[+m[2] - 1] + ' ' + m[1] : ''; };
  C.deMois = i => { const l = C.moisLbl(i); return (/^[ao]/.test(l) ? "d'" : 'de ') + l; };

  // ---------- Reconnaissance des numéros ----------
  const mod97 = s => { let r = 0; for (const c of s) r = (r * 10 + +c) % 97; return r; };
  C.ibanOk = v => { let s = v.replace(/[\s.\-]/g, '').toUpperCase(); if (/^\d{14}$/.test(s)) s = 'BE' + s; if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(s) || (s.startsWith('BE') && s.length !== 16)) return ''; return mod97((s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55)) === 1 ? s : ''; };
  C.eanOk = d => { if (!/^54\d{16}$/.test(d)) return false; let s = 0; for (let i = 16; i >= 0; i--) s += +d[i] * ((16 - i) % 2 === 0 ? 3 : 1); return (10 - s % 10) % 10 === +d[17]; };
  C.bceOk = d => /^[01]\d{9}$/.test(d) && 97 - (+d.slice(0, 8) % 97) === +d.slice(8);
  C.nissOk = v => { const d = v.replace(/\D/g, ''); if (d.length !== 11) return false; const n = +d.slice(0, 9), k = +d.slice(9); return 97 - n % 97 === k || 97 - (2000000000 + n) % 97 === k; };
  C.IBAN_ENGIE = ['000325448336', '096013123111', '310180275903'];   // comptes d'ENGIE (ou refusés) : 12 derniers chiffres
  const par = C.par = (s, n) => s.replace(new RegExp('(.{' + n + '})(?=.)', 'g'), '$1 ');
  const dix = v => v.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
  C.TYPES = {
    BP: {l: 'BP', ph: '10 chiffres, commence par 1', aff: dix}, CA: {l: 'CA', ph: '10 chiffres, commence par 2', aff: dix},
    eane: {l: 'EAN élec.', ph: '54 et 16 chiffres', aff: v => par(v, 4)}, eang: {l: 'EAN gaz', ph: '54 et 16 chiffres', aff: v => par(v, 4)},
    iban: {l: 'Compte', ph: 'BE68 5390 0754 7034', aff: v => par(v, 4)}, tel: {l: 'Téléphone', ph: '0470 12 34 56', aff: v => v}, mail: {l: 'E-mail', ph: 'nom@exemple.be', aff: v => v},
    adr: {l: 'Adresse', ph: 'Rue, numéro, boîte', aff: v => v}, bce: {l: 'Entreprise', ph: '0123.456.789', aff: v => v.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1.$2.$3')}, nom: {l: 'Appelant', ph: 'Nom de la personne', aff: v => v}
  };
  const CHIFFRES = new Set(['BP', 'CA', 'eane', 'eang', 'bce']);
  // Valeur propre à garder : chiffres seuls pour BP, CA, EAN (sans « _ID1 ») et n° d'entreprise
  C.nettoyer = (t, v) => CHIFFRES.has(t) ? v.replace(/_ID\d+\s*$/i, '').replace(/\D/g, '').replace(/^00(?=[12]\d{9})/, '') : t === 'iban' ? v.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^(\d{14})$/, 'BE$1') : v;
  C.reconnaitre = t => {   // un texte collé -> [{t: type, v: valeur}]
    const out = [], x = t.trim(), d = x.replace(/_ID\d+$/i, '').replace(/[\s.\-\/]/g, '');
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)) return [{t: 'mail', v: x}];
    const ib = /^[A-Za-z]{2}\d\d/.test(d) ? C.ibanOk(x) : ''; if (ib) return [{t: 'iban', v: ib}];
    if (/^(BE ?)?[01]\d{3}\.\d{3}\.\d{3}$/i.test(x) && C.bceOk(d.replace(/^BE/i, ''))) return [{t: 'bce', v: d.replace(/^BE/i, '')}];   // 0403.170.701 et chiffres de contrôle justes
    if (/^\+?\d+$/.test(d)) {
      const c = d.replace(/^00(?=[12]\d{9}$)/, '');
      if (/^54\d{16}$/.test(c)) return [{t: 'ean', v: c}];
      if (C.bceOk(c) && (/^0/.test(c) || !/^1/.test(c) || /\./.test(x))) out.push({t: 'bce', v: c});
      if (/^1\d{9}$/.test(c)) out.unshift({t: 'BP', v: c});
      if (/^1\d{9}$/.test(c) && C.bceOk(c) && !out.some(o => o.t === 'bce')) out.push({t: 'bce', v: c});
      if (/^2\d{9}$/.test(c)) out.push({t: 'CA', v: c});
      if (c === d && (/^(\+|00)\d{8,14}$/.test(d) || /^0[1-9]\d{7,8}$/.test(d))) { const o = {t: 'tel', v: x}; if (/\./.test(x) && out.length) out.push(o); else out.unshift(o); }
    }
    return out;
  };
  // Plusieurs numéros dans un texte collé : seulement ceux qu'on reconnaît sans hésiter
  C.reconnaitreTout = t => {
    const out = []; let r = ' ' + t.replace(/[\n\t;|]+/g, '  ') + ' '; const vu = o => { if (!out.some(x => x.t === o.t && x.v === o.v)) out.push(o); return '  '; };
    r = r.replace(/[^\s@<>()",:]+@[^\s@<>()",:]+\.[a-zA-Z]{2,}/g, m => vu({t: 'mail', v: m}));
    r = r.replace(/\bBE\d\d(?:[ .]?\d{4}){3}\b/gi, m => { const v = C.ibanOk(m); return v ? vu({t: 'iban', v}) : m; });
    r = r.replace(/(^|\D)(54(?:[ .]?\d){16})(?!\d)/g, (m, a, v) => a + vu({t: 'ean', v: v.replace(/\D/g, '')}));
    r = r.replace(/(^|\D)(?:00)?([12]\d{3}[ .]?\d{3}[ .]?\d{3})(?!\d)/g, (m, a, v) => a + vu({t: v[0] === '1' ? 'BP' : 'CA', v: v.replace(/\D/g, '')}));
    r.replace(/(^|[^\d+])((?:\+|00)32[ .\/]?\d(?:[ .\/]?\d){7,8}|0[1-9](?:[ .\/]?\d){7,8})(?!\d)/g, (m, a, v) => a + vu({t: 'tel', v: v.trim()}));
    return out;
  };
  // Codes de bornes Vianeo : 6 chiffres, 2 chiffres, parfois encore 1 chiffre
  C.chargeur = (v, avant) => { if (v.length < (avant || '').length) return v; const d = v.replace(/\D/g, '').slice(0, 9); return d.length > 8 ? d.slice(0, 6) + '-' + d.slice(6, 8) + '-' + d.slice(8) : d.length > 6 ? d.slice(0, 6) + '-' + d.slice(6) : d; };
  C.chargeurOk = v => /^\d{6}-\d\d(-\d)?$/.test(v);

  // ---------- Raisons d'appel : mêmes règles que Topo, plus quelques mots courants ----------
  const MOTS = [
    [/factur|regularis|\bregul\b|decompte/, ['Facture', 'Info facture']], [/contrat|tarif/, ['Contrat / tarif', 'Info Contrat / tarif']],
    [/demenag|emmenag|move ?(in|out)|take ?over/, ['Déménagement', 'Déménagement (Move In / Move Out)']],
    [/home ?(service|maint|assist|repair)|entretien|depann|chaudiere|panneaux solaires|isolation/, ['Home Service']],
    [/plan de paiement|mensualit|echeancier|apurement|en \d+ fois/, ['Plan de paiement']], [/domicili/, ['Domiciliation']], [/acompte|bbp/, ['Acompte']], [/\bindex\b|releve/, ["Relevé d'index"]]
  ];
  const IDEES = [[/contest|pas d.accord|trop eleve/, 'Contestation Facture'], [/regularis|\bregul\b/, 'Rectif explications'], [/\bsolde\b|doit encore/, 'Info solde'], [/delai|payer plus tard/, 'Délais demandé'], [/cpas/, 'Appel CPAS'], [/social/, 'Info Tarif Social'], [/panneau|solaire/, 'Info PV'], [/mot de passe|se connecter/, 'Espace client'], [/adapt/, 'BBP Adaptation'], [/panne|fuite/, 'Demande Assistance HA'], [/duplicata|copie de (la|sa) facture/, 'Duplicata'], [/retract|annul/, 'Rétractation']];
  const choisir = (noms, liste) => noms.find(n => liste.includes(n)) || (liste.length ? null : noms[0]);
  C.detecter = (note, liste) => {   // liste : raisons connues (vide tant que le classement n'est pas chargé)
    const t = C.sa(note.replace(/\S*@\S*/g, ' ')), tt = ' ' + t.replace(/[^a-z0-9]+/g, ' ') + ' ', l = [];
    MOTS.forEach(m => { if (m[0].test(t)) { const r = choisir(m[1], liste) || m[1][0]; if (!l.includes(r)) l.push(r); } });
    liste.forEach(r => { const n = C.sa(r).replace(/[^a-z0-9]+/g, ' ').trim(); if (n.length >= 6 && tt.includes(' ' + n + ' ') && !l.includes(r)) l.push(r); });
    return l;
  };
  C.idees = (note, liste) => { const t = C.sa(note.replace(/\S*@\S*/g, ' ')); return IDEES.filter(x => x[0].test(t) && (!liste.length || liste.includes(x[1]))).map(x => x[1]); };

  // ---------- Estimation du ménage (grille du formateur) ----------
  const G_E = [[1700, 1900, 2000, 2300], [2300, 2600, 2800, 3200], [2700, 3000, 3300, 3700], [3100, 3400, 3700, 4100], [3300, 3700, 4000, 4500]];
  const G_G = [[6900, 11800, 13700, 17000], [8300, 13500, 15100, 18500], [9100, 14100, 15900, 20300], [9900, 15500, 16200, 20900], [11200, 15700, 17800, 23500]];
  const c100 = x => Math.round(x / 100) * 100;
  C.estimer = q => {
    let e = G_E[q.p - 1][q.t], z = G_G[q.p - 1][q.t]; const eau = 800 * q.p, ch = Math.max(0, z - eau);
    if (q.h === 'poele') z -= c100(ch * (1 - 0.7));
    else if (q.h !== 'gaz') { e += q.h === 'mazout' ? 300 : q.h === 'pellets' ? 100 : c100(q.h === 'pac' ? ch * 0.9 / 3 : ch * 0.9); z -= ch; }
    if (q.w === 'elec') { e += 850 * q.p; z -= eau; } else if (q.w === 'autre') z -= eau;
    if (q.x.cuis) { e -= 200; z += 250; }
    if (q.n !== 1) { e += c100(e * (q.n - 1)); z = Math.max(0, z + c100(z * (q.n - 1))); }
    if (q.x.auto) e += 2700;
    z = Math.max(0, z);
    if (q.x.clim) e += 300;
    return {e, g: z};
  };

  // ---------- Prix. T = réponse de conso_prix_get : {mois, grd, prix} ----------
  C.DUREE = {'Easy fixe': '1 an', 'Easy variable': '1 an', 'Flow variable': '2 ans', 'Direct Online variable': '1 an', 'Basic Online variable': '2 ans', 'Empower fixe': 'indét.', 'Empower variable': 'indét.', 'Dynamic': 'prix moyen', 'Maison vide': '3 ans', 'Bâtiment vide': '3 ans', 'Tarif social': 'réseau compris'};
  // Durée du contrat : lue dans le nom de la carte (…_12_W_F = 12 mois en Wallonie), car elle change d'une région à l'autre
  C.duree = (T, s, ct) => {
    const reg = C.region(T, s), r = T && T.prix.find(p => p.type === 'energie' && p.segment === s.seg && p.cle === ct && (!reg || p.region === reg) && p.doc), m = r && /_(\d\d)_[VBW]_F$/.exec(r.doc);
    if (!m || ct === 'Dynamic' || ct === 'Tarif social') return C.DUREE[ct] || ''; const n = +m[1]; return n === 0 ? 'indét.' : n % 12 ? n + ' mois' : n / 12 + (n > 12 ? ' ans' : ' an');
  };
  // Carte tarifaire ENGIE (PDF) : seulement pour le mois en cours, comme dans le simulateur
  C.carte = (T, s, en, ct, auj) => {
    const l = T && C.lignes(T, s, en, ct), d = l && l.ener.doc; if (!d || !/^[EG]_[A-Z_]+_[RP]_(GREEN|GREY)_C_[IF]_\d\d_[VBW]_F$/.test(d) || String(T.mois).slice(0, 7) !== C.iso(auj || new Date()).slice(0, 7)) return '';
    return 'https://www.engie.be/api/engie/be/ms/pricing/v1/public/pricesAndConditionsPDF?document=' + d + '&monthOffset=0&segment=' + s.seg + '&language=F';
  };
  C.PARTS = ['Énergie', 'Énergie verte', 'Réseau', 'Taxes', 'Remise'];
  C.grd = (T, code) => T && code ? T.grd.find(x => x.code === code) || null : null;
  C.region = (T, s) => { const x = C.grd(T, s.grdE) || C.grd(T, s.grdG); return x ? x.region : ''; };
  C.tva = s => s.seg === 'P' && !s.tva6 ? 0.21 : 0.06;
  const val = (r, ...c) => { if (r) for (const k of c) if (r[k] !== null && r[k] !== undefined) return +r[k]; return null; };
  const ligne = (T, type, seg, en, cle, reg) => T.prix.find(p => p.type === type && p.segment === seg && p.energie === en && p.cle === cle && p.region === reg) || null;
  C.estSocial = (T, seg, ct, reg) => { if (ct === 'Tarif social') return true; const r = T.prix.find(p => p.type === 'energie' && p.segment === seg && p.cle === ct && p.region === reg); return !!r && /_SOCIAL_/.test(r.doc || ''); };
  // Ce qui s'ajoute au prix de l'énergie : verte, réseau, taxes (hors TVA), pour le mois T
  const autour = (T, s, en, ener, social) => {
    const code = en === 'e' ? s.grdE : s.grdG, z = C.grd(T, code); if (!z) return null; const reg = z.region;
    let vert = val(ener, 'vert_kwh'); if (vert === null && en === 'e' && !(ener && ener.cle === 'Tarif social')) vert = val(T.prix.find(p => p.type === 'energie' && p.energie === 'e' && p.segment === s.seg && p.region === reg && p.vert_kwh !== null && p.vert_kwh !== undefined), 'vert_kwh');
    let tx, re;
    if (social) { re = {prix_kwh: 0, fixe_an: 0}; tx = ligne(T, 'taxes', s.seg === 'P' && s.tva6 ? 'R' : s.seg, en, 'Tarif social', reg); }
    else {
      re = ligne(T, 'reseau', '*', en, code, reg); tx = ligne(T, 'taxes', s.seg, en, reg, reg);
      // Attestation d'usage privé : accises d'un particulier, montants fixes régionaux du professionnel
      if (s.seg === 'P' && s.tva6) { const r = ligne(T, 'taxes', 'R', en, reg, reg); if (r) tx = Object.assign({}, r, {fixe_an: tx ? tx.fixe_an : r.fixe_an}); }
    }
    return re ? {vert: vert || 0, re, tx: tx || {prix_kwh: 0, fixe_an: 0}} : null;
  };
  // Lignes de prix d'un contrat pour une énergie (hors TVA) : même choix que applyPrices() du simulateur
  C.lignes = (T, s, en, ct) => {
    const z = C.grd(T, en === 'e' ? s.grdE : s.grdG), ener = z && ligne(T, 'energie', s.seg, en, ct, z.region); if (!ener) return null;
    const social = ct === 'Tarif social' || /_SOCIAL_/.test(ener.doc || ''), x = autour(T, s, en, ener, social);
    return x ? Object.assign({ener, social}, x) : null;
  };
  const PX = {k: ['prix_kwh'], j: ['prix_jour', 'prix_kwh'], n: ['prix_nuit', 'prix_kwh']}, ES = {k: ['est_kwh'], j: ['est_jour', 'est_kwh'], n: ['est_nuit', 'est_kwh']};
  C.aEstime = l => val(l.ener, 'est_kwh') !== null;
  C.prixEnergie = (l, f, est) => est && C.aEstime(l) ? val(l.ener, ...ES[f]) : val(l.ener, ...PX[f]);
  // Coût annuel d'un contrat, hors TVA : {e, g} = {kwh, v (variable), f (fixe), tot, L: [énergie, verte, réseau, taxes, remise]}
  C.cout = (T, s, ct) => {
    const tva = 1 + C.tva(s), out = {tva, e: null, g: null, ok: true, manque: []}; if (!T || !ct) { out.ok = false; return out; }
    const rt = s.remT === false ? 1 : tva, rAn = (C.nb(s.remA) || 0) / rt;   // remise tapée TVA comprise, sauf si « hors TVA »
    ['e', 'g'].forEach(en => {
      if (!(en === 'e' ? s.onE : s.onG)) return;
      const l = C.lignes(T, s, en, ct); if (!l) { out.manque.push(en); return; }
      const bi = en === 'e' && s.cpt === 'bi', K = bi ? [[C.nb(s.kJ), 'j'], [C.nb(s.kN), 'n']] : [[C.nb(en === 'e' ? s.kE : s.kG), 'k']];
      if (K.every(k => k[0] == null)) { out.ok = false; return; }
      const kwh = K.reduce((a, k) => a + (k[0] || 0), 0), somme = f => K.reduce((a, k) => a + (k[0] || 0) * (f(k[1]) || 0) / 100, 0);
      const L = [somme(f => C.prixEnergie(l, f, s.surAn)), somme(() => l.vert), somme(f => val(l.re, ...PX[f])), somme(f => val(l.tx, ...PX[f]))], F = [val(l.ener, 'fixe_an') || 0, 0, val(l.re, 'fixe_an') || 0, val(l.tx, 'fixe_an') || 0];
      const rk = (C.nb(en === 'e' ? s.remK : s.remG) || 0) / rt / 100 * kwh, ra = en === (s.onE ? 'e' : 'g') ? rAn : 0, v = L.reduce((a, x) => a + x, 0) - rk, f = F.reduce((a, x) => a + x, 0) - ra;
      out[en] = {kwh, v, f, tot: v + f, L: L.map((x, i) => x + F[i]).concat(-(rk + ra)), social: l.social};
    });
    if (!out.e && !out.g) out.ok = false;
    if (out.ok) {
      const m = (x, t) => x ? Math.max(5, Math.round(x.tot * t / 12)) : 0;   // minimum ENGIE : 5 € par mois et par énergie
      out.an = (out.e ? out.e.tot : 0) + (out.g ? out.g.tot : 0);
      out.me = m(out.e, tva); out.mg = m(out.g, tva); out.mois = out.me + out.mg; out.meH = m(out.e, 1); out.mgH = m(out.g, 1); out.moisH = out.meH + out.mgH;
    }
    return out;
  };
  // Contrats ENGIE du segment et de la région, dans l'ordre d'affichage : [courants, à part]
  const APART = ['Dynamic', 'Maison vide', 'Bâtiment vide'];
  C.contrats = (T, s) => {
    const reg = C.region(T, s), vus = []; if (!T) return [[], []];
    T.prix.forEach(p => { if (p.type === 'energie' && p.segment === s.seg && (reg ? p.region === reg : true) && ((s.onE && p.energie === 'e') || (s.onG && p.energie === 'g')) && !vus.includes(p.cle)) vus.push(p.cle); });
    vus.sort((a, b) => a.localeCompare(b, 'fr'));
    return [vus.filter(n => !APART.includes(n) && n !== 'Tarif social'), vus.filter(n => n === 'Tarif social').concat(APART.filter(n => vus.includes(n)))];
  };

  // ---------- Concurrents. cartes = concurrence/cartes.json (particuliers TVAC 6 %, professionnels HTVA) ----------
  const ALIAS = {'Eneco|Soleil & Vent Flex': 'Gaz Naturel Flex'};
  C.offres = (cartes, seg, reg) => {   // [{f, n, type, duree, e: ligne, g: ligne, promo}]
    const R = cartes && (seg === 'P' ? cartes.pro : cartes.regions); if (!R || !R[reg]) return [];
    const z = {}, out = [], vus = {}; (R[reg].g || []).forEach(x => { z[x[0] + '|' + x[1]] = x; });
    (R[reg].e || []).forEach(x => {
      if (x[2] === 'dynamique') return; const k = x[0] + '|' + (ALIAS[x[0] + '|' + x[1]] || x[1]), y = z[k] || null; vus[k] = 1;
      out.push({f: x[0], n: !y || y[1] === x[1] ? x[1] : 'Flex', type: x[2], duree: x[3], e: x, g: y, promo: (x[11] && x[11].t) || (y && y[11] && y[11].t) || ''});
    });
    Object.keys(z).forEach(k => { const y = z[k]; if (!vus[k]) out.push({f: y[0], n: y[1], type: y[2], duree: y[3], e: null, g: y, promo: (y[11] && y[11].t) || ''}); });
    return out;
  };
  C.coutOffre = (T, s, o) => {   // réseau et taxes ajoutés ; montants comme sur les cartes (R : TVAC, P : HTVA)
    if (!T) return null; const t = s.seg === 'P' ? 1 : 1.06, sortie = s.seg === 'P' ? 1 + C.tva(s) : 1; let an = 0, me = 0, mg = 0, meT = 0, mgT = 0;
    for (const en of ['e', 'g']) {
      if (!(en === 'e' ? s.onE : s.onG)) continue; const x = o[en]; if (!x) return null;
      const grd = C.grd(T, en === 'e' ? s.grdE : s.grdG); if (!grd) return null;
      const re = ligne(T, 'reseau', '*', en, grd.code, grd.region); let tx = ligne(T, 'taxes', s.seg, en, grd.region, grd.region); if (!re || !tx) return null;
      if (s.seg === 'P' && s.tva6) { const r = ligne(T, 'taxes', 'R', en, grd.region, grd.region); if (r) tx = Object.assign({}, r, {fixe_an: tx.fixe_an}); }
      const bi = en === 'e' && s.cpt === 'bi', K = bi ? [[C.nb(s.kJ), 6, 'j'], [C.nb(s.kN), 7, 'n']] : [[C.nb(en === 'e' ? s.kE : s.kG), 5, 'k']]; if (K.every(k => k[0] == null)) return null;
      const c = x[4] + ((+re.fixe_an || 0) + (+tx.fixe_an || 0)) * t + K.reduce((a, k) => a + (k[0] || 0) * ((x[k[1]] == null ? x[5] : x[k[1]]) + (x[9] || 0) + (val(re, ...PX[k[2]]) + val(tx, 'prix_kwh')) * t) / 100, 0);
      an += c; const m = Math.max(5, Math.round(c / 12)), mT = Math.max(5, Math.round(c * sortie / 12)); if (en === 'e') { me = m; meT = mT; } else { mg = m; mgT = mT; }
    }
    return an ? {an, me, mg, mois: me + mg, moisT: meT + mgT, anT: an * sortie, meT, mgT} : null;
  };

  // ---------- Facture ----------
  // Profils de consommation Synergrid (RLP0N 2025 et 2026) : part de la consommation annuelle de chaque mois
  const PROFIL = {"2025":{"e":{"V":[0.11911,0.10098,0.09608,0.07512,0.06608,0.06056,0.06095,0.06288,0.06555,0.08146,0.09733,0.1139],"W":[0.11468,0.09891,0.097,0.07769,0.06828,0.06146,0.06286,0.06431,0.06612,0.08166,0.09562,0.1114],"B":[0.1064,0.09406,0.09384,0.079,0.07469,0.06946,0.06626,0.06586,0.07202,0.08412,0.09249,0.10181]},"g":[0.18206,0.15654,0.12988,0.07228,0.0379,0.01741,0.01447,0.01486,0.0241,0.06431,0.12034,0.16584]},"2026":{"e":{"V":[0.1199,0.10109,0.09395,0.07358,0.06475,0.05918,0.05972,0.06293,0.06667,0.0829,0.09925,0.11608],"W":[0.11749,0.09963,0.0953,0.07573,0.06566,0.05859,0.06039,0.06348,0.06671,0.0833,0.09866,0.11503],"B":[0.10493,0.09243,0.09246,0.07849,0.07464,0.06996,0.06662,0.06756,0.07335,0.08487,0.09283,0.10188]},"g":[0.18079,0.15538,0.12917,0.07221,0.0382,0.01865,0.0156,0.01616,0.02477,0.06398,0.11959,0.16549]}};
  const J = 86400000, isoU = t => new Date(t).toISOString().slice(0, 10);
  C.poids = (en, reg, s0, e0) => {
    const R = {Wallonie: 'W', Flandre: 'V', Bruxelles: 'B'}[reg] || 'W'; let w = 0, cur = s0;
    while (cur < e0) { const d = new Date(cur), y = d.getUTCFullYear(), m = d.getUTCMonth(), nx = Math.min(Date.UTC(y, m + 1, 1), e0), dim = (Date.UTC(y, m + 1, 1) - Date.UTC(y, m, 1)) / J, P = PROFIL[y] || PROFIL[y < 2025 ? 2025 : 2026]; w += (en === 'e' ? P.e[R][m] : P.g[m]) * ((nx - cur) / J) / dim; cur = nx; }
    return w;
  };
  const decouper = (s0, e0, pas) => { const out = []; let cur = s0; while (cur < e0) { const d = new Date(cur), y = d.getUTCFullYear(), m = Math.floor(d.getUTCMonth() / pas) * pas, nx = Math.min(Date.UTC(y, m + pas, 1), e0); out.push({q: y + '-' + deux(m + 1) + '-01', m: y + '-' + deux(d.getUTCMonth() + 1) + '-01', d: Math.round((nx - cur) / J), s: cur, e: nx}); cur = nx; } return out; };
  C.formules = (D, s, en, ct) => D.form && ct ? D.form.formules.filter(f => f.cle === ct && f.segment === s.seg && f.energie === en) : [];
  C.signatures = (D, s, ct) => C.uniques([].concat(s.onE ? C.formules(D, s, 'e', ct) : [], s.onG ? C.formules(D, s, 'g', ct) : []).map(f => String(f.mois).slice(0, 10))).sort().reverse();
  // Période de la facture : dates tapées, sinon déduites du nombre de jours (sans date : elle finit aujourd'hui)
  C.periode = (s, auj) => {
    let j = C.nb(s.jours) || 365; const a = C.lire(s.du) ? Date.parse(s.du) : null, b = C.lire(s.au) ? Date.parse(s.au) : null;
    if (a != null && b != null && b > a) return {a, b, j: Math.round((b - a) / J), auto: false};
    if (a != null) return {a, b: a + j * J, j, auto: false}; if (b != null) return {a: b - j * J, b, j, auto: false};
    const f = Date.parse(isoU(auj || Date.now())); return {a: f - j * J, b: f, j, auto: true};
  };
  // Coût d'une énergie sur la période, hors TVA : {c, fx, mois, prov} ; {err} si une donnée manque ; {charge} si un mois n'est pas encore lu
  // D = {T: mois affiché, autres: {mois: données}, form: formules et indices, soc: tarif social par trimestre}
  C.coutPeriode = (D, s, en, ct, hp, hc, P) => {
    const T = D.T, l = C.lignes(T, s, en, ct); if (!l) return {err: ct + (en === 'e' ? " n'existe pas en électricité" : " n'existe pas en gaz")};
    const reg = C.grd(T, en === 'e' ? s.grdE : s.grdG).region, tot = hp + (hc || 0), prov = [];
    const F = l.social || !s.sig ? null : C.formules(D, s, en, ct).find(f => String(f.mois).slice(0, 10) === s.sig) || null;
    if (!F && !l.social) {   // mois de signature inconnu : prix du mois affiché, frais fixes au prorata
      const p = f => (C.prixEnergie(l, f) || 0) + l.vert + (val(l.re, ...PX[f]) || 0) + (val(l.tx, ...PX[f]) || 0);
      return {c: hc == null ? tot * p('k') / 100 : (hp * p('j') + hc * p('n')) / 100, fx: ((val(l.ener, 'fixe_an') || 0) + (val(l.re, 'fixe_an') || 0) + (val(l.tx, 'fixe_an') || 0)) * P.j / 365, mois: 0, prov};
    }
    const L = decouper(P.a, P.b, l.social ? 3 : 1), w = L.map(p => C.poids(en, reg, p.s, p.e)), wt = w.reduce((a, x) => a + x, 0), nd = L.reduce((a, p) => a + p.d, 0); let c = 0, fx = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], k = wt > 0 ? w[i] / wt : p.d / nd, m = (T.mois_dispo || []).some(x => String(x).slice(0, 10) === p.m) ? p.m : String(T.mois).slice(0, 10), Tm = m === String(T.mois).slice(0, 10) ? T : (D.autres || {})[m];
      if (!Tm) return {charge: m}; let S;
      if (l.social) {
        const Q = (D.soc || []).find(q => String(q.trimestre).slice(0, 10) === p.q); if (!Q) return {err: 'tarif social du ' + ((+p.q.slice(5, 7) + 2) / 3) + 'e trimestre ' + p.q.slice(0, 4) + ' pas encore encodé'};
        const x = autour(Tm, s, en, l.ener, true), t = f => val(x.tx, ...PX[f]) || 0, e = en === 'e' ? {k: +Q.e_mono, j: +(Q.e_jour == null ? Q.e_mono : Q.e_jour), n: +(Q.e_nuit == null ? Q.e_mono : Q.e_nuit)} : {k: +Q.g};
        S = {k: e.k + t('k'), j: e.j + t('j'), n: e.n + t('n'), f: val(x.tx, 'fixe_an') || 0};
      } else {
        let v = 0;
        if (F.param !== 'FIXE') {
          const ix = {}; D.form.indices.forEach(q => { if (q.param === F.param) ix[String(q.mois).slice(0, 10)] = +q.valeur; }); v = ix[p.m];
          if (v === undefined) { const d = Object.keys(ix).sort().pop(); if (!d || d > p.m) return {err: 'indice ' + F.param + ' inconnu ' + C.deMois(p.m)}; v = ix[d]; prov.push(p.m); }   // mois pas encore encodé : dernier indice connu
        }
        const eR = ligne(Tm, 'energie', s.seg, en, ct, reg), x = autour(Tm, s, en, eR, false), px = (a, b) => F[a] == null || F[b] == null ? null : +F[a] + +F[b] * v, q = {k: px('k_a', 'k_b'), j: px('j_a', 'j_b'), n: px('n_a', 'n_b')};
        if (!x) return {err: 'réseau inconnu ' + C.deMois(m)}; const r = f => x.vert + (val(x.re, ...PX[f]) || 0) + (val(x.tx, ...PX[f]) || 0);
        S = {k: q.k + r('k'), j: (q.j == null ? q.k : q.j) + r('j'), n: (q.n == null ? q.k : q.n) + r('n'), f: (val(x.re, 'fixe_an') || 0) + (val(x.tx, 'fixe_an') || 0) + (+F.fixe_an || 0)};
      }
      c += (hc == null ? tot * S.k : hp * S.j + hc * S.n) * k / 100; fx += S.f * P.j * (p.d / nd) / 365;
    }
    return {c, fx, mois: l.social ? 0 : L.length, trim: l.social ? L.length : 0, prov, fixe: !!F && F.param === 'FIXE'};
  };
  // Régularisation d'après les index : {dE, dN, dG, kG, P: période, r: {e, g, t: total, d: solde, n: acompte conseillé}, err, charge, auto, prov}
  C.regul = (D, s, ct, coef, auj) => {
    const dif = (a, b) => C.nb(a) != null && C.nb(b) != null ? C.nb(b) - C.nb(a) : null, dE = dif(s.iE1, s.iE2), dN = s.cpt === 'bi' ? dif(s.iN1, s.iN2) : null, dG = dif(s.iG1, s.iG2), P = C.periode(s, auj), out = {dE, dN, dG, kG: dG == null ? null : dG * coef, P, r: null};
    if (!D.T || !ct || (dE == null && dG == null)) return out;
    if ((dE || 0) < 0 || (dN || 0) < 0 || (dG || 0) < 0) { out.err = 'un index de fin est plus petit que son index de début'; return out; }
    const t = 1 + C.tva(s), r = {e: 0, g: 0, av: C.calculer(s.acV) || 0};
    for (const [en, hp, hc] of [['e', dE, dN], ['g', out.kG, null]]) {
      if (hp == null) continue; const x = C.coutPeriode(D, s, en, ct, hp, hc, P); if (x.err) { out.err = x.err; return out; } if (x.charge) { out.charge = x.charge; return out; }
      r[en] = (x.c + x.fx) * t; out.auto = P.auto && (x.mois > 0 || x.trim > 0); out.mois = x.mois; out.trim = x.trim; out.fixe = x.fixe; if (x.prov.length) out.prov = x.prov;
    }
    r.t = r.e + r.g; r.d = r.t - r.av; r.n = Math.max(5, Math.round(r.t * 365 / P.j / 12)); out.r = r; return out;
  };
  // Dates : {ech: échéance, l: [{x: date, q: quoi, a: montant}]}
  C.plan = (s, acompte) => {
    const fd = C.lire(s.fd), mt = C.nb(s.fm), n = s.fois, dj = s.dom ? 4 : 18; if (!fd) return null;
    const ech = C.ouvrable(C.plusJ(fd, dj)), d1 = C.lire(s.pd) || ech, cent = Math.round((mt || 0) * 100), p1 = n > 1 && C.nb(s.m1) != null ? Math.min(cent, Math.round(C.nb(s.m1) * 100)) : null, l = [];
    const base = p1 == null ? Math.floor(cent / n) : Math.floor((cent - p1) / (n - 1)), prem = p1 == null ? cent - base * (n - 1) : p1, der = p1 == null ? base : cent - p1 - base * (n - 2);
    for (let i = 0; i < n; i++) l.push({x: i ? C.ouvrable(C.plusM(d1, i)) : C.ouvrable(d1), q: n > 1 ? 'Mensualité ' + (i + 1) + ' sur ' + n : 'Facture', a: (i === 0 ? prem : i === n - 1 ? der : base) / 100});
    if (s.avAc && acompte && n > 1) for (let i = 1; i <= n; i++) l.push({x: C.ouvrable(C.plusJ(C.plusM(fd, i), dj)), q: 'Acompte', a: acompte});
    l.sort((a, b) => a.x - b.x); return {ech, l, dj, mt, d1};
  };

  // ---------- Message du Topo (même texte que la page Topo) ----------
  const top3 = (tri, m, code) => tri.slice(0, 3).map((r, i) => (i + 1) + '. ' + (code(r) ? code(r) + ' ' : '') + r + ' : ' + m[r]);
  C.hors7 = code => r => parseInt(code(r), 10) !== 7;
  C.compter = lignes => { const m = {}; lignes.forEach(r => { m[r] = (m[r] || 0) + 1; }); return {m, tri: Object.keys(m).sort((a, b) => m[b] - m[a] || a.localeCompare(b, 'fr'))}; };
  // o : {titre, appels: [{r: [raisons], dom, ha, einv, autre}], ventes: {dom, ha}, code, cats: {n° : nom}, tout, ajouts: [], fin}
  C.messageTopo = o => {
    const {m, tri} = C.compter(o.appels.reduce((a, x) => a.concat(x.r), [])), out = [o.titre, ''], nA = o.appels.length, nR = tri.reduce((a, r) => a + m[r], 0);
    if (!o.tout) { out.push('Top 3', ...top3(tri, m, o.code), '', 'Top 3 hors 7 · Produits et services', ...top3(tri.filter(C.hors7(o.code)), m, o.code)); if (!tri.length) out.push('–'); }
    else {
      const k = {}; tri.forEach(r => { const c = parseInt(o.code(r), 10), z = isFinite(c) ? c : 99; (k[z] = k[z] || []).push(r); });
      Object.keys(k).map(Number).sort((a, b) => a - b).forEach((z, i) => { if (i) out.push(''); out.push((z === 99 ? 'Non classé' : z + ' · ' + (o.cats[z] || '')) + ' (' + k[z].reduce((a, r) => a + m[r], 0) + ')'); k[z].forEach(r => out.push('• ' + (o.code(r) ? o.code(r) + ' ' : '') + r + ' : ' + m[r])); });
    }
    out.push('', 'Échantillon sur ' + nA + ' appel' + (nA > 1 ? 's' : ''), 'Questions par appel : ' + (nA ? (nR / nA).toFixed(1).replace('.', ',') : '0') + ' en moyenne');
    const NOMS = {dom: 'Dom', ha: 'HA', einv: 'e-invoice', autre: 'Autre appelant'}, aj = (o.ajouts || []).map(c => NOMS[c] + ' : ' + o.appels.filter(x => x[c]).length); if (aj.length) out.push(aj.join(' · '));
    const v = []; if (o.ventes && o.ventes.dom > 0) v.push('Domiciliations vendues : ' + o.ventes.dom); if (o.ventes && o.ventes.ha > 0) v.push('HA vendus : ' + o.ventes.ha); if (v.length) out.push(v.join(' · '));
    if (o.fin) out.push('', o.fin);
    return out.join('\n');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else g.NVCalculs = C;
})(typeof window !== 'undefined' ? window : globalThis);
