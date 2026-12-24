/* Nouvelle page d'appel : à gauche l'appel (toujours visible), au milieu ce qu'on tape, à droite la réponse à donner.
   Calculs : calculs.js. Serveur et mémoire : donnees.js. Textes et liens : contenus.js. Affichage : moteur.js + gabarit de index.html.
   Le nom, les numéros et la note restent sur cet appareil ; le Topo reçoit seulement les raisons et les ventes, et rien en mode « Essai ». */
(function () {
  'use strict';
  const C = window.NVCalculs, D = window.NVDonnees, K = window.NVContenus, {N, NB, sa, nb, f0, f2, eu, eu2, deux, liste, uniques} = C;
  const $ = i => document.getElementById(i), auj = () => C.iso(new Date()), heure = d => deux(d.getHours()) + ':' + deux(d.getMinutes()), ANCIEN = '../conso-estimation-r8m3/';

  // ---------- État de l'appel (gardé sur l'appareil jusqu'à « Nouvel appel » ou au lendemain) ----------
  const VIDE = {id: '', cp: '', com: '', cpMal: false, resE: [], resG: [], grdE: '', grdG: '', coef: null, seg: 'R', tva6: false, qui: 'c', dos: [], note: '', plusR: [], sansR: [], sg: {}, v: {dom: 0, ha: 0, einv: 0}, copie: false,
    onE: true, onG: true, cpt: 'mono', kE: '', kJ: '', kN: '', kG: '', ct: '', four: 'engie', ctC: '', surAn: false, plus: false, remK: '', remG: '', remA: '', remH: null, rem: false, veut: '', estim: false, q: {p: 2, t: 0, h: 'gaz', w: 'gaz', n: 0.9, x: {}},
    fac: 'reg', iE1: '', iE2: '', iN1: '', iN2: '', iG1: '', iG2: '', jours: '365', dates: false, du: '', au: '', sig: '', acV: '', fd: '', fm: '', fois: 1, dom: false, pd: '', m1: '', avAc: false,
    scen: '', cptE: '', cptG: '', ixJ: '', ixN: '', ixG: '', ctE: null, ctG: null, acE: null, acG: null, dE: '', dG: '', memeD: true, einvC: false, idN: '', idD: '', idV: '', chg: '', lieu: '', lq: '', phE: '', phG: ''};
  const IDENTITE = ['idN', 'idD', 'idV'];   // jamais gardées, même sur l'appareil
  const neuf = () => Object.assign(JSON.parse(JSON.stringify(VIDE)), {id: D.uuid(), fd: auj()});
  const S = Object.assign(neuf(), {vue: 'prix', mob: 'appel', qt: '', sel: 0, menu: false, boite: null, saisie: '', cop: '', fait: '', etat: '', jourTout: false, cx: '', tva: '6', mois: '', ancien: null, panne: ''});
  { const g = D.lire('nv-appel', null); if (g && g.j === auj() && g.s) Object.keys(VIDE).forEach(k => { if (k in g.s && !IDENTITE.includes(k)) S[k] = g.s[k]; }); else D.oublier('nv-appel'); }
  let PREC = null; try { PREC = JSON.parse(sessionStorage.getItem('nv-prec') || 'null'); } catch (e) {}
  const photo = () => { const o = {}; Object.keys(VIDE).forEach(k => { if (!IDENTITE.includes(k)) o[k] = S[k]; }); return o; };
  const garderPrec = p => { PREC = p; try { if (p) sessionStorage.setItem('nv-prec', JSON.stringify(p)); else sessionStorage.removeItem('nv-prec'); } catch (e) {} };

  let rafraichir = () => {}, tCop = 0, tSauve = 0;
  const sauver = () => { clearTimeout(tSauve); tSauve = setTimeout(() => D.ecrire('nv-appel', {j: auj(), s: photo()}), 250); };
  const m = o => { Object.assign(S, o); sauver(); rafraichir(); };
  const champ = (k, f, plus) => e => m(Object.assign({[k]: f ? f(e.target.value) : e.target.value, fait: ''}, plus));
  const flash = k => { m({cop: k}); clearTimeout(tCop); tCop = setTimeout(() => m({cop: ''}), 1600); };
  const copier = (t, k) => D.copier(t).then(ok => { if (ok) flash(k); else m({etat: 'Copie impossible : ton navigateur la bloque.'}); });
  const va = (vue, plus) => { m(Object.assign({vue, mob: 'outil', menu: false, qt: '', fait: ''}, plus)); requestAnimationFrame(() => { const z = document.querySelector('.travail'), o = document.querySelector('.ong .on:not(.seulmob)'); if (z) z.scrollTop = 0; if (o && innerWidth <= 980) { o.parentNode.scrollTo({left: o.offsetLeft - (innerWidth - o.offsetWidth) / 2, behavior: 'smooth'}); scrollTo(0, 0); } }); };
  const signal = r => { if (!S.sg[r]) m({sg: Object.assign({}, S.sg, {[r]: 1}), copie: false}); };   // outil utilisé -> raison d'appel, comme la page actuelle

  // ---------- Données du serveur ----------
  let REF = D.classement(D.lire('nv-ref', null) || D.lire('topo-ref', null)), COM = {}, LOC = [], CARTES = null, FORM = null, SOC = [], DERNIER = '';
  const TT = {}, m10 = x => String(x || '').slice(0, 10), attente = {};
  const recevoirPrix = d => { if (!d || !d.prix || !d.prix.length) return; const x = m10(d.mois); TT[x] = d; if (!DERNIER || x > DERNIER) DERNIER = x; rafraichir(); };
  const T = () => TT[S.mois] || TT[DERNIER] || null;
  const donnees = () => ({T: T(), autres: TT, form: FORM, soc: SOC});
  const lireMois = x => { if (TT[x] || attente[x]) return; attente[x] = 1; D.rpc('conso_prix_get', {p_mois: x}).then(d => { delete attente[x]; if (d && d.prix) { TT[m10(d.mois)] = d; if (m10(d.mois) !== x) TT[x] = d; } rafraichir(); }, () => { setTimeout(() => { delete attente[x]; }, 5000); }); };
  function lireTout() {
    m({panne: ''});
    D.garder('nv-prix', () => D.rpc('conso_prix_get', {p_mois: null}), recevoirPrix).catch(() => m({panne: DERNIER ? '' : 'Les prix ne se chargent pas : pas de connexion.'}));
    D.garder('nv-form', () => D.rpc('conso_formule_get', {}), d => { FORM = {formules: d.formules || [], indices: d.indices || []}; rafraichir(); }).catch(() => {});
    D.garder('nv-soc', () => D.rpc('conso_tarif_social_get', {}), d => { SOC = d || []; rafraichir(); }).catch(() => {});
    D.garder('nv-ref', () => D.rpc('topo_ref_get', {}), d => { REF = D.classement(d); rafraichir(); }).catch(() => {});
    if (!CARTES) fetch(ANCIEN + 'concurrence/cartes.json').then(r => r.json()).then(d => { CARTES = d; rafraichir(); }).catch(() => {});
    if (!LOC.length) fetch('../prix-mobile/cp.json').then(r => r.json()).then(lireCommunes).catch(() => {});
  }

  // ---------- Communes ----------
  const PETITS = new Set(['en', 'sur', 'le', 'la', 'les', 'de', 'du', 'des', 'aux', 'lez', 'sous', 'et', 'val', 'à', 'd', 'l']);
  const joli = n => n.split('-').map((x, i) => { if (i && PETITS.has(x.toLowerCase())) x = x.toLowerCase(); const y = /^([LD])'(.*)$/.exec(x); return y && i ? y[1].toLowerCase() + "'" + y[2].charAt(0).toUpperCase() + y[2].slice(1) : x; }).join('-');
  function lireCommunes(d) {
    COM = {}; d.g.forEach(x => { const o = COM[x[0]] = COM[x[0]] || {e: [], g: [], n: '', l: []}; o[x[1]].push(x[2]); });
    const par = {}; d.n.forEach(x => { (par[x[0]] = par[x[0]] || []).push(x); });
    Object.keys(par).forEach(c => { const l = par[c], o = COM[c] = COM[c] || {e: [], g: [], n: '', l: []}, p = l.find(x => x[2] && x[1].toLowerCase() === x[2].toLowerCase()) || l.find(x => !x[2]) || l.slice().sort((a, b) => a[1].length - b[1].length)[0]; o.n = joli(p[1]); o.l = [o.n].concat(l.filter(x => x !== p).map(x => joli(x[1]))); });
    LOC = d.n.map(x => ({c: String(x[0]), n: joli(x[1]), s: sa(x[1])})); if (S.cp && !S.com && COM[S.cp]) S.com = COM[S.cp].n; rafraichir();
  }
  const reseaux = (e, g) => ({resE: e, resG: g, grdE: e.length === 1 ? e[0] : e.includes(S.grdE) ? S.grdE : '', grdG: g.length === 1 ? g[0] : g.includes(S.grdG) ? S.grdG : ''});
  function commune(c, nom) {
    const x = COM[c] || {e: [], g: [], n: ''}; m(Object.assign({cp: c, com: nom || x.n, cpMal: false, coef: null, qt: '', ct: S.ct}, reseaux(x.e, x.g), x.e.length ? {onG: x.g.length ? S.onG || !S.cp : false} : {}));
    D.rpc('conso_cp_get', {p_code: +c}).then(d => { if (S.cp !== c || !d) return; if (!d.connu) { if (!x.e.length) m({cpMal: true}); return; } if (String(d.e) !== String(S.resE) || String(d.g) !== String(S.resG)) m(Object.assign(reseaux(d.e || [], d.g || []), {onG: (d.g || []).length ? S.onG : false})); }).catch(() => {});
    D.rpc('conso_gaz_coef_get', {p_code: +c}).then(d => { if (S.cp === c) m({coef: d && d.coef ? d : null}); }).catch(() => {});
  }
  const NOMS = {ores: 'ORES', resa: 'RESA', aieg: 'AIEG', aiesh: 'AIESH', rew: 'REW', sibelga: 'Sibelga'};
  const grdNom = c => NOMS[c] || (/^fl-/.test(c) ? 'Fluvius ' + c.slice(3).replace(/(^|-)([a-z])/g, (x, a, l) => a + l.toUpperCase()) : c), grdContact = c => K.GRD[/^fl-/.test(c) ? 'fluvius' : c] || null;
  const phraseGrd = t => 'via le ' + t.c.replace(' ', '/').replace(/ /g, '.') + ' ou www.' + t.w;
  const ouvertMaintenant = t => { try { const P = {}; new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Brussels', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'}).formatToParts(new Date()).forEach(x => { P[x.type] = x.value; }); const j = {Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7}[P.weekday], h = +P.hour + P.minute / 60; return !C.ferie(new Date()) && t.o.some(r => j >= r[0] && j <= r[1] && h >= r[2] && h < r[3]); } catch (e) { return false; } };
  const coef = () => S.coef && +S.coef.coef ? +S.coef.coef : 11.55;

  // ---------- Topo : journal de la journée sur l'appareil, et envoi au serveur sauf en « Essai » ----------
  const MODE = Object.assign({envoi: false, nom: ''}, D.lire('nv-mode', {})); if (!MODE.nom) MODE.nom = (D.lire('topo', {}) || {}).nom || '';
  const lireJour = () => { const x = D.lire('nv-jour', null); return x && x.j === auj() ? x : {j: auj(), l: []}; };
  let JR = lireJour(), FILE = D.lire('nv-file', []), enCours = false, retard = false;
  const poster = (fn, a) => { FILE.push([fn, Object.assign({p_appareil: D.appareil()}, a)]); D.ecrire('nv-file', FILE); vider(); };
  function vider() {
    if (enCours || !FILE.length) return; enCours = true;
    D.rpc(FILE[0][0], FILE[0][1]).then(() => true, e => e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429 && !/trop/.test(e.message)).then(fini => { enCours = false; retard = !fini; if (fini) { FILE.shift(); D.ecrire('nv-file', FILE); vider(); } rafraichir(); });
  }
  // Envoie seulement ce qui a changé depuis la dernière copie de cet appel
  function synchroniser(e) {
    const av = e.env || {r: {}, f: '', v: '0/0'}, f = {p_dom: e.dom, p_ha: e.ha, p_autre: e.autre, p_einv: e.einv}, cle = JSON.stringify(f), r = {}, otes = Object.keys(av.r).filter(x => !e.r.includes(x)), vend = e.nd + '/' + e.nh;
    if (otes.length) poster('topo_del', {p_ids: otes.map(x => av.r[x])});
    e.r.forEach(x => { if (av.r[x]) { r[x] = av.r[x]; return; } r[x] = D.uuid(); poster('topo_add', Object.assign({p_id: r[x], p_agent: MODE.nom, p_categorie: REF.categorie(x), p_raison: x, p_at: e.at, p_appel: e.id}, f)); });
    if (av.f && av.f !== cle && e.r.some(x => av.r[x])) poster('topo_appel', Object.assign({p_appel: e.id}, f));
    if (vend !== av.v) poster('topo_vente', {p_appel: e.id, p_agent: MODE.nom, p_dom: e.nd, p_ha: e.nh});
    e.env = {r, f: cle, v: vend};
  }
  const raisonsDe = () => { const l = REF.liste, auto = C.detecter(S.note, l).concat(Object.keys(S.sg)); return uniques(auto.concat(S.plusR).map(REF.finale)).filter(r => !S.sansR.includes(r) && REF.map[r] !== 'x'); };
  function enregistrer() {   // -> nombre de raisons gardées
    if (JR.j !== auj()) JR = lireJour(); const R = raisonsDe(), i = JR.l.findIndex(x => x.id === S.id), v = S.v, vide = !R.length && !(v.dom + v.ha + v.einv); if (vide && i < 0) return 0;
    const e = i >= 0 ? JR.l[i] : {id: S.id, at: new Date().toISOString(), h: heure(new Date()), env: null}; if (i < 0) JR.l.push(e);
    Object.assign(e, {r: R, dom: v.dom > 0, ha: v.ha > 0, einv: v.einv > 0, autre: S.qui !== 'c', nd: v.dom, nh: v.ha, ne: v.einv});
    if (MODE.envoi) synchroniser(e); if (vide) JR.l.splice(i, 1); D.ecrire('nv-jour', JR); return R.length;
  }
  function retirerAppel(id) { const i = JR.l.findIndex(x => x.id === id), e = JR.l[i]; if (!e) return; if (e.env) { Object.assign(e, {r: [], nd: 0, nh: 0}); synchroniser(e); } JR.l.splice(i, 1); D.ecrire('nv-jour', JR); m({}); }
  // Appels du jour encodés dans la page actuelle : lus seulement, jamais modifiés
  function jourAncien() {
    const o = D.lire('topo', null); if (!o || o.jour !== auj() || !Array.isArray(o.journal)) return {l: [], v: {}}; const a = {}, l = [];
    o.journal.forEach(e => { const k = e.ap || e.id; if (!a[k]) { const f = (o.appels || {})[k] || {}; a[k] = {id: k, h: heure(new Date(e.at)), r: [], dom: !!f.dom, ha: !!f.ha, einv: !!f.einv, autre: !!f.autre, nd: f.dom ? 1 : 0, nh: f.ha ? 1 : 0, ne: f.einv ? 1 : 0, ancien: true}; l.push(a[k]); } a[k].r.push(REF.finale(e.r)); });
    return {l, v: o.ventes || {}};
  }
  const accuse = n => !n ? '' : MODE.envoi ? n + ' raison' + (n > 1 ? 's' : '') + ' envoyée' + (n > 1 ? 's' : '') + ' au Topo.' : 'Essai : ' + n + ' raison' + (n > 1 ? 's' : '') + ' gardée' + (n > 1 ? 's' : '') + ' ici, rien au Topo.';

  // ---------- Dossier ----------
  function ajoute(t, v, suite) {
    let dos = S.dos.slice(), ty = t; if (t === 'ean') ty = dos.some(d => d.t === 'eane' && d.v && d.v !== v) ? 'eang' : 'eane'; if (v) v = C.nettoyer(ty, v);
    const un = ['eane', 'eang', 'iban', 'mail', 'adr', 'bce', 'nom'].includes(ty), i = dos.findIndex(d => d.t === ty && (un || !d.v || d.v === v)), o = {t: ty, v, ed: !v, neuf: t === 'ean' && !!v};
    dos = dos.map(d => Object.assign({}, d, {neuf: false})); if (i >= 0) dos[i] = o; else dos.push(o);
    if (/^ean/.test(ty) && C.eanOk(v)) signal('Funnel'); m(Object.assign({dos, copie: false}, suite ? {} : {qt: ''}, ty === 'bce' && v ? {seg: 'P'} : {}));
  }
  const noter = (t, cle) => { const n = S.note.replace(/\s+$/, ''); m({note: (n ? n + '\n' : '') + t, copie: false, fait: cle}); };
  const nomAppelant = () => S.qui === 'c' ? '' : ((S.dos.find(d => d.t === 'nom') || {}).v || '').trim();
  const texteNote = () => (nomAppelant() ? 'Appelant : ' + nomAppelant() + '\n' : '') + S.note.trim();

  // ---------- Fenêtres ----------
  const boite = f => m({boite: f, saisie: '', menu: false, qt: ''}), fermer = e => { if (e && e.preventDefault) e.preventDefault(); m({boite: null, saisie: ''}); }, dire = (t, ...p) => boite(() => ({t, p}));
  const bMode = () => MODE.envoi
    ? {t: 'Envoi au Topo', p: ['Tes appels sont comptés dans Topo Admin, au nom de ' + MODE.nom + '.', "N'encode pas le même appel dans l'ancienne page : il compterait deux fois."], a: [{t: 'Revenir en essai', go: () => { MODE.envoi = false; D.ecrire('nv-mode', MODE); fermer(); }}]}
    : {t: 'Mode essai', p: ["Rien n'est envoyé au Topo : tes appels restent sur cet appareil.", "Pour les compter dans Topo Admin, écris ton prénom et active l'envoi. N'encode pas le même appel dans l'ancienne page : il compterait deux fois."], c: [{l: 'Ton prénom', v: S.saisie || MODE.nom, set: e => { MODE.nom = e.target.value.slice(0, 40); m({saisie: ''}); }, ok: activer}], a: [{t: "Activer l'envoi", n: true, go: activer}]};
  const activer = () => { MODE.nom = MODE.nom.trim(); if (!MODE.nom) return; MODE.envoi = true; D.ecrire('nv-mode', MODE); m({boite: null, etat: 'Envoi activé : tes prochains appels seront comptés dans le Topo.'}); };
  const bHeures = () => { const x = S.saisie.trim(), a = /^(\d{1,3})\s*(?:h|:)\s*(\d{1,2})?/i.exec(x), n = nb(x); return {t: 'Convertir des heures', p: ['Tape 4,5 ou 4h30.'], c: [{l: 'Heures', v: S.saisie, ph: '4,5', set: e => m({saisie: e.target.value})}], r: !x ? '' : a ? f2(+a[1] + (+a[2] || 0) / 60).replace(/,?0+$/, '') + ' heures' : n == null ? '…' : Math.floor(Math.round(n * 60) / 60) + ' h ' + deux(Math.round(n * 60) % 60) + ' min'}; };
  const bLexique = () => ({t: 'Lexique', p: [], l: K.LEXIQUE.map(x => ({t: x[0], go: () => lexique(x)}))}), lexique = x => boite(() => ({t: x[0], p: x[1], a: [{t: 'Tout le lexique', go: () => boite(bLexique)}]}));
  const MDP = '! @ # $ % ^ & *', bMdp = () => ({t: 'Caractères permis dans un mot de passe', p: [], r: MDP, a: [{t: S.cop === 'mdp' ? 'Copié' : 'Copier', go: () => copier(MDP, 'mdp')}]});
  const poste = k => (D.lire('nv-liens', {}) || {})[k] || D.lire({gf: 'vianeo-gf', intranet: 'vianeo-intranet', ticket: 'vianeo-ticket'}[k], '') || (k === 'gf' ? 'https://evportal.greenflux.com/' : '');   // adresses internes : sur le poste, jamais dans le code
  const bLiens = manque => () => { const P = D.lire('nv-liens', {}) || {}, ch = (k, l) => ({l, v: k in P ? P[k] : poste(k), ph: 'https://', set: e => { P[k] = e.target.value.trim(); if (!P[k]) delete P[k]; D.ecrire('nv-liens', P); rafraichir(); }}); return {t: 'Adresses de ton poste', p: [(manque ? 'Il manque cette adresse. ' : '') + "Copie-les depuis la barre d'adresse du navigateur. Elles restent sur cet appareil."], c: [ch('gf', 'Greenflux'), ch('intranet', 'Intranet'), ch('ticket', 'Formulaire de ticket')]}; };

  const bConf = () => ({t: 'Confidentialité et contact', p: ["Sur cet appareil : l'appel en cours, effacé à « Nouvel appel » ou le lendemain ; l'appel précédent, jusqu'à la fermeture de la page ; la liste de tes appels du jour. Le numéro national et la carte d'identité ne sont jamais gardés.", "Envoyé au Topo, seulement si tu actives l'envoi : les raisons d'appel et leur heure, les ventes, les cases Dom, HA, e-invoice et autre appelant, et ton prénom. Jamais un nom, un numéro ou la note.", "Ces envois sont gardés 6 mois chez Supabase et visibles dans Topo Admin seulement. Pour en effacer un : Ma journée, puis la corbeille.", 'Contact : mb.technogeek@atomicmail.io'], l: [{t: 'Politique de confidentialité du site', go: () => window.open('../confidentialite/', '_blank', 'noopener')}]});

  // Outils pas encore refaits : l'outil actuel s'ouvre par-dessus, rempli avec l'appel (il relit « simu-maj » à l'ouverture)
  function outil(titre, zone, radios) {
    const q = S.q, bi = S.cpt === 'bi', d = {app: 'simulateur-energie', cp: S.cp, zone, champs: {}, radios: Object.assign({seg: S.seg, cpt: bi ? 'bi' : 'simple', en: S.onE && S.onG ? 'both' : S.onG ? 'g' : 'e'}, S.estim ? {p: String(q.p), t: String(q.t), h: q.h === 'poele' ? 'poelegaz' : q.h, w: q.w, niv: String(q.n), ck: q.x.cuis ? 'gaz' : 'elec', ev: q.x.auto ? '1' : '0', clim: q.x.clim ? '1' : '0'} : {}, radios), periodes: {e: [], g: []}, ristourne: {}};
    const p = {tva6: S.seg === 'P' && S.tva6, knE: bi ? S.kJ : S.kE, knEN: bi ? S.kN : '', knG: S.kG, selE: S.ct, rgE1: S.iE1, rgE2: S.iE2, rgN1: bi ? S.iN1 : '', rgN2: bi ? S.iN2 : '', rgG1: S.iG1, rgG2: S.iG2, rgEd: S.jours, rgGd: S.jours, rgEs: S.dates ? S.du : '', rgGs: S.dates ? S.du : '', rgEe: S.dates ? S.au : '', rgGe: S.dates ? S.au : '', rgSigE: S.sig, rgSigG: S.sig, rgAc: S.acV};
    Object.keys(p).forEach(k => { if (p[k]) d.champs[k] = p[k]; });
    try { sessionStorage.setItem('simu-maj', JSON.stringify(d)); } catch (e) {} m({ancien: {t: titre, u: ANCIEN + '?nv=' + Date.now()}, menu: false});
  }

  // ---------- Case unique : code postal, numéro ou mot ----------
  const OUTILS = [['Estimer une consommation', 'ménage logement personnes kwh combien', () => va('prix', {estim: true})], ['Comparer les contrats', 'prix tarif easy flow empower direct basic combien offre', () => va('prix', {four: 'engie'})], ['Comparer avec les concurrents', 'luminus mega totalenergies bolt octa eneco ecofix fournisseur marché concurrence', () => va('prix', {four: 'tous'})], ['Tarif social', 'creg bim statut', () => { signal('Info Tarif Social'); va('prix', {four: 'engie', ct: 'Tarif social'}); }], ['Acompte souhaité par le client', 'bbp mensuel payer', () => va('prix')], ['Vérifier une régularisation', 'régul facture décompte index', () => va('facture', {fac: 'reg'})], ['Dates et plan de paiement', 'échéance domiciliation mensualités étaler délai échéancier', () => va('facture', {fac: 'plan'})], ['Préparer un contrat', 'funnel ean déménagement emménage take over move out ouverture identité', () => va('contrat')], ['Contacts du réseau', 'grd ores resa aieg rew sibelga fluvius panne odeur gaz téléphone', () => va('contacts')], ["Coordonnées d'ENGIE", 'iban compte adresse preuves téléphone', () => va('contacts')], ["Phrase pour un relevé d'index", 'mail index', () => va('contacts')], ['Panneaux solaires et batterie', 'injection compteur communicant pv', () => outil('Panneaux solaires et batterie', 'est', {pv: '1'})], ['Borne de recharge Vianeo', 'chargeur greenflux voiture', () => va('vianeo')], ['Ma journée', 'topo top 3 envoyer chef planning', () => va('jour')], ['Convertir des heures', 'pulse sdworks', () => boite(bHeures)], ['Caractères permis dans un mot de passe', 'mdp spéciaux', () => boite(bMdp)]];
  function chercher(q) {
    const out = [], x = q.trim(); if (!x) return out;
    if (/^\d{4}$/.test(x)) { const c = COM[x]; if (c) c.l.slice(0, 7).forEach(n => out.push({t: x + ' ' + n, g: 'Commune', f: () => commune(x, n)})); else out.push({t: LOC.length ? 'Code postal inconnu' : 'Utiliser ' + x, g: 'Commune', f: () => { if (!LOC.length) commune(x); }}); return out; }
    C.reconnaitre(x).forEach(r => { const t = C.TYPES[r.t === 'ean' ? 'eane' : r.t]; out.push({t: t.aff(r.v), g: r.t === 'ean' ? 'EAN' : t.l, f: () => ajoute(r.t, r.v)}); }); if (out.length) return out;
    if (/^[\d\s.+\-\/]+$/.test(x)) { const n = x.replace(/\D/g, '').length; out.push({t: n < 4 ? 'Continue : code postal, BP, EAN…' : n + ' chiffres : BP et CA en ont 10, un EAN 18', g: 'Pas encore reconnu', f: () => {}}); return out; }
    const mots = sa(x).split(/\s+/).filter(Boolean), ok = t => { const h = ' ' + sa(t).replace(/[^a-z0-9]+/g, ' '); return mots.every(y => h.includes(' ' + y)); };
    OUTILS.forEach(o => { if (ok(o[0] + ' ' + o[1])) out.push({t: o[0], g: 'Outil', f: o[2]}); });
    REF.liste.filter(ok).slice(0, 4).forEach(r => out.push({t: r, g: "Raison d'appel " + REF.code(r), f: () => m({plusR: S.plusR.concat(r), sansR: S.sansR.filter(y => y !== r), qt: '', copie: false})}));
    K.LEXIQUE.filter(l => ok(l[0] + ' ' + l[2])).slice(0, 3).forEach(l => out.push({t: l[0], g: 'Lexique', f: () => lexique(l)}));
    K.LIENS.filter(l => l[0] !== (S.seg === 'P' ? 0 : 1) && ok(l[2])).slice(0, 5).forEach(l => out.push({t: l[2], g: 'Lien à copier', f: () => { D.copier('https://' + l[3]); m({qt: '', etat: 'Lien copié : ' + l[2]}); }}));
    if (x.length >= 3) { const y = sa(x), l = LOC.filter(c => c.s.startsWith(y)); (l.length ? l : LOC.filter(c => c.s.includes(y))).slice(0, 5).forEach(c => out.push({t: c.c + ' ' + c.n, g: 'Commune', f: () => commune(c.c, c.n)})); }
    if (!out.length) out.push({t: 'Rien trouvé. Essaie « acompte », « solde » ou « index ».', g: '', f: () => {}});
    return out.slice(0, 9);
  }
  function coller(e) {   // tout ce qui est reconnu sans hésiter se range seul
    const t = (e.clipboardData || window.clipboardData).getData('text'), un = C.reconnaitre(t), tous = un.length ? [] : C.reconnaitreTout(t);
    if (un.length === 1) { e.preventDefault(); ajoute(un[0].t, un[0].v); m({etat: C.TYPES[un[0].t === 'ean' ? 'eane' : un[0].t].l.replace(' élec.', '') + ' rangé.'}); }
    else if (tous.length) { e.preventDefault(); tous.forEach(r => ajoute(r.t, r.v)); m({etat: tous.length + ' numéro' + (tous.length > 1 ? 's rangés.' : ' rangé.')}); }
    else if (/^\s*\d{4}\s*$/.test(t) && COM[t.trim()]) { e.preventDefault(); commune(t.trim()); }
  }

  // ---------- Planning, jauge ----------
  const PLAN = document.createElement('div'); PLAN.className = 'plann'; PLAN.innerHTML = '<button type="button" class="bc">Mon planning</button><span class="ptxt"></span><div class="ppop" hidden></div>';
  const prochaine = () => { try { if (!localStorage.getItem('cal-lien')) return ''; } catch (e) { return ''; } const c = D.lire('cal-cache', null), n = Date.now(); if (!c || !Array.isArray(c.e)) return ''; const s = c.e.filter(x => x[0] > n && C.iso(new Date(x[0])) === auj()).sort((a, b) => a[0] - b[0])[0]; return s ? ', ' + String(s[2]).charAt(0).toLowerCase() + String(s[2]).slice(1) + ' à ' + heure(new Date(s[0])) : ''; };

  function fichier() {
    const l = [], d = new Date(), R = raisonsDe(); l.push('Appel du ' + C.court(d) + ' à ' + heure(d) + (MODE.nom ? ', ' + MODE.nom : ''), ''); l.push('Appelant : ' + (nomAppelant() || (S.qui === 'c' ? 'le client' : 'autre appelant')));
    const v = [S.v.dom && 'Dom ×' + S.v.dom, S.v.ha && 'HA ×' + S.v.ha, S.v.einv && 'e-invoice ×' + S.v.einv].filter(Boolean); if (v.length) l.push('Vendu : ' + v.join(', '));
    if (R.length) l.push('', "Raisons d'appel :", ...R.map(r => '- ' + (REF.code(r) ? REF.code(r) + ' ' : '') + r));
    const n = S.dos.filter(x => x.v && x.t !== 'nom').map(x => C.TYPES[x.t].l + ' : ' + C.TYPES[x.t].aff(x.v)); if (S.cp) n.unshift('Commune : ' + S.cp + ' ' + S.com); if (n.length) l.push('', ...n); if (S.note.trim()) l.push('', 'Note :', S.note.trim());
    D.telecharger('Appel ' + C.iso(d) + ' ' + heure(d).replace(':', 'h') + '.txt', l.join('\r\n')); m({etat: 'Appel enregistré en fichier texte.'});
  }

  // ==================== Ce que le gabarit affiche ====================
  function valeurs() {
    const s = S, V = {}, pil = (t, on, go) => ({t, on, cls: on ? 'on' : '', go}), TX = T(), raisons = raisonsDe(), pro = s.seg === 'P';
    // --- Case unique ; le jaune montre toujours l'étape suivante de l'appel
    const sugs = chercher(s.qt), sel = Math.min(s.sel, Math.max(0, sugs.length - 1)), etape = !s.cp ? 'cp' : !s.note.trim() ? 'note' : !s.copie ? 'copier' : 'nouvel';
    V.q = s.qt; V.surQ = e => m({qt: e.target.value, sel: 0}); V.aSugs = sugs.length > 0; V.sugs = sugs.map((x, i) => ({t: N(x.t), g: x.g, cls: i === sel ? 'on' : '', go: x.f})); V.colleQ = coller; V.champQ = el => { if (!s.cp && innerWidth > 980) el.focus(); };
    V.toucheQ = e => { if (e.key === 'Enter' && sugs[sel]) { e.preventDefault(); sugs[sel].f(); } else if (e.key === 'Escape') m({qt: ''}); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); m({sel: Math.max(0, Math.min(sugs.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1)))}); } };
    V.omniCls = 'omni' + (etape === 'cp' ? ' j' : ''); V.omniPh = s.cp ? 'Colle un numéro ou cherche' : 'Code postal du client'; V.aAide = !s.cp && !s.dos.length && !s.qt;
    V.essai = !MODE.envoi; V.ouvrirMode = () => boite(bMode); V.aPrec = !!PREC; V.reprendre = () => { const p = PREC, plein = s.note.trim() || s.cp || s.dos.length || raisons.length; garderPrec(plein ? photo() : null); m(Object.assign(neuf(), p, {etat: 'Appel précédent repris.', fait: '', menu: false, mob: 'appel'})); };
    V.segs = [pil('Privé', !pro, () => m({seg: 'R', ct: s.ct === 'Bâtiment vide' ? '' : s.ct, ctC: '', fait: ''})), pil('Pro', pro, () => m({seg: 'P', ct: ['Tarif social', 'Maison vide', 'Basic Online variable'].includes(s.ct) ? '' : s.ct, ctC: '', fait: ''}))];
    V.quis = [pil('Client', s.qui === 'c', () => m({qui: 'c', copie: false})), pil('Autre appelant', s.qui !== 'c', () => m({qui: 'a', copie: false, dos: s.dos.some(d => d.t === 'nom') ? s.dos : [{t: 'nom', v: '', ed: true}].concat(s.dos)}))];
    // --- Dossier
    const L = [], reseau = [s.onE && s.grdE ? grdNom(s.grdE) : '', s.onG && s.grdG ? grdNom(s.grdG) : ''], nomsRes = uniques(s.grdE || s.grdG ? [s.grdE && grdNom(s.grdE), s.grdG && grdNom(s.grdG)] : []);
    if (s.cp) {
      const b = {l: 'Commune', v: s.cp + ' ' + s.com, lu: true, ed: false, mal: '', cop: () => copier(s.cp, 'cp'), oter: () => m({cp: '', com: '', grdE: '', grdG: '', resE: [], resG: [], coef: null, cpMal: false, onG: true}), k: 'cp'}, deuxR = s.resE.length > 1 && !s.grdE ? ['resE', 'grdE', 'électrique'] : s.resG.length > 1 && !s.grdG ? ['resG', 'grdG', 'de gaz'] : null;
      if (s.cpMal) L.push(Object.assign(b, {mal: 'Code postal inconnu.'}));
      else if (deuxR) { const r = s[deuxR[0]]; L.push(Object.assign({}, b, {mal: 'Quel réseau ' + deuxR[2] + ' ? ' + r.map(grdNom).join(' ou '), act: grdNom(r[0]), actGo: () => m({[deuxR[1]]: r[0]})})); r.slice(1).forEach((x, i) => L.push(Object.assign({}, b, {k: 'cp' + i, l: '', v: '', act: grdNom(x), actGo: () => m({[deuxR[1]]: x})}))); }
      else L.push(Object.assign(b, {act: nomsRes.length > 1 && nomsRes.every(x => /^Fluvius/.test(x)) ? 'Fluvius' : nomsRes.join(' et ').replace(/^Fluvius .*/, 'Fluvius'), actGo: () => va('contacts')}));
    }
    s.dos.forEach((d, i) => {
      if (d.t === 'nom' && s.qui === 'c') return; const Y = C.TYPES[d.t], v = d.v.replace(/\s/g, ''), ib = d.t === 'iban' && v ? C.ibanOk(d.v) : ''; let mal = '';
      if (d.t === 'iban' && v) { if (C.IBAN_ENGIE.some(x => v.endsWith(x))) mal = "C'est le compte d'ENGIE, pas celui du client."; else if (!ib) mal = 'Numéro incomplet ou faux.'; }
      if (/^ean/.test(d.t) && v && !C.eanOk(v)) mal = 'EAN incomplet ou faux.'; if (d.t === 'BP' && v && !/^1\d{9}$/.test(v)) mal = 'Un BP a 10 chiffres et commence par 1.'; if (d.t === 'CA' && v && !/^2\d{9}$/.test(v)) mal = v.length > 10 ? 'Erreur ou client Business (autre CRM).' : 'Un CA a 10 chiffres et commence par 2.'; if (d.t === 'bce' && v && !C.bceOk(v)) mal = "Numéro d'entreprise incomplet ou faux.";
      const chg = o => m({dos: s.dos.map((x, j) => j === i ? Object.assign({}, x, o) : x), copie: false}), ed = !!d.ed, prop = ib || v;
      L.push({k: d.t + i, l: Y.l, v: Y.aff(ib || d.v), brut: d.v, ph: Y.ph, lu: !ed, ed, mal, set: e => { const x = C.nettoyer(d.t, e.target.value), nv = ['BP', 'CA', 'eane', 'eang', 'bce'].includes(d.t) ? x : e.target.value; chg({v: nv}); if (/^ean/.test(d.t) && C.eanOk(nv)) signal('Funnel'); if (d.t === 'bce' && C.bceOk(nv)) m({seg: 'P'}); },
        act: ed || mal || !v ? '' : d.t === 'iban' ? 'Masqué' : d.t === 'bce' ? 'Fiche' : '', actGo: () => { if (d.t === 'bce') window.open('https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?lang=fr&ondernemingsnummer=' + v, '_blank', 'noopener'); else copier(C.par(prop.slice(0, 4) + prop.slice(4, -3).replace(/./g, '*') + prop.slice(-3), 4), d.t + i); },
        neuf: d.neuf && /^ean/.test(d.t) ? (d.t === 'eane' ? "C'est plutôt le gaz" : "C'est plutôt l'électricité") : '', neufGo: () => { const ot = d.t === 'eane' ? 'eang' : 'eane'; m({dos: s.dos.map((x, j) => j === i ? Object.assign({}, x, {t: ot}) : x.t === ot ? Object.assign({}, x, {t: d.t}) : x)}); },
        cop: () => copier(d.t === 'iban' ? C.par(prop, 4) : d.t === 'tel' ? d.v.replace(/\D/g, '').replace(/^0(?!0)/, '') : ['mail', 'adr', 'nom'].includes(d.t) ? d.v.trim() : v, d.t + i), oter: () => m(Object.assign({dos: s.dos.filter((x, j) => j !== i), copie: false}, d.t === 'nom' ? {qui: 'c'} : {}))});
    });
    V.dossier = L.map(r => Object.assign({}, r, {mal: N(r.mal || ''), vc: /^(eane|eang|iban)/.test(r.k) ? 'v lg' : 'v', fait: s.cop === r.k, pasfait: s.cop !== r.k, act: r.act || '', neuf: r.neuf || '', lcop: 'Copier : ' + r.l, lot: 'Retirer : ' + r.l}));
    const aj = [['BP', 'BP'], ['CA', 'CA'], ['EAN', 'eane'], ['compte', 'iban'], ['téléphone', 'tel'], ['e-mail', 'mail'], ['adresse', 'adr'], ['entreprise', 'bce']];
    V.ajouts = aj.map((x, i) => ({t: x[0], s: i < aj.length - 1 ? ',' : '', go: () => { ajoute(x[1] === 'eane' && s.dos.some(d => d.t === 'eane' && d.v) ? 'eang' : x[1], ''); requestAnimationFrame(() => { const l = document.querySelectorAll('.dos input'); if (l.length) l[l.length - 1].focus(); }); }}));
    // --- Note, raisons, ventes, actions
    V.note = s.note; V.noteCls = 'note' + (etape === 'note' ? ' j' : ''); V.surNote = e => m({note: e.target.value, copie: false, etat: ''});
    V.raisons = raisons.map(r => ({c: REF.code(r) || '–', n: r, lot: 'Retirer : ' + r, oter: () => m({sansR: s.sansR.concat(r), plusR: s.plusR.filter(x => x !== r), copie: false})})); V.sansRaison = !raisons.length;
    V.proposees = C.idees(s.note, REF.liste).filter(x => !raisons.includes(x) && !s.sansR.includes(x)).slice(0, 2).map(x => ({n: x, go: () => m({plusR: s.plusR.concat(x), copie: false})}));
    V.ventes = [['Dom', 'dom'], ['HA', 'ha'], ['e-invoice', 'einv']].map(x => { const pose = n => () => m({v: Object.assign({}, s.v, {[x[1]]: Math.max(0, s.v[x[1]] + n)}), copie: false}); return {t: x[0], n: s.v[x[1]], lm: 'Retirer : ' + x[0], lp: 'Ajouter : ' + x[0], moins: pose(-1), plus: pose(1)}; });
    V.copOff = !s.note.trim() && !raisons.length; V.copCls = 'bt' + (etape === 'copier' ? ' j' : ''); V.copTxt = s.copie ? 'Note copiée' : 'Copier la note'; V.nouvCls = 'bt' + (etape === 'nouvel' ? ' j' : '');
    V.copierNote = () => {
      const t = texteNote(), a = accuse(enregistrer()), id = s.id, fin = ok => { if (S.id === id) m({copie: ok, etat: (!t ? '' : ok ? 'Colle-la dans le programme. ' : 'Copie impossible : ton navigateur la bloque. ') + a}); };
      if (t) D.copier(t).then(fin); else fin(true);
    };
    V.nouvel = () => { const rempli = s.note.trim() || s.cp || s.dos.length || raisons.length, a = s.copie ? '' : accuse(enregistrer()); if (rempli) garderPrec(photo()); m(Object.assign(neuf(), {fait: '', etat: a, mob: 'appel', qt: '', cx: '', vue: s.vue === 'jour' ? 'prix' : s.vue})); if (innerWidth > 980) { const c = document.querySelector('.omni input'); if (c) c.focus(); } };
    V.fichier = fichier; V.etat = N(s.etat) + (FILE.length && retard ? ' Pas de connexion : ' + FILE.length + ' envoi' + (FILE.length > 1 ? 's' : '') + ' en attente, tout repartira seul.' : '');
    // --- Onglets
    V.mob = s.mob; V.ongAppel = 'seulmob' + (s.mob === 'appel' ? ' on' : ''); V.versAppel = () => m({mob: 'appel'}); V.poserJauge = el => el.appendChild($('jr'));
    V.onglets = [['prix', 'Prix', 'Combien ?'], ['facture', 'Facture', 'Pourquoi ce montant ?'], ['contrat', 'Contrat', 'Je déménage, je change'], ['contacts', 'Contacts et liens', 'Qui, où, quel lien ?'], ['vianeo', 'Vianeo', 'Ma borne']].map(x => ({t: x[1], s: N(x[2]), cls: s.vue === x[0] ? 'on' : '', cur: s.vue === x[0] ? 'page' : null, go: () => va(x[0])}));
    if (JR.j !== auj()) JR = lireJour(); const vieux = jourAncien(), nA = vieux.l.length + JR.l.length, alerte = PLAN.firstChild.classList.contains('blink'); V.jourCls = (s.vue === 'jour' ? 'on' : '') + (alerte ? ' alerte' : ''); V.versJour = () => va('jour'); V.jourTxt = nA + ' appel' + (nA > 1 ? 's' : '') + prochaine();
    V.menuOuvert = s.menu; V.ouvrirMenu = () => m({menu: !s.menu});
    V.menu = (PREC ? [["Reprendre l'appel précédent", 'Celui-ci restera accessible de la même façon', V.reprendre]] : []).concat([['Envoi au Topo', MODE.envoi ? 'Activé, au nom de ' + MODE.nom : "En essai : rien n'est envoyé", () => boite(bMode)], ['Mon planning', 'Activités suivantes et alertes', () => va('jour')], ['Lexique', 'Énergie verte, taxes, indices', () => boite(bLexique)], ['Convertir des heures', '4,5 = 4 h 30', () => boite(bHeures)], ['Mot de passe', 'Caractères permis', () => boite(bMdp)]]).map(x => ({t: x[0], s: x[1], go: x[2]})); V.confidentialite = () => boite(bConf);
    ['Prix', 'Facture', 'Contrat', 'Contacts', 'Vianeo', 'Jour'].forEach(x => { V['est' + x] = s.vue === x.toLowerCase(); });
    V.stubPv = () => outil('Panneaux solaires et batterie', 'est', {pv: '1'}); V.stubApp = () => outil('Appareils un par un', 'est'); V.stubCh = () => outil('Contrat changé en cours de période', 'reg'); V.stubFut = () => outil('Estimer une facture à venir', 'reg');
    // --- Fenêtres
    const b = s.boite ? s.boite() : null; V.boite = !!b; V.boiteT = b ? N(b.t) : ''; V.boiteP = b ? (b.p || []).map(t => ({t: N(t)})) : []; V.boiteC = b ? (b.c || []).map(x => Object.assign({ph: ''}, x, {touche: e => { if (e.key === 'Enter' && x.ok) { e.preventDefault(); x.ok(); } }})) : []; V.boiteR = b ? b.r || '' : ''; V.boiteL = b ? b.l || [] : []; V.boiteA = b ? [{t: 'Fermer', cls: '', go: fermer}].concat((b.a || []).map(x => ({t: x.t, cls: x.n ? 'n' : '', go: x.go}))) : [];
    V.fermer = fermer; V.dehors = e => { if (e.target.tagName === 'DIALOG') fermer(); }; V.montrer = el => { if (!el.open) el.showModal(); }; V.ancien = !!s.ancien; V.ancienT = s.ancien ? s.ancien.t : ''; V.ancienU = s.ancien ? s.ancien.u : ''; V.fermerAncien = e => { if (e && e.preventDefault) e.preventDefault(); try { sessionStorage.removeItem('simu-maj'); } catch (x) {} m({ancien: null}); };
    const fait = !!s.fait && s.fait === s.vue; V.ajCls = 'bt n' + (fait ? ' fait' : ''); V.ajTxt = fait ? 'Ajouté à la note' : 'Ajouter à la note';

    // --- Prix, contrat et acompte repris partout
    const remT = s.remH == null ? !pro : !s.remH, X = Object.assign({}, s, {remT, tva6: pro && s.tva6}), REG = TX ? C.region(TX, s) : '', XR = REG ? X : Object.assign({}, X, {grdE: 'ores', grdG: 'ores'}), c0 = TX && s.ct ? C.cout(TX, X, s.ct) : null, choisi = c0 && c0.ok ? c0 : null, durée = ct => C.duree(TX, XR, ct);   // sans code postal : la Wallonie sert d'exemple
    V.onE = s.onE; V.onG = s.onG; V.basE = () => m({onE: !s.onE || !s.onG, fait: ''}); V.basG = () => m({onG: !s.onG || !s.onE, fait: ''}); V.tva6 = s.tva6; V.basTva6 = () => m({tva6: !s.tva6, fait: ''}); V.estPro = pro; V.panne = s.panne; V.relire = lireTout; V.bi = s.cpt === 'bi';
    if (V.estPrix) {
      const manqueE = s.onE && (s.cpt === 'bi' ? nb(s.kJ) == null && nb(s.kN) == null : nb(s.kE) == null), manqueG = s.onG && nb(s.kG) == null, gr = v => /^\d{4,}$/.test(v) ? f0(+v) : v, net = t => t.replace(/[^\d,]/g, ''), pasGaz = !!s.cp && !s.cpMal && s.resE.length > 0 && !s.resG.length;
      V.offE = !s.onE; V.offG = !s.onG; V.mono = s.cpt !== 'bi'; ['kE', 'kJ', 'kN', 'kG'].forEach(k => { V[k] = gr(s[k]); V['sur' + k.charAt(0).toUpperCase() + k.slice(1)] = champ(k, net); });
      V.kECls = 'sai' + (s.onE ? manqueE && s.cp ? ' j' : '' : ' off'); V.kGCls = 'sai' + (s.onG ? manqueG && s.cp ? manqueE ? ' jp' : ' j' : '' : ' off'); V.kGl = nb(s.kG) && s.onG ? 'Gaz (' + f0(nb(s.kG) / coef()) + NB + 'm³)' : 'Gaz par an'; V.sansGaz = pasGaz ? 'Pas de réseau de gaz à ' + s.com + '.' : '';
      V.cpts = [pil('Simple', s.cpt !== 'bi', () => m({cpt: 'mono', kE: s.cpt === 'bi' ? String((nb(s.kJ) || 0) + (nb(s.kN) || 0) || '') : s.kE})), pil('Jour et nuit', s.cpt === 'bi', () => { const k = nb(s.kE); m(Object.assign({cpt: 'bi'}, s.cpt === 'bi' || k == null ? {} : {kJ: String(Math.ceil(k / 2)), kN: String(Math.floor(k / 2))})); })];
      // Estimation du ménage
      V.estimOuvert = s.estim; V.estimTxt = s.estim ? 'Fermer' : 'Estimer';
      const remplir = q => { const r = C.estimer(q); signal('Acompte'); return {q, kE: String(r.e), kJ: String(Math.ceil(r.e / 2)), kN: String(Math.floor(r.e / 2)), kG: String(r.g), onE: true, onG: r.g > 0 && !pasGaz, estim: true, fait: ''}; };
      V.basEstim = () => m(s.estim ? {estim: false} : manqueE || manqueG ? remplir(pasGaz && s.q.h === 'gaz' ? Object.assign({}, s.q, {h: 'mazout', w: 'elec'}) : s.q) : {estim: true});
      const ch = (k, v) => () => m(remplir(Object.assign({}, s.q, {[k]: v}))), op = (k, l) => l.map(x => pil(x[0], s.q[k] === x[1], ch(k, x[1])));
      V.estimLignes = [{t: 'Personnes', o: op('p', [['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5 et plus', 5]])}, {t: 'Logement', o: op('t', [['Appartement', 0], ['2 façades', 1], ['3 façades', 2], ['4 façades', 3]])}, {t: 'Chauffage', o: op('h', [['Gaz', 'gaz'], ['Électrique', 'elec'], ['Pompe à chaleur', 'pac'], ['Mazout', 'mazout'], ['Pellets', 'pellets'], ['Poêle au gaz', 'poele']])}, {t: 'Eau chaude', o: op('w', [['Gaz', 'gaz'], ['Boiler électrique', 'elec'], ['Autre', 'autre']])}, {t: 'Habitudes', o: op('n', [['Économe −20' + NB + '%', 0.8], ['Relax −10' + NB + '%', 0.9], ['Calories +10' + NB + '%', 1.1]])}, {t: 'En plus', o: [['Voiture électrique', 'auto'], ['Climatisation', 'clim'], ['Cuisson au gaz', 'cuis']].map(x => pil(x[0], !!s.q.x[x[1]], ch('x', Object.assign({}, s.q.x, {[x[1]]: !s.q.x[x[1]]}))))}];
      // Tableau. Sans code postal : prix de Wallonie, sans montant par mois
      const tous = s.four === 'tous', Y = XR, regA = REG || 'Wallonie', k1 = pro ? 1 : 1.06;
      V.fours = [pil('ENGIE', !tous, () => m({four: 'engie', fait: '', plus: false})), pil('Tous les fournisseurs', tous, () => { signal('Simulation'); m({four: 'tous', fait: '', plus: false}); })]; V.vueEngie = !tous; V.vueTous = tous; V.surAn = s.surAn; V.basBase = () => m({surAn: !s.surAn, fait: ''});
      V.thNom = tous ? 'Fournisseur et contrat' : 'Contrat'; V.thMois = pro ? 'Par mois HTVA' : 'Par mois'; V.contrats = []; V.tableNote = ''; V.plusTxt = ''; V.aPlus = false; V.voirPlus = () => m({plus: true});
      const dispo = TX ? uniques((TX.mois_dispo || []).map(m10)).sort().reverse() : []; V.moisL = dispo.map(x => ({v: x, t: C.moisLbl(x)})); V.mois = TX ? m10(TX.mois) : ''; V.aMois = !tous && dispo.length > 1; V.surMois = e => { const x = e.target.value; lireMois(x); m({mois: x === DERNIER ? '' : x, fait: ''}); };
      let ctv = s.ct, ctC = s.ctC, off = null, rc = null, c = null; V.aTable = !!TX && (!tous || !!CARTES);
      if (TX && !tous) {
        const [cour, part] = C.contrats(TX, Y), calc = n => ({n, c: REG ? C.cout(TX, X, n) : {ok: false}}); let l = cour.map(calc); const complet = x => x.c.ok && !x.c.manque.length;
        if (l.some(complet)) l.sort((a, z) => (complet(z) - complet(a)) || (a.c.ok && z.c.ok ? a.c.an - z.c.an : 0)); if (!ctv && l[0] && complet(l[0])) ctv = l[0].n; if (ctv && !cour.concat(part).includes(ctv)) ctv = l[0] && complet(l[0]) ? l[0].n : '';
        const aPart = part.filter(n => s.plus || n === 'Tarif social' || n === ctv); l = l.concat(aPart.map(calc));
        V.contrats = l.map(x => {
          const e = s.onE ? C.lignes(TX, Y, 'e', x.n) : null, g = s.onG ? C.lignes(TX, Y, 'g', x.n) : null, on = ctv === x.n, px = (z, f) => f2((C.prixEnergie(z, f, s.surAn) + z.vert) * k1), fx = z => z ? +z.ener.fixe_an || 0 : 0, mq = x.c.ok && x.c.manque.length ? (x.c.manque[0] === 'g' ? 'sans le gaz' : "sans l'électricité") : '';
          return {n: x.n, cho: 'cho', d: durée(x.n), on, cls: 'cl' + (on ? ' sel' : ''), go: () => { signal(x.n === 'Tarif social' ? 'Info Tarif Social' : 'Simulation'); m({ct: x.n, fait: ''}); }, e: e ? s.cpt === 'bi' ? px(e, 'j') + ' / ' + px(e, 'n') : px(e, 'k') : '–', g: g ? px(g, 'k') : '–', f: f0((fx(e) + fx(g)) * k1), m: x.c.ok ? eu(pro ? x.c.moisH : x.c.mois) : '–', t: mq || (x.c.ok && pro ? '(' + eu(x.c.mois) + ' TVAC)' : '')};
        });
        const caches = part.filter(n => n !== 'Tarif social' && n !== ctv); V.tableNote = (V.aMois ? '' : 'Prix ' + C.deMois(m10(TX.mois)) + ', ') + (pro ? 'hors TVA' : 'TVA 6' + NB + '% comprise') + (REG ? '' : ', en Wallonie') + '. Énergie seule par kWh, tout compris par mois.'; V.aPlus = !s.plus && caches.length > 0; V.plusTxt = 'Voir ' + liste(caches);
      } else if (TX && CARTES) {
        let l = C.offres(CARTES, s.seg, regA).filter(o => (!s.onE || o.e) && (!s.onG || o.g)).map(o => ({o, k: o.f + ' ' + o.n, r: REG ? C.coutOffre(TX, X, o) : null})); if (l.some(x => x.r)) l = l.filter(x => x.r).sort((a, z) => a.r.an - z.r.an);
        if (!l.some(x => x.k === ctC)) ctC = l[0] && l[0].r ? l[0].k : ''; const vis = s.plus ? l : l.filter((x, i) => i < 7 || x.o.f === 'ENGIE' || x.k === ctC);
        V.contrats = vis.map(x => { const on = ctC === x.k, e = s.onE ? x.o.e : null, g = s.onG ? x.o.g : null, p = (z, i) => f2((z[i] == null ? z[5] : z[i]) + (z[9] || 0)); return {n: x.k, cho: 'cho l2', d: x.o.type + ', ' + String(x.o.duree).replace('indéterminée', 'durée indéterminée'), on, cls: 'cl' + (x.o.f === 'ENGIE' ? ' eng' : '') + (on ? ' sel' : ''), go: () => { signal('Simulation'); m({ctC: x.k, fait: ''}); }, e: e ? s.cpt === 'bi' ? p(e, 6) + ' / ' + p(e, 7) : p(e, 5) : '–', g: g ? p(g, 5) : '–', f: f0((e ? e[4] : 0) + (g ? g[4] : 0)), m: x.r ? eu(x.r.mois) : '–', t: x.r && pro ? '(' + eu(x.r.moisT) + ' TVAC)' : ''}; });
        off = l.find(x => x.k === ctC) || null; rc = off && off.r; V.tableNote = 'Cartes ' + C.deMois(CARTES.mois + '-01') + (pro ? ', hors TVA' : '') + ', promotions non comptées.' + (REG ? '' : ' Prix de Wallonie.'); V.aPlus = !s.plus && l.length > vis.length; V.plusTxt = 'Voir les ' + l.length + ' contrats';
      } else V.tableNote = s.panne ? '' : 'Chargement des prix…';
      // Réponse
      if (!tous && ctv && REG) c = C.cout(TX, X, ctv); const ok = tous ? !!rc : !!(c && c.ok); V.avecPrix = ok; V.sansPrix = !ok;
      const il = []; if (!s.cp) il.push('le code postal'); else if (s.onE && !s.grdE) il.push('le réseau électrique'); else if (s.onG && !s.grdG) il.push('le réseau de gaz'); if (manqueE || manqueG) il.push('la consommation'); V.ilFaut = N(!TX ? s.panne || 'Les prix arrivent…' : 'Il manque ' + (liste(il) || 'un contrat pour ces deux énergies') + '.');
      V.remOn = s.rem && !tous; V.remOff = !s.rem && !tous; V.basRem = () => m({rem: true}); ['remK', 'remG', 'remA'].forEach(k => { V[k] = s[k]; V['surR' + k.slice(1)] = champ(k); }); V.remH = !remT; V.basRemH = () => m({remH: remT, fait: ''});
      V.veut = s.veut; V.surVeut = e => { signal('Acompte'); m({veut: e.target.value, fait: ''}); }; V.veutU = pro ? '€ TVAC par mois' : '€ par mois'; V.veutTxt = ''; V.cartes = []; V.rEcart = ''; V.rLignes = [];
      if (ok) {
        const an = tous ? rc.anT : c.an * c.tva, mE = tous ? rc.me : pro ? c.meH : c.me, mG = tous ? rc.mg : pro ? c.mgH : c.mg, tot = mE + mG;
        V.rNom = tous ? ctC : ctv; V.rSous = tous ? off.o.type + ', ' + String(off.o.duree).replace('indéterminée', 'indét.') + (off.o.promo ? ', promotion en cours' : '') : [durée(ctv), 'réseau ' + liste(uniques(reseau))].filter(Boolean).join(', ') + (c.manque.length ? (c.manque[0] === 'g' ? ', sans le gaz' : ", sans l'électricité") : '');
        V.rMois = f0(tot) + NB + '€'; V.rMoisT = pro ? 'HTVA (' + eu(tous ? rc.moisT : c.mois) + ' TVAC)' : ''; V.rDeux = mE > 0 && mG > 0; V.rPe = Math.round(mE * 100 / (tot || 1)); V.rPg = 100 - V.rPe; V.rMe = eu(mE); V.rMg = eu(mG); V.rTab = !tous; V.rTva = pro ? 'Par an (HTVA)' : 'Par an (TVAC)';
        if (!tous) {
          const k = pro ? 1 : c.tva, cel = (x, i) => x ? Math.abs(x.L[i]) < 0.005 ? '–' : eu(x.L[i] * k) : '–'; V.rLignes = C.PARTS.map((l, i) => ({l, e: cel(c.e, i), g: cel(c.g, i), cls: '', nul: ![c.e, c.g].some(x => x && Math.abs(x.L[i]) > 0.005)})).filter(x => !x.nul).concat([{l: 'Total ' + eu(c.an * k), e: c.e ? eu(c.e.tot * k) : '–', g: c.g ? eu(c.g.tot * k) : '–', cls: 'to'}]);
          V.cartes = [['électricité', 'e', s.onE], ['gaz', 'g', s.onG]].map(x => ({t: x[0], u: x[2] ? C.carte(TX, X, x[1], ctv) : ''})).filter(x => x.u);
        } else if (s.ct) { const en = C.offres(CARTES, s.seg, regA).filter(o => o.f === 'ENGIE'), z = en.find(o => o.n === s.ct.replace(/ variable$/, '')) || en.find(o => o.n === s.ct), re = z ? C.coutOffre(TX, X, z) : null; if (re && 'ENGIE ' + z.n !== ctC) { const d = re.mois - rc.mois; V.rEcart = N(d > 0 ? eu(d) + ' de moins par mois que ' + s.ct + ' chez ENGIE.' : d < 0 ? eu(-d) + ' de plus par mois que ' + s.ct + ' chez ENGIE.' : 'Même montant que ' + s.ct + ' chez ENGIE.'); } }
        const w = nb(s.veut);
        if (w) { const dif = an - 12 * w; V.veutTxt = N(Math.abs(dif) < 12 ? 'Cet acompte couvre sa consommation.' : dif > 0 ? 'Il lui manquera environ ' + eu(dif) + ' à la régularisation.' : 'Il récupérera environ ' + eu(-dif) + ' à la régularisation.'); if (!tous && dif >= 12) { const F = ((c.e ? c.e.f : 0) + (c.g ? c.g.f : 0)) * c.tva, va1 = an - F, q = Math.max(0, (12 * w - F) / va1); V.veutTxt += N(' ' + eu(w) + ' couvrent ' + liste([c.e ? f0(c.e.kwh * q) + " kWh d'électricité" : '', c.g ? f0(c.g.kwh * q) + ' kWh de gaz' : ''].filter(Boolean)) + ' par an.'); } }
        V.ajPrix = () => { signal('Simulation'); noter((tous ? ctC : ctv + (durée(ctv) ? ' (' + durée(ctv) + ')' : '')) + ' : ' + Math.round(tot) + ' €/mois' + (pro ? ' HTVA' : '') + (V.rDeux ? ", dont " + mE + " € d'électricité et " + mG + ' € de gaz' : '') + '.', 'prix'); };
      }
      V.aCartes = V.cartes.length > 0;
    }

    // --- Facture
    if (V.estFacture) {
      V.facPlan = s.fac === 'plan'; V.facReg = !V.facPlan; V.facs = [pil('Vérifier une régularisation', V.facReg, () => m({fac: 'reg', fait: ''})), pil('Dates et plan de paiement', V.facPlan, () => m({fac: 'plan', fait: ''}))];
      const idx = k => e => { signal('Rectif explications'); m({[k]: e.target.value.replace(/[^\d.,]/g, ''), fait: ''}); }; ['iE1', 'iE2', 'iN1', 'iN2', 'iG1', 'iG2'].forEach(k => { V[k] = s[k]; V['sur' + k.charAt(0).toUpperCase() + k.slice(1)] = idx(k); });
      ['jours', 'acV', 'fm', 'pd', 'fd', 'm1', 'sig'].forEach(k => { V[k] = s[k]; V['sur' + k.charAt(0).toUpperCase() + k.slice(1)] = champ(k); }); V.surFm = e => { if (s.fois > 1) signal('Plan de paiement'); m({fm: e.target.value, fait: ''}); };
      const an = v => !v || /^(19|20)\d\d-/.test(v); V.surDu = e => { if (an(e.target.value)) m({du: e.target.value, fait: ''}); }; V.surAu = e => { if (an(e.target.value)) m({au: e.target.value, fait: ''}); }; V.surFd = e => { if (an(e.target.value)) m({fd: e.target.value, fait: ''}); }; V.surPd = e => { if (an(e.target.value)) m({pd: e.target.value, fait: ''}); };
      const Z = Object.assign({}, X, s.dates ? {} : {du: '', au: ''}), P = C.periode(Z), bi = s.cpt === 'bi'; V.avecDates = s.dates; V.sansDates = !s.dates; V.dateDu = s.du; V.dateAu = s.au || (s.du ? new Date(P.b).toISOString().slice(0, 10) : ''); V.joursT = P.j + ' jours'; V.mettreDates = () => m({dates: true, fait: ''}); V.oterDates = () => m({dates: false, jours: String(P.j), du: '', au: '', fait: ''});
      V.biIdx = bi; V.iEl = bi ? 'Élec. jour' : 'Électricité'; V.coefT = s.coef ? 'Coefficient ' + String(coef()).replace('.', ',') + ' (' + s.coef.station + ', ' + s.coef.periode + ')' : 'Coefficient moyen : 11,55'; V.regCt = s.ct; V.regCtCls = 'sel' + (s.ct || !s.cp ? '' : ' j'); V.regCts = TX ? [].concat(...C.contrats(TX, XR)).map(v => ({v})) : []; V.surRegCt = e => m({ct: e.target.value, sig: '', fait: ''});
      const Dn = donnees(), sigs = s.ct && TX ? C.signatures(Dn, X, s.ct) : []; V.aSig = sigs.length > 0; V.sigL = sigs.map(x => ({v: x, t: C.moisLbl(x)})); if (s.sig && !sigs.includes(s.sig)) { V.sig = ''; Z.sig = ''; }
      const G = C.regul(Dn, Z, REG ? s.ct : '', coef()), av = C.calculer(s.acV); V.acCls = 'sai' + (G.r && av == null ? ' j' : ''); if (G.charge) lireMois(G.charge); const kw = x => x == null ? '–' : f0(x) + NB + 'kWh'; V.iEc = kw(G.dE); V.iNc = kw(G.dN); V.iGc = kw(G.kG); V.acVt = av != null && /[x*+×-]/i.test(s.acV) ? '= ' + eu(av) : '€';
      const r = G.r; V.regOui = !!r && V.facReg; V.regNon = !r && V.facReg; const rf = []; if (!s.cp) rf.push('le code postal'); if (G.dE == null && G.dG == null) rf.push('les index'); if (!s.ct) rf.push('le contrat'); V.regFaut = N(G.err ? 'Calcul impossible : ' + G.err + '.' : G.charge ? 'Lecture des prix ' + C.deMois(G.charge) + '…' : rf.length ? 'Il manque ' + liste(rf) + '.' : s.panne || 'Les prix arrivent…'); V.regNote = ''; V.regL = [];
      if (r) {
        const du = r.d >= 0, su = av != null; V.regTitre = !su ? 'Coût de la période' : du ? 'Il doit encore payer' : 'Il doit recevoir'; V.regMt = eu(Math.abs(su ? r.d : r.t)); V.regPer = 'Pour ' + P.j + ' jours'; V.regL = [r.e ? {l: 'Électricité', v: eu(r.e)} : null, r.g ? {l: 'Gaz', v: eu(r.g)} : null, {l: 'Coût total', v: eu(r.t), cls: 'to'}, su ? {l: 'Acomptes payés', v: '−' + NB + eu(r.av)} : null].filter(Boolean).map(x => Object.assign({cls: ''}, x));
        V.regNote = N((su ? '' : "Tape ses acomptes pour savoir s'il doit payer ou recevoir. ") + (G.mois ? 'Contrat signé en ' + C.moisLbl(Z.sig) + (G.fixe ? ', prix fixe.' : ', calculé mois par mois.') : G.trim ? 'Tarif social, trimestre par trimestre.' : 'Avec les prix ' + C.deMois(m10(TX.mois)) + (sigs.length ? ' : choisis le mois de signature pour un calcul exact.' : '.')) + (G.auto ? " Sans dates, la période finit aujourd'hui." : '') + (G.prov ? ' Indice ' + C.deMois(G.prov[0]) + ' pas encore connu : le dernier est utilisé.' : ''));
        V.regNv = eu(r.n); V.regNvT = N(su && du ? "Pour éviter la même facture l'an prochain :" : "Acompte conseillé pour l'an prochain :"); V.regDu = su && du && r.d >= 1; V.etalTxt = 'Étaler ces ' + eu(r.d); V.etaler = () => { signal('Plan de paiement'); m({fac: 'plan', fm: String(Math.round(r.d)), fois: Math.max(3, s.fois), fait: ''}); };
        V.ajReg = () => noter(!su ? 'Coût de la période : ' + Math.round(r.t) + ' € pour ' + P.j + ' jours. Acompte conseillé : ' + r.n + ' €/mois.' : 'Régularisation vérifiée : ' + Math.round(Math.abs(r.d)) + ' € ' + (du ? 'à payer' : 'à recevoir') + ' (coût ' + Math.round(r.t) + ' €, acomptes ' + Math.round(r.av) + ' €). Acompte conseillé : ' + r.n + ' €/mois.', 'facture');
      }
      // Dates et plan
      V.dom = s.dom; V.basDom = () => m({dom: !s.dom, fait: ''}); V.foisL = [1, 2, 3, 4, 6, 12].map(k => pil(String(k), s.fois === k, () => { if (k > 1) signal('Plan de paiement'); m({fois: k, fait: ''}); })); V.enPlus = s.fois > 1; V.avAc = s.avAc; V.basAvAc = () => m({avAc: !s.avAc, fait: ''});
      const ac = choisi ? choisi.mois : null, p = C.plan(s, ac), men = p ? p.l.filter(x => x.q !== 'Acompte') : []; V.avAcTxt = N(ac ? 'Montrer aussi ses acomptes de ' + eu(ac) : 'Montrer aussi ses acomptes (choisis le contrat dans Prix)');
      if (p && !s.pd) V.pd = C.iso(p.d1); V.m1P = p && p.mt != null && men.length > 1 ? f2(men[0].a) : '0'; V.plan = p ? p.l.map(x => ({d: C.long(x.x), q: x.q, m: p.mt == null ? '–' : eu2(x.a)})) : [];
      V.planT = s.fois > 1 ? 'Il paie en ' + s.fois + ' fois' : 'À payer avant le'; V.planG = !p ? '–' : s.fois > 1 ? p.mt == null ? '–' : eu2(men[men.length - 1].a) : p.ech.getDate() + ' ' + C.MOIS[p.ech.getMonth()]; V.planFs = s.fois > 1 ? 44 : 38;
      const der = men[men.length - 1]; V.planS = !p ? 'Il manque la date de la facture.' : s.fois > 1 ? 'par mois, du ' + C.court(men[0].x) + ' au ' + C.court(der.x) + '.' + (men[0].a !== der.a ? ' La première est de ' + eu2(men[0].a) + '.' : '') : 'Facture + ' + p.dj + ' jours' + (s.dom ? ', prélevé sur son compte.' : ', par virement.');
      V.ajPlan = () => { if (!p) return; if (s.fois > 1) signal('Plan de paiement'); noter(s.fois > 1 ? 'Paiement en ' + s.fois + ' fois : ' + men.map(x => f2(x.a) + ' € le ' + C.court(x.x)).join(', ') + '.' : 'Facture ' + (p.mt ? 'de ' + f2(p.mt) + ' € ' : '') + 'à payer avant le ' + C.court(p.ech) + '.', 'facture'); };
    }

    // --- Contrat
    if (V.estContrat) {
      const ean = t => (s.dos.find(d => d.t === t) || {v: ''}).v, posE = t => e => { const v = C.nettoyer(t, e.target.value).slice(0, 18), i = s.dos.findIndex(d => d.t === t); if (C.eanOk(v)) signal('Funnel'); m({dos: i >= 0 ? (v ? s.dos.map((d, k) => k === i ? Object.assign({}, d, {v}) : d) : s.dos.filter((d, k) => k !== i)) : v ? s.dos.concat({t, v}) : s.dos, fait: ''}); };
      V.scens = K.SCENARIOS.map(x => pil(x, s.scen === x, () => m({scen: s.scen === x ? '' : x, fait: ''}))); V.eane = C.par(ean('eane'), 4); V.eang = C.par(ean('eang'), 4); V.surEane = posE('eane'); V.surEang = posE('eang');
      const ctE = s.ctE == null ? s.ct : s.ctE, ctG = s.ctG == null ? s.ct : s.ctG, acE = s.acE == null ? choisi && choisi.me ? String(choisi.me) : '' : s.acE, acG = s.acG == null ? choisi && choisi.mg ? String(choisi.mg) : '' : s.acG;
      Object.assign(V, {cptE: s.cptE, cptG: s.cptG, ixJ: s.ixJ, ixN: s.ixN, ixG: s.ixG, ctE, ctG, acE, acG, dE: s.dE, dG: s.dG, memeD: s.memeD, autreD: !s.memeD, idN: s.idN, idD: s.idD, idV: s.idV, einvC: s.einvC});
      ['cptE', 'cptG', 'ixJ', 'ixN', 'ixG', 'ctE', 'ctG', 'acE', 'acG', 'dE', 'dG', 'idN', 'idD', 'idV'].forEach(k => { V['sur' + k.charAt(0).toUpperCase() + k.slice(1)] = champ(k); }); V.basMemeD = () => m({memeD: !s.memeD, fait: ''}); V.basEinvC = () => m({einvC: !s.einvC, fait: ''});
      V.idMal = s.idN.replace(/\D/g, '').length >= 11 && !C.nissOk(s.idN) ? 'Numéro national faux.' : ''; V.idNCls = 'sai' + (V.idMal ? ' ko' : '');
      const man = [], j = (b0, l) => { if (!b0) man.push(l); return 'sai' + (b0 ? '' : man.length === 1 ? ' j' : ' jp'); }; ['eane', 'cptE', 'ixJ', 'dE', 'eang', 'cptG', 'ixG'].forEach(k => { V[k + 'Cls'] = 'sai'; });
      if (s.onE) { V.eaneCls = j(C.eanOk(ean('eane')), "l'EAN électricité"); V.cptECls = j(s.cptE, 'le compteur électrique'); V.ixJCls = j(s.ixJ, "l'index électrique"); } V.dECls = s.onE || s.memeD ? j(s.dE, 'la date de début') : 'sai'; if (s.onG) { V.eangCls = j(C.eanOk(ean('eang')), "l'EAN gaz"); V.cptGCls = j(s.cptG, 'le compteur gaz'); V.ixGCls = j(s.ixG, "l'index gaz"); }
      V.manque = man.length ? N('Il manque ' + liste(man) + '.') : ''; V.complet = !man.length;
      const bloc = (t, l) => { const x = l.filter(y => y[1]); return x.length ? [t].concat(x.map(y => y[0] + ' : ' + y[1])).join('\n') : ''; }, df = v => { const d = C.lire(v); return d ? C.court(d) : ''; };
      const t = [s.scen, s.onE ? bloc('ÉLECTRICITÉ', [['EAN', ean('eane')], ['Compteur', s.cptE], ['Index jour', s.ixJ], ['Index nuit', s.ixN], ['Contrat', ctE], ['Acompte', acE ? acE + ' €/mois' : ''], ['Début', df(s.dE)]]) : '', s.onG ? bloc('GAZ', [['EAN', ean('eang')], ['Compteur', s.cptG], ['Index', s.ixG], ['Contrat', ctG], ['Acompte', acG ? acG + ' €/mois' : ''], ['Début', df(s.memeD ? s.dE : s.dG)]]) : '', s.einvC ? 'Facture : e-invoice' : ''].filter(Boolean).join('\n\n');
      V.dosTxt = t || 'Remplis les champs, le texte se construit ici.'; V.copDos = () => { if (t) D.copier(t).then(ok => m({fait: ok ? 'contrat' : ''})); }; V.copDosTxt = fait ? 'Dossier copié' : 'Copier le dossier';
    }

    // --- Contacts et liens
    if (V.estContacts) {
      const codes = []; [['e', s.grdE ? [s.grdE] : s.resE], ['g', s.grdG ? [s.grdG] : s.resG]].forEach(x => x[1].forEach(c => { const o = codes.find(z => z.c === c); if (o) o.en.push(x[0]); else codes.push({c, en: [x[0]]}); }));
      V.sansGrd = !codes.length; V.grdFaut = s.cpMal ? 'Code postal inconnu : vérifie-le à gauche.' : "Tape le code postal à gauche : ses numéros s'affichent ici."; const rel = K.RELEVE_SIBELGA[s.cp], decompte = rel ? liste(rel.map(x => C.MOIS[x % 12])).replace(' et ', ' ou ') + (rel.length > 1 ? ', selon la rue' : '') : '';
      V.grds = codes.filter(z => grdContact(z.c)).map(z => { const t = grdContact(z.c), op = ouvertMaintenant(t), k = 'grd' + z.c; return {n: grdNom(z.c), s: 'Réseau ' + (z.en.length > 1 ? 'électricité et gaz' : z.en[0] === 'e' ? 'électricité' : 'gaz') + ' de ' + s.com, oc: op ? 'ok' : 'fer', o: op ? 'Ouvert maintenant' : 'Fermé maintenant', h: t.h.replace(/ h\b/g, NB + 'h').replace(/ (\d+)$/, NB + '$1'), c: t.c, w: 'www.' + t.w, wu: 'https://www.' + t.w, r: z.c === 'sibelga' ? decompte : '', u: [z.en.includes('e') && t.e ? {l: 'Panne', v: t.e} : null, z.en.includes('g') && t.g ? {l: 'Odeur de gaz', v: t.g} : null].filter(Boolean), cop: () => copier(phraseGrd(t), k), copT: N(s.cop === k ? 'Phrase copiée' : 'Copier « ' + phraseGrd(t) + ' »')}; });
      V.engie = K.ENGIE.concat((REG === 'Flandre' ? K.PREUVES.fl : REG ? K.PREUVES.wb : K.PREUVES.wb.concat(K.PREUVES.fl)).map(x => ['Envoyer des preuves, ' + x[0], x[1]])).map((x, i) => ({l: x[0], v: x[1], ok: s.cop === 'eg' + i, pas: s.cop !== 'eg' + i, lc: 'Copier : ' + x[0], cop: () => copier(x[1], 'eg' + i)}));
      const mien = K.LIENS.filter(l => l[0] === (pro ? 1 : 0) || l[0] === 2), bt = (l, k) => ({n: N(l[2]), ok: s.cop === k + l[2] ? 'Copié' : '', go: () => copier('https://' + l[3], k + l[2])}), ut = [];
      raisons.forEach(r => (K.UTILES[r] || []).forEach(n => { const l = mien.find(x => x[2] === n); if (l && !ut.includes(l)) ut.push(l); })); V.utiles = ut.slice(0, 6).map(l => bt(l, 'u')); V.aUtiles = ut.length > 0 && !s.lq.trim();
      const mots = sa(s.lq).split(/\s+/).filter(Boolean); V.lq = s.lq; V.surLq = champ('lq'); V.liensT = pro ? 'Liens pour un pro' : 'Liens pour un particulier'; V.liensG = K.THEMES.map((t, i) => ({t, l: mien.filter(l => l[1] === i && mots.every(x => sa(l[2]).includes(x))).map(l => bt(l, 'l'))})).filter(g => g.l.length); V.liensRien = !V.liensG.length;
      const pe = nb(s.phE), pg = nb(s.phG); V.phE = s.phE; V.phG = s.phG; V.surPhE = champ('phE'); V.surPhG = champ('phG'); V.phT = '';
      if (pe != null || pg != null) { const e = codes.find(z => z.en.includes('e')), g = codes.find(z => z.en.includes('g')), rs = []; if (pe != null && e) rs.push(['électricité', grdContact(e.c)]); if (pg != null && g) rs.push(['gaz', grdContact(g.c)]); if (rs.length && rs.every(x => x[1])) { const dx = rs.length > 1 && rs[0][1] !== rs[1][1]; V.phT = 'Nous vous invitons dès lors à prendre contact directement avec ' + (dx ? 'vos gestionnaires de réseau' : 'votre gestionnaire de réseau') + ' afin de ' + (dx ? 'leur' : 'lui') + ' communiquer les index relevés, à savoir ' + [pe != null ? f0(pe) + ' kWh' : '', pg != null ? f0(pg) + ' m³' : ''].filter(Boolean).join(' et ') + ', et demander la mise à jour de votre dossier, ' + (dx ? rs.map(x => phraseGrd(x[1]) + ' (' + x[0] + ')').join(' et ') : phraseGrd(rs[0][1])) + '.'; } }
      V.copPh = () => copier(V.phT, 'ph'); V.copPhT = s.cop === 'ph' ? 'Phrase copiée' : 'Copier la phrase';
    }

    // --- Vianeo
    if (V.estVianeo) {
      V.chg = s.chg; V.surChg = e => m({chg: C.chargeur(e.target.value, s.chg)}); V.lieu = s.lieu; V.surLieu = champ('lieu'); const phr = D.lire('vianeo-qt', null); V.phrases = (Array.isArray(phr) && phr.length ? phr : K.PHRASES).map(t => ({t: N(t), go: () => noter(t, '')}));
      const avecCode = f => () => { if (C.chargeurOk(s.chg)) D.copier(s.chg).then(() => { m({etat: 'Code du chargeur copié.'}); f(); }); else f(); }, petite = u => { const w = Math.min(560, Math.round(screen.availWidth * 0.42)), h = Math.min(900, screen.availHeight - 40); if (!window.open(u, 'vianeoBorne', 'popup=yes,width=' + w + ',height=' + h + ',left=' + ((screen.availLeft || 0) + screen.availWidth - w) + ',top=20')) bloque(); }, bloque = () => m({etat: 'Fenêtre bloquée : autorise les fenêtres pour ce site.'});
      const lieu = s.lieu.split(' · ').pop().trim(), carte = 'https://www.engie-vianeo.com/carte-borne-recharge-voiture-electrique/';
      V.vOutils = [['Greenflux', 'Voir la borne à distance', avecCode(() => { const f = window.open('', 'greenflux'); if (!f) return bloque(); try { if (f.location.href === 'about:blank') f.location.href = poste('gf'); } catch (x) {} try { f.focus(); } catch (x) {} })], ['Fiche borne', 'État et tarif', avecCode(() => petite('https://charge.engie-vianeo.com/'))], ['Carte des bornes', lieu ? 'Autour de cette adresse' : 'Toute la Belgique', () => petite(lieu ? carte + 's?q=' + encodeURIComponent(lieu) : carte)], ['Intranet', poste('intranet') ? 'Ouvrir' : 'Adresse à régler', () => { const u = poste('intranet'); if (!/^https?:\/\//.test(u)) boite(bLiens(true)); else window.open(u, '_blank', 'noopener'); }], ['Ticket', poste('ticket') ? 'Copie la note et ouvre' : 'Adresse à régler', () => { const u = poste('ticket'), t = texteNote(); if (!/^https:\/\//.test(u)) return boite(bLiens(true)); const f = () => { if (!window.open(u, '_blank')) bloque(); }; if (t) D.copier(t).then(f); else f(); }]].map(x => ({t: x[0], s: x[1], go: x[2]}));
      V.reglerLiens = () => boite(bLiens(false));
    }

    // --- Ma journée
    if (V.estJour) {
      const l = vieux.l.concat(JR.l), {m: k, tri} = C.compter(l.reduce((a, x) => a.concat(x.r), [])), nq = tri.reduce((a, r) => a + k[r], 0), fois = (t, n) => t + (n > 1 ? ' ×' + n : ''); V.poserPlanning = el => el.appendChild(PLAN);
      V.jourH = l.length + ' appel' + (l.length > 1 ? 's' : '') + ', ' + nq + ' raison' + (nq > 1 ? 's' : ''); V.jourPlein = l.length > 0; V.jourVide = l.length ? '' : "Tes appels du jour s'affichent ici dès que tu copies une note."; V.jourTop = tri.slice(0, 3).map((r, i) => ({i: i + 1, n: r, k: k[r]}));
      V.jourL = l.slice().sort((a, z) => a.h < z.h ? 1 : a.h > z.h ? -1 : 0).map(x => ({h: x.h, r: x.r.join(', ') || '–', v: [x.nd && fois('Dom', x.nd), x.nh && fois('HA', x.nh), x.ne && 'e-invoice'].filter(Boolean).join(', '), ls: "Retirer l'appel de " + x.h, sup: x.ancien ? null : () => boite(() => ({t: "Retirer l'appel de " + x.h + ' ?', p: [x.r.join(', '), x.env ? 'Il sera aussi retiré du Topo.' : ''].filter(Boolean), a: [{t: 'Retirer', n: true, go: () => { retirerAppel(x.id); fermer(); }}]}))}));
      V.jourM = [pil('Top 3', !s.jourTout, () => m({jourTout: false, fait: ''})), pil('Tout', s.jourTout, () => m({jourTout: true, fait: ''}))]; const titre = 'Topo des questions du jour (' + C.JOURS[new Date().getDay()] + ' ' + C.court(new Date()) + ')', som = z => JR.l.reduce((a, x) => a + (x[z] || 0), 0);
      const msg = C.messageTopo({titre, appels: l, ventes: {dom: (+vieux.v.dom || 0) + som('nd'), ha: (+vieux.v.ha || 0) + som('nh')}, code: REF.code, cats: REF.cats, tout: s.jourTout, fin: MODE.nom}); V.jourMsg = msg; V.envoiJour = () => D.partager(titre, msg); V.copJour = () => copier(msg, 'jour'); V.copJourT = s.cop === 'jour' ? 'Copié' : 'Copier';
    }

    // --- Calculatrice et TVA
    const r = C.calculer(s.cx); V.cx = s.cx; V.surCx = e => m({cx: e.target.value}); V.cxR = s.cx.trim() ? r == null ? '…' : '= ' + f2(r) : ''; V.tvas = [['0', 'hors TVA'], ['6', 'avec 6' + NB + '%'], ['21', 'avec 21' + NB + '%']].map(x => pil(x[1], s.tva === x[0], () => m({tva: x[0]})));
    const ht = r == null ? null : r / (1 + +s.tva / 100); V.cxA = ht == null ? '' : [['0', 'hors TVA ', 1], ['6', 'avec 6' + NB + '% ', 1.06], ['21', 'avec 21' + NB + '% ', 1.21]].filter(x => x[0] !== s.tva).map(x => x[1] + eu2(ht * x[2])).join(', ');
    return V;
  }

  // ---------- Départ ----------
  rafraichir = window.NVMoteur.monter($('app'), $('gabarit').textContent, valeurs); lireTout(); vider();
  if (window.Planning) { Planning.init({btn: PLAN.firstChild, txt: PLAN.children[1], pop: PLAN.children[2], url: D.URL, key: D.KEY}); new MutationObserver(() => rafraichir()).observe(PLAN.firstChild, {attributes: true, attributeFilter: ['class']}); }
  if (window.MAJ) MAJ.occupe = () => !!(S.boite || S.ancien || S.idN || S.idD || S.idV);   // pas de rechargement pendant qu'une identité est tapée
  document.addEventListener('click', e => { if (S.menu && !e.target.closest('.menu,.plus')) m({menu: false}); if (S.qt && !e.target.closest('.omni')) m({qt: ''}); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.menu) m({menu: false}); });
  addEventListener('storage', e => { if (e.key === 'nv-jour') JR = lireJour(); if (['nv-jour', 'topo', 'cal-cache'].includes(e.key)) rafraichir(); });
  addEventListener('online', vider); addEventListener('pagehide', () => { clearTimeout(tSauve); D.ecrire('nv-appel', {j: auj(), s: photo()}); }); setInterval(() => { vider(); rafraichir(); }, 30000);
})();
