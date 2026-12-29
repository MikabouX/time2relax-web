// Règles de l'échange d'horaire : lecture du calendrier et décisions. Aucun accès réseau ici.
export const p2 = (n) => String(n).padStart(2, '0');
export const mn = (t) => { const [h, m] = t.split(':'); return h * 60 + +m; };
export const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const lundi = (j) => add(j, -((new Date(j + 'T00:00:00Z').getUTCDay() + 6) % 7));
const FMT = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
export const bxl = (d) => FMT.format(d).replace(' ', 'T');              // « 2027-01-05T08:00 » à Bruxelles
export const cle = (s) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const CONGE = /cong[ée]|vacance|absen|holiday|leave|time ?off|r[ée]cup|jour f[ée]ri[ée]|maladie|sick|day ?off|repos|verlof/i;

// Activités spéciales : l'outil interne risque de refuser un échange ce jour-là
const SPECIAL = /training|formation|meeting|r[ée]union|review|learning|knowledge|\btest|coaching|workshop|atelier|entretien|feedback|\bnews\b|rise ?up/i;
// Calendrier → { jour : {de, a} | {off: 1} ; sp = activités spéciales [{t, de, a}] }. Un jour sans rien n'y figure pas (horaire pas encore publié).
export function lireIcs(t) {
  const J = {}, date = (v, par) => {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/.exec(v); if (!m) return null;
    if (!m[4]) return {j: `${m[1]}-${m[2]}-${m[3]}`, jour: 1};
    const s = m[7] || /TZID="?(UTC|GMT|Etc)/i.test(par) ? bxl(new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]))) : `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
    return {j: s.slice(0, 10), h: s.slice(11)};
  };
  let ev = null, n = 0;
  for (const l of t.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (l === 'BEGIN:VEVENT') ev = {};
    else if (l === 'END:VEVENT') {
      if (ev?.d) {
        n++; const f = ev.f || ev.d, off = CONGE.test(ev.s || '');
        if (ev.d.jour) { if (off) { let j = ev.d.j, i = 0; do { (J[j] ??= {}).off = 1; j = add(j, 1); } while (j < f.j && ++i < 60); } }
        else if (off) (J[ev.d.j] ??= {}).off = 1;
        else { const o = J[ev.d.j] ??= {}, fin = f.j > ev.d.j ? '23:59' : f.h; if (!o.de || ev.d.h < o.de) o.de = ev.d.h; if (!o.a || fin > o.a) o.a = fin; if (SPECIAL.test(ev.s || '')) (o.sp ??= []).push({t: ev.s.replace(/\\(.)/g, '$1').slice(0, 60), de: ev.d.h, a: fin}); }
      }
      ev = null;
    } else if (ev) {
      const i = l.indexOf(':'); if (i < 0) continue;
      const g = l.slice(0, i), k = g.split(';')[0].toUpperCase(), v = l.slice(i + 1).trim();
      if (k === 'DTSTART') ev.d = date(v, g); else if (k === 'DTEND') ev.f = date(v, g); else if (k === 'SUMMARY') ev.s = v;
    }
  }
  for (const j in J) if (J[j].de) delete J[j].off;                       // congé d'une partie de la journée : on garde les heures travaillées
  return {jours: J, n};
}

// Échange entre deux journées (m = Michaël, c = collègue), chacun garde sa durée : celui qui est le plus tard prend le début, l'autre prend la fin.
// 08:00-16:30 et 14:00-18:00 donnent : collègue 08:00-12:00, Michaël 09:30-18:00. null = rien à échanger (un horaire compris dans l'autre).
export function partage(m, c) {
  const h = (n) => p2(Math.floor(n / 60)) + ':' + p2(n % 60), [a, b, x, y] = [m.de, m.a, c.de, c.a].map(mn), S = Math.min(a, x), E = Math.max(b, y);
  const t = (d, o) => ({debut: {de: h(S), a: h(S + d)}, fin: {de: h(E - d), a: h(E)}})[o], tard = x >= a && y >= b;
  if (!tard && !(x <= a && y <= b)) return null;
  const moi = t(b - a, tard ? 'fin' : 'debut'), lui = t(y - x, tard ? 'debut' : 'fin');
  return moi.de === m.de || lui.de === c.de ? null : {moi, lui};
}

export const neuf = (d) => ({m: {}, k: {}, nt: {}, bl: {}, mv: {}, v: [], cl: {d: 4, t: '12:00'}, f: {}, r: [], site: false, ...d});

// db : m = mode par jour (libre | bloque | sinon « je choisis »), v = heures bloquées, cl = clôture, f = semaines clôturées à la main,
// r = demandes (s '' | ok | non ; auto ; why = raison pour Michaël ; pub = raison pour le collègue ; man = il reprend la main ; b = ses heures au moment de la demande ; de, a = ses nouvelles heures ; o = heures encodées par le collègue ; l = nouvelles heures du collègue)
// ab = bloquer tout jour qui a un rendez-vous dans l'agenda ; k = jours réglés à la main (gardés tels quels) ; nt = note de Michaël par jour, vue par les collègues
// bl = heures Calabrio relevées sur les jours bloqués {h, p} ; mv = mouvement constaté {av, ap, t, n : mail parti}, jusqu'à « J'ai vu »
// ext = rendez-vous de l'agenda personnel ; null = agenda relié mais injoignable (alors rien n'est accepté tout seul)
export function moteur(db, cal, now, ext = []) {
  const today = now.slice(0, 10), base = (j) => cal?.[j];
  const ech = (j) => db.r.find((r) => r.j === j && r.s === 'ok'), fait = (j) => ech(j)?.cv?.k === 'ok'; // fait = encodé dans Calabrio
  const spe = (j) => (base(j)?.sp || []).slice().sort((x, y) => (x.de < y.de ? -1 : 1)).map((x) => `${x.t} ${x.de} – ${x.a}`).join(', ');
  const eff = (j) => { const e = ech(j), b = base(j); return e ? {de: e.de, a: e.a} : b?.de ? b : null; };
  const pris = (j) => !!ext?.some((v) => v.j === j && (v.jour || db.ab)), bloque = (j) => db.m[j] === 'bloque' || (pris(j) && !db.k[j]);
  const rdv = (r) => [...db.v, ...(ext || [])].find((v) => v.j === r.j && mn(v.de) < mn(r.a) && mn(r.de) < mn(v.a));
  const eus = (nom) => db.r.filter((r) => r.s === 'ok' && cle(r.nom) === cle(nom)).length;
  const eusT = (k) => k ? `${k} échange${k > 1 ? 's' : ''} déjà obtenu${k > 1 ? 's' : ''}` : "aucun échange obtenu jusqu'ici";
  const ordre = (x, y) => eus(x.nom) - eus(y.nom) || x.t - y.t;
  const clot = (w) => add(w, db.cl.d - 8) + 'T' + db.cl.t, close = (w) => !!db.f[w] || now >= clot(w);
  const attente = () => db.r.filter((r) => !r.s && r.j >= today);
  const rep = (r, s, why, pub) => Object.assign(r, {s, auto: 1, why, pub});
  function avis(r) {
    const b = base(r.j), v = eff(add(r.j, -1)), q = eff(add(r.j, 1)), e = ech(r.j), y = rdv(r), rouvert = y && !db.v.includes(y) && pris(r.j) && db.k[r.j], x = rouvert ? null : y;
    if (!cal) return ['toi', 'Calabrio ne répond pas pour le moment'];
    const autre = e && e !== r, non = autre && fait(r.j) ? ['non', 'jour déjà échangé avec ' + e.nom, 'Ce jour est déjà échangé'] : b?.off ? ['non', 'tu ne travailles pas ce jour-là']
      : bloque(r.j) ? ['non', db.m[r.j] === 'bloque' ? 'jour bloqué' : ext.some((v) => v.j === r.j && v.jour) ? 'journée prise dans ton agenda' : 'rendez-vous dans ton agenda'] : x ? ['non', `tu as un rendez-vous de ${x.de} à ${x.a}`]
      : v && mn(r.de) + 1440 - mn(v.a) < 660 ? ['non', 'moins de 11 h de repos après la veille']
      : q && mn(q.de) + 1440 - mn(r.a) < 660 ? ['non', 'moins de 11 h de repos avant le lendemain'] : null;
    if (non) return r.man ? ['toi', non[1]] : non;
    if (!ext) return ['toi', 'ton agenda personnel ne répond pas pour le moment'];
    if (rouvert) return ['toi', `tu as débloqué ce jour, mais ton agenda est pris ${y.jour ? 'toute la journée' : `de ${y.de} à ${y.a}`}`];
    if (autre) return ['toi', `accord déjà donné à ${e.nom}, pas encore dans Calabrio`];
    if (attente().some((y) => y !== r && y.j === r.j)) return ['toi', 'plusieurs collègues veulent ce jour'];
    if (r.man) return ['toi', r.mo ? 'tu as modifié cette demande' : 'tu as repris la main sur cette demande'];
    if (spe(r.j)) return ['toi', 'risque de refus : ' + spe(r.j)];
    if (!b) return ['toi', 'ce jour ne figure plus dans Calabrio'];
    if (b.de !== r.b.de || b.a !== r.b.a) return ['toi', 'ton horaire a changé depuis la demande'];
    if (Math.abs(mn(r.de) - mn(b.de)) <= 60 && Math.abs(mn(r.a) - mn(b.a)) <= 60) return ['oui', "1 h d'écart au plus"];
    const d = (mn(r.a) - mn(r.de)) - (mn(b.a) - mn(b.de));
    if (d) return ['toi', `journée ${d > 0 ? 'plus longue' : 'plus courte'} de ${Math.abs(d)} min`];
    return db.m[r.j] === 'libre' ? ['oui', 'jour libre'] : ['toi', "tu n'as pas dit si ce jour est libre"];
  }
  const refus = () => attente().forEach((r) => { const [k, w, p] = avis(r); if (k === 'non') rep(r, 'non', w, p || 'Pas possible ce jour-là'); });
  const parJour = () => [...new Set(attente().map((r) => r.j))].sort().map((j) => attente().filter((r) => r.j === j).sort(ordre));
  // Refus certains tout de suite ; à la clôture, accord si une seule demande pour ce jour (sinon Michaël choisit). Rien n'est décidé sans Calabrio.
  function auto() {
    if (!cal) return;
    refus();
    for (const l of parJour()) {
      const g = l[0], [k, motif] = avis(g); if (!close(lundi(g.j)) || k !== 'oui') continue;
      rep(g, 'ok', motif, ''); refus();
    }
  }
  // Compare chaque échange à Calabrio : cv = {k : ok (encodé) | att (pas encore) | err (à vérifier), m : message, t : depuis quand}
  function controler(ms) {
    if (!cal) return;
    for (const r of db.r) {
      if (r.j < today) continue;
      if (!(r.s === 'ok' || (r.s === 'ann' && r.ete))) { delete r.cv; delete r.ce; continue; }
      const b = base(r.j), pareil = (x) => b?.de === x.de && b.a === x.a, // Dès la semaine d'avant, si rien n'a bougé depuis 24 h (le temps de l'introduire) ; sans délai la veille
        tard = (t) => today >= add(lundi(r.j), -7) && (r.j <= add(today, 1) || (r.cv?.k === 'err' && r.cv.m === t) || (r.cv?.k === 'att' && ms - r.cv.t >= 86400000));
      let k = 'att', m = '';
      if (r.s === 'ann') { if (pareil(r) && !ech(r.j)) { const t = 'échange annulé, mais encore dans Calabrio'; if (tard(t)) { k = 'err'; m = t; } } else r.ete = 0; }
      else if (r.de === r.b.de && r.a === r.b.a) k = 'att';                // seul le collègue bouge : Calabrio de Michaël ne peut rien confirmer
      else if (pareil(r)) { k = 'ok'; r.ete = 1; }
      else if (pareil(r.b)) { if (r.ete) { k = 'err'; m = 'Calabrio est revenu à ton horaire de départ'; } else if (tard('pas encore validé dans Calabrio')) { k = 'err'; m = 'pas encore validé dans Calabrio'; } }
      else { k = 'err'; m = !b ? 'ce jour ne figure plus dans Calabrio' : b.off ? 'Calabrio indique un congé' : `Calabrio indique ${b.de} – ${b.a}`; }
      if (r.cv?.k !== k || r.cv.m !== m) r.cv = {k, m, t: ms};
      if (k !== 'err') delete r.ce;
    }
  }
  // Jour bloqué dont les heures changent dans Calabrio : alerte. Un jour qui disparaît doit manquer deux fois de suite (calendrier incomplet)
  function surveiller(ms) {
    if (!cal) return;
    for (const l of [db.bl, db.mv]) for (const j in l) if (j < today) delete l[j];
    if (ext) for (const j in db.bl) if (!bloque(j)) delete db.bl[j];
    for (const j of jours()) {
      if (j < today || !bloque(j)) continue;
      const b = base(j), h = b?.de ? `${b.de} – ${b.a}` : b?.off ? 'congé' : 'rien de prévu', x = db.bl[j], e = ech(j);
      if (!x) { db.bl[j] = {h}; continue; }
      if (x.h === h) { delete x.p; continue; }
      if (h === 'rien de prévu' && !(x.p && ms - x.p >= 300000)) { x.p ??= ms; continue; }
      if (x.h !== 'rien de prévu' && !(e && e.de === b?.de && e.a === b.a)) db.mv[j] = {av: x.h, ap: h, t: ms}; // un premier horaire publié ou un échange convenu n'est pas une alerte
      db.bl[j] = {h};
    }
  }
  function repondre(id, x) {
    const r = db.r.find((r) => r.id === id); if (!r) throw new Error('demande introuvable');
    if (x === 're') {
      const l = [r, ...(r.s === 'ok' ? db.r.filter((y) => y.j === r.j && y.s === 'non' && y.auto && /^(donné à|jour déjà)/.test(y.why)) : [])];
      l.forEach((y) => { if (y.mu) { delete y.n; delete y.mu; } Object.assign(y, {s: '', auto: 0, man: 1, why: '', pub: ''}); });
    } else if (x === 'ok') {
      const e = ech(r.j);
      if (e && e !== r) { if (fait(r.j)) throw new Error('Ce jour est déjà échangé.'); Object.assign(e, {s: 'ann', par: 'm', auto: 0, why: 'donné à ' + r.nom, pub: 'Donné à un autre collègue'}); }
      Object.assign(r, {s: 'ok', auto: 0, why: '', pub: '', sg: spe(r.j)});           // sg = risque connu au moment de l'accord
      db.r.filter((y) => y.j === r.j && !y.s).forEach((y) => rep(y, 'non', 'jour déjà échangé avec ' + r.nom, 'Ce jour est déjà échangé'));
    } else Object.assign(r, {s: 'non', auto: 0, why: '', pub: ''});
  }
  const semaines = [0, 7, 14, 21, 28, 35].map((n) => add(lundi(today), n));
  const jours = () => semaines.flatMap((w) => [0, 1, 2, 3, 4, 5, 6].map((i) => add(w, i)).filter((j, i) => i < 5 || base(j)?.de || ech(j)));
  return {today, base, ech, fait, spe, eff, rdv, bloque, eus, eusT, avis, auto, controler, surveiller, repondre, attente, parJour, clot, close, semaines, jours};
}
