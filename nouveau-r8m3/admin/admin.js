/* Topo Admin simplifié : le top 3 et la liste consultable des appels, sur les mêmes données que topo/admin/.
   Même connexion et mêmes fonctions du serveur ; « cheffe » = lecture seule. */
(function () {
  'use strict';
  const C = window.NVCalculs, D = window.NVDonnees, {N, sa, deux, JOURS, MOIS} = C;
  const S = {ouvert: false, role: '', occupe: false, erreur: '', per: '0', du: '', au: '', q: '', sans7: false, n: 40, envoi: false, tout: false, msgC: false, cl: '', toast: '', undo: false, alerte: '', charge: false, maj: null};
  let J = {access: null, refresh: null, email: ''}, REF = D.classement(null), APPELS = [], VENTES = [], ATTENTE = null, tm = 0, sq = 0, rafraichir = () => {};
  const m = o => { Object.assign(S, o); rafraichir(); };

  // ---------- Connexion : même compte et même session que l'ancien Topo Admin (dans cet onglet seulement) ----------
  const garderSession = () => { try { sessionStorage.setItem('topo-admin', JSON.stringify(J)); } catch (e) {} };
  const jeton = d => { J.access = d.access_token; J.refresh = d.refresh_token; garderSession(); };
  const rpc = (fn, a, plus) => D.envoyer('/rest/v1/rpc/' + fn, a, J.access, plus).catch(e => {
    if ((e.status === 401 || /JWT/.test(e.message)) && J.refresh) return D.envoyer('/auth/v1/token?grant_type=refresh_token', {refresh_token: J.refresh}).then(jeton).then(() => D.envoyer('/rest/v1/rpc/' + fn, a, J.access, plus));
    throw e;
  });
  const lisibleErreur = e => /invalid login/i.test(e.message) ? 'E-mail ou mot de passe incorrect.' : /fetch|network|load failed/i.test(e.message) ? 'Pas de connexion au serveur.' : e.message;
  const ouvrir = () => rpc('t2r_role', {}).then(role => {
    if (role !== 'admin' && role !== 'cheffe') throw new Error("Ce compte n'a pas accès à Topo Admin.");
    m({ouvert: true, role, erreur: ''}); return rpc('topo_ref_get', {}).then(r => { REF = D.classement(r); }).catch(() => {}).then(charger);
  });
  const sortir = () => { envoyerAttente(); try { sessionStorage.removeItem('topo-admin'); } catch (e) {} location.reload(); };

  // ---------- Dates ----------
  const recule = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return C.iso(d); };
  const bornes = () => { const a = recule(0); return {'0': [a, a], '1': [recule(1), recule(1)], '7': [recule(6), a], '30': [recule(29), a], d: S.du && S.au && S.du > S.au ? [S.au, S.du] : [S.du || a, S.au || S.du || a]}[S.per]; };
  const lisible = i => { const d = C.lire(i); return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]; };
  const complet = i => { const d = C.lire(i); return JOURS[d.getDay()] + ' ' + C.court(d); };

  // ---------- Raisons qui se ressemblent (majuscules, accents, pluriels, petites fautes) : regroupées comme dans l'ancien Topo Admin ----------
  const cle = t => sa(t).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !/^(de|du|des|la|le|les|d|l|un|une|pour|sur|a|au|aux|en|et)$/.test(w)).map(w => w.length > 3 ? w.replace(/(s|x)$/, '') : w).join(' ');
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = Array.from({length: b.length + 1}, (x, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
  function preparer(lignes) {   // lignes du serveur -> appels, du plus récent au plus ancien
    const nb = {}, chef = {}, noms = {}, lib = {}, ap = {};
    lignes.forEach(x => { x.k = cle(x.raison) || x.raison; nb[x.k] = (nb[x.k] || 0) + 1; });
    const ks = Object.keys(nb).sort((a, b) => nb[b] - nb[a]);
    ks.forEach(k => { for (const c of ks) { if (c === k) break; if (chef[c] === c && k.length >= 5 && lev(k, c) <= (k.length >= 12 ? 2 : 1)) { chef[k] = c; return; } } chef[k] = k; });
    lignes.forEach(x => { const o = noms[chef[x.k]] = noms[chef[x.k]] || {}; o[x.raison] = (o[x.raison] || 0) + 1; });
    Object.keys(noms).forEach(k => { lib[k] = Object.keys(noms[k]).sort((a, b) => noms[k][b] - noms[k][a])[0]; });
    lignes.forEach(x => {
      const id = x.appel || x.id, d = new Date(x.at), a = ap[id] = ap[id] || {id, ids: [], l: [], t: d, j: x.jour, p: x.agent || 'Sans prénom', agent: x.agent || '', dom: false, ha: false, einv: false, autre: false, notes: []};
      a.ids.push(x.id); a.l.push(x); if (d < a.t) a.t = d; ['dom', 'ha', 'einv', 'autre'].forEach(k => { if (x[k]) a[k] = true; }); if (x.note) a.notes.push(x.note); x.g = lib[chef[x.k]]; x.d = d;
    });
    return Object.values(ap).map(a => { a.l.sort((x, y) => x.d - y.d); a.h = deux(a.t.getHours()) + ':' + deux(a.t.getMinutes()); a.ex = [a.dom && 'Dom', a.ha && 'HA', a.einv && 'e-invoice', a.autre && 'autre appelant'].filter(Boolean).join(', '); return a; }).sort((a, b) => b.t - a.t);
  }
  const raisons = a => a.l.map(x => REF.finale(x.g));

  function charger() {
    if (!S.ouvert) return Promise.resolve(); const [du, au] = bornes(), moi = ++sq; S.charge = true; rafraichir();
    return Promise.all([rpc('topo_list', {p_du: du, p_au: au}), S.role === 'admin' ? rpc('topo_ventes_list', {p_du: du, p_au: au}).catch(() => []) : []]).then(([l, v]) => {
      if (moi !== sq) return; APPELS = preparer(l || []); VENTES = v || []; m({alerte: '', charge: false, maj: new Date()});
    }).catch(e => { if (moi !== sq) return; if (e.status === 401 || e.status === 403) m({ouvert: false, erreur: 'Session terminée : reconnecte-toi.', charge: false}); else m({alerte: lisibleErreur(e), charge: false}); });
  }
  const periode = o => { envoyerAttente(); m(Object.assign({n: 40}, o)); charger(); };

  // ---------- Suppression : envoyée au serveur seulement quand « Annuler » a disparu ----------
  const dire = (t, undo) => { clearTimeout(tm); m({toast: t, undo: !!undo}); tm = setTimeout(() => { envoyerAttente(); m({toast: '', undo: false}); }, undo ? 6000 : 4000); };
  function envoyerAttente(urgent) {
    const a = ATTENTE; ATTENTE = null; if (!a) return;
    rpc('topo_admin_del', {p_ids: a.ids}, urgent ? {keepalive: true} : null).then(() => { APPELS = APPELS.filter(x => x.id !== a.id); rafraichir(); }).catch(e => { a.ote = false; dire('Pas supprimé : ' + lisibleErreur(e)); });
  }
  const supprimer = a => { envoyerAttente(); a.ote = true; ATTENTE = a; dire('Appel de ' + a.h + ' supprimé.', true); };
  const annuler = () => { if (ATTENTE) { ATTENTE.ote = false; ATTENTE = null; } clearTimeout(tm); m({toast: '', undo: false}); };

  function valeurs() {
    const V = {ferme: !S.ouvert, ouvert: S.ouvert, occupe: S.occupe, erreur: S.erreur, entrerT: S.occupe ? 'Connexion…' : 'Se connecter', sortir, droits: S.role === 'admin', recharger: charger, alerte: S.alerte};
    V.entrer = e => { e.preventDefault(); const f = e.target.elements, mail = f.email.value.trim(), champ = f.pwd; m({occupe: true, erreur: ''}); D.envoyer('/auth/v1/token?grant_type=password', {email: mail, password: champ.value}).then(d => { J.email = mail; jeton(d); champ.value = ''; return ouvrir(); }).catch(x => m({erreur: lisibleErreur(x)})).then(() => m({occupe: false})); };
    const code = REF.code, auj = recule(0), hier = recule(1), B = bornes(), base = APPELS.filter(a => !a.ote);
    // Période
    V.periodes = [['0', "Aujourd'hui"], ['1', 'Hier'], ['7', '7 jours'], ['30', '30 jours']].map(x => ({t: x[1], on: S.per === x[0], cls: S.per === x[0] ? 'on' : '', go: () => periode({per: x[0]})}));
    V.datesOn = S.per === 'd'; V.datesOff = !V.datesOn; V.choisirDates = () => periode({per: 'd', du: B[0], au: B[1]}); V.du = S.du; V.au = S.au; const jour = k => e => { if (/^20[2-9]\d-/.test(e.target.value)) periode({[k]: e.target.value}); }; V.surDu = jour('du'); V.surAu = jour('au');
    const lib = B[0] === B[1] ? B[0] === auj ? "d'aujourd'hui" : B[0] === hier ? "d'hier" : 'du ' + lisible(B[0]) : S.per === '7' ? 'des 7 derniers jours' : S.per === '30' ? 'des 30 derniers jours' : 'du ' + lisible(B[0]) + ' au ' + lisible(B[1]);
    // Top 3
    const k = {}, qui = {}; base.forEach(a => raisons(a).forEach(r => { k[r] = (k[r] || 0) + 1; (qui[r] = qui[r] || new Set()).add(a.p); }));
    const tri = Object.keys(k).sort((a, b) => k[b] - k[a] || a.localeCompare(b, 'fr')).filter(r => !S.sans7 || C.hors7(code)(r));
    V.topT = 'Top 3 ' + lib; V.top = tri.slice(0, 3).map((r, i) => ({i: i + 1, n: r, s: (code(r) ? code(r) + ', ' : '') + qui[r].size + ' personne' + (qui[r].size > 1 ? 's' : ''), k: k[r], go: () => m({q: r, n: 40})}));
    V.topVide = !tri.length; V.topVideT = S.charge ? 'Chargement…' : "Aucune raison d'appel sur cette période."; V.sans7 = S.sans7; V.basSans7 = () => m({sans7: !S.sans7}); V.rienAEnvoyer = !base.length;
    // Liste : une seule recherche pour tout (raison, code, personne, vente)
    const mots = sa(S.q).split(/\s+/).filter(Boolean), nc = r => !REF.connu(r), foin = a => ' ' + sa(a.p + ' ' + a.l.map(x => { const r = REF.finale(x.g); return code(r) + ' ' + r + ' ' + x.raison + (nc(r) ? ' a classer' : ''); }).join(' ') + ' ' + a.ex);
    const L = mots.length ? base.filter(a => { const h = foin(a); return mots.every(x => h.includes(' ' + x)); }) : base, nr = L.reduce((a, x) => a + x.l.length, 0), s = n => n > 1 ? 's' : '';
    V.q = S.q; V.aQ = !!S.q; V.surQ = e => m({q: e.target.value, n: 40}); V.viderQ = () => m({q: '', n: 40});
    V.compte = S.charge && !APPELS.length ? 'Chargement…' : L.length + ' appel' + s(L.length) + (mots.length ? ' sur ' + base.length : ', ' + nr + ' raison' + s(nr)); V.majT = S.maj ? 'Mis à jour à ' + deux(S.maj.getHours()) + ':' + deux(S.maj.getMinutes()) : '';
    const texte = a => complet(a.j) + ' à ' + a.h + ', ' + a.p + ' : ' + raisons(a).map(r => (code(r) ? code(r) + ' ' : '') + r).join(', ') + (a.ex ? ' (' + a.ex + ')' : '') + (a.notes.length ? '\n' + a.notes.join('\n') : ''), groupes = [];
    L.slice(0, S.n).forEach(a => { let g = groupes[groupes.length - 1]; if (!g || g.j !== a.j) groupes.push(g = {j: a.j, a: []}); g.a.push(a); });
    V.jours = groupes.map(g => ({t: B[0] === B[1] ? '' : lisible(g.j).replace(/^./, c => c.toUpperCase()), l: g.a.map(a => ({
      h: a.h, p: a.p, ex: a.ex, note: a.notes.join(' '), goP: () => m({q: a.p, n: 40}), lc: "Envoyer l'appel de " + a.h, ls: "Supprimer l'appel de " + a.h,
      r: a.l.map(x => { const r = REF.finale(x.g), z = nc(r) && S.role === 'admin'; return {c: code(r), n: r, nc: z, lu: !z, tt: x.raison !== r ? 'Encodé : ' + x.raison : '', go: () => m({cl: r, erreur: ''})}; }),
      cop: () => D.partager("Topo : raison d'appel de " + a.p, texte(a)), sup: () => supprimer(a)
    }))}));
    V.vide = !L.length && !S.charge && !S.alerte; V.videP = !mots.length && S.per !== '7' && S.per !== '30'; V.voir7 = () => periode({per: '7'}); V.videT = N(mots.length ? 'Aucun appel avec « ' + S.q + ' » sur cette période.' : S.per === '0' ? "Aucun appel encodé aujourd'hui." : 'Aucun appel sur cette période.');
    V.aSuite = L.length > S.n; V.suiteT = 'Voir plus (' + (L.length - S.n) + ')'; V.voirSuite = () => m({n: S.n + 60});
    const sans = C.uniques([].concat(...base.map(raisons))).filter(nc); V.aClasser = S.role === 'admin' && sans.length > 0 && !mots.length; V.aClasserT = sans.length + ' à classer'; V.voirAClasser = () => m({q: 'à classer', n: 40});
    V.aCsv = L.length > 0; V.csv = () => {
      const q = v => { v = String(v == null ? '' : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, o = b => b ? 1 : 0;
      const t = ['jour;heure;personne;appel;categorie;raison;dom;ha;einvoice;autre_appelant;note'].concat(...L.slice().reverse().map(a => a.l.map(x => [a.j, deux(x.d.getHours()) + ':' + deux(x.d.getMinutes()), a.agent, String(a.id).slice(0, 8), x.categorie, x.raison, o(x.dom), o(x.ha), o(x.einv), o(x.autre), x.note || ''].map(q).join(';'))));
      D.telecharger('topo_' + B[0] + (B[1] !== B[0] ? '_' + B[1] : '') + '.csv', '\ufeff' + t.join('\r\n'), 'text/csv;charset=utf-8'); dire('Fichier CSV : ' + nr + ' ligne' + s(nr) + '.');
    };
    // Envoi du Topo : même message que la page Topo, tous agents confondus
    const ag = new Set(base.map(a => a.agent)).size, titre = B[0] === B[1] ? 'Topo des questions du jour (' + complet(B[0]) + ')' : 'Topo des questions du ' + complet(B[0]) + ' au ' + complet(B[1]);
    V.envoi = S.envoi; V.ouvrirEnvoi = () => m({envoi: true, msgC: false}); V.message = S.envoi ? C.messageTopo({titre, appels: base.map(a => ({r: raisons(a), dom: a.dom, ha: a.ha, einv: a.einv, autre: a.autre})), ventes: VENTES.reduce((t, v) => ({dom: t.dom + (v.dom || 0), ha: t.ha + (v.ha || 0)}), {dom: 0, ha: 0}), code, cats: REF.cats, tout: S.tout, fin: 'Tous agents confondus (' + ag + ' agent' + s(ag) + ')'}) : '';
    V.envM = [['Top 3', false], ['Tout', true]].map(x => ({t: x[0], on: S.tout === x[1], cls: S.tout === x[1] ? 'on' : '', go: () => m({tout: x[1], msgC: false})}));
    V.copMsg = () => D.copier(V.message).then(ok => m({msgC: ok})); V.copMsgT = S.msgC ? 'Copié' : 'Copier'; V.envMsg = () => { const t = V.message; m({envoi: false}); D.partager(titre, t); };
    V.fermer = e => { if (e) e.preventDefault(); m({envoi: false, cl: '', erreur: ''}); }; V.dehors = e => { if (e.target.tagName === 'DIALOG') V.fermer(); }; V.montrer = el => { if (!el.open) el.showModal(); };
    // Classer une raison sans code
    V.classer = !!S.cl; V.classerT = N('Classer « ' + S.cl + ' »'); V.codeCh = ''; const gr = {}; REF.codes.forEach(c => { (gr[c[1]] = gr[c[1]] || {t: c[1] + ' · ' + c[3], l: []}).l.push({v: c[0], t: c[0] + ' ' + c[4]}); }); V.groupes = Object.values(gr);
    V.surCode = e => { const c = e.target.value, r = S.cl; if (!c) return; rpc('topo_map_set', {p_raison: r, p_code: c}).then(() => { REF.map[r] = c; REF = D.classement(REF); m({cl: '', erreur: '', q: S.q === 'à classer' && sans.length < 2 ? '' : S.q}); dire(N('« ' + r + ' » ' + (c === 'x' ? 'est masquée.' : 'est classée en ' + c + '.'))); }).catch(x => m({erreur: lisibleErreur(x)})); };
    V.toast = S.toast; V.annulable = S.undo; V.annuler = annuler;
    return V;
  }

  rafraichir = window.NVMoteur.monter(document.getElementById('app'), document.getElementById('gabarit').textContent, valeurs);
  try { const x = JSON.parse(sessionStorage.getItem('topo-admin') || 'null'); if (x && x.refresh) J = x; } catch (e) {}
  if (J.refresh) { m({occupe: true}); ouvrir().catch(e => m({erreur: lisibleErreur(e)})).then(() => m({occupe: false})); }
  // La liste suit toute seule tant que la page est visible (chaque minute) ; une suppression en attente part avant de quitter
  setInterval(() => { if (S.ouvert && !document.hidden && !ATTENTE && !S.envoi && !S.cl && bornes()[1] >= recule(0)) charger(); }, 60000);
  addEventListener('pagehide', () => envoyerAttente(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) envoyerAttente(true); else if (S.ouvert) charger(); });
})();
