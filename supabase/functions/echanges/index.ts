// Échange d'horaire (time2relax.app/echange-h4t9/). Table privée : ech_etat (supabase/echanges.sql).
// - Le lien Calabrio est gardé en base et n'est JAMAIS renvoyé à une page. Le calendrier est relu à chaque visite (mémoire : 1 min), jamais enregistré.
// - Agenda personnel (data.ag) : même principe ; un collègue n'en voit rien, sauf « bloqué » pour une journée entière.
// - Un collègue reçoit seulement : début et fin de chaque jour, jours disponibles, et ses propres demandes.
// - Actions de Michaël : compte Supabase présent dans t2r_admins.
import ICAL from 'npm:ical.js@2.2.1';
import { lireAgenda } from './agenda.js';
import { adresse, envoyer, essai, preparer, supprimee } from './mail.js';
import { fichierCal } from './cal.js';
import { add, bxl, cle, lireIcs, lundi, mn, moteur, neuf, partage } from './moteur.js';

const URL_SB = Deno.env.get('SUPABASE_URL')!, SRV = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CLE = Deno.env.get('RESEND_API_KEY') || '', DE = Deno.env.get('MAIL_FROM') || "Échanges d'horaire <echanges@time2relax.app>";
const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8'};
const OK_HOST = /(^|\.)(teleopticloud\.com|teleopti\.com|calabriocloud\.com|calabrio\.com|calabrio\.net|calabriowfm\.com)$/i;
class Refus extends Error { code: number; constructor(m: string, code = 400) { super(m); this.code = code; } }
const non = (m: string, c = 400): never => { throw new Refus(m, c); };

const sb = (path: string, o: any = {}) => fetch(URL_SB + path, {...o, headers: {apikey: SRV, Authorization: 'Bearer ' + SRV, 'Content-Type': 'application/json', ...(o.headers || {})}});
async function lire() {
  const r = await sb('/rest/v1/ech_etat?id=eq.1&select=version,lien,data'); if (!r.ok) non('serveur indisponible', 503);
  const [e] = await r.json(); return e ?? non('table vide', 503);
}
async function ecrire(version: number, o: any) {
  const r = await sb(`/rest/v1/ech_etat?id=eq.1&version=eq.${version}`, {method: 'PATCH', headers: {Prefer: 'return=representation'}, body: JSON.stringify({...o, version: version + 1, updated_at: new Date().toISOString()})});
  if (!r.ok) non('enregistrement impossible', 503);
  return (await r.json()).length === 1;                                   // faux : quelqu'un a écrit entre-temps
}
function lienOk(s: unknown) {
  let u: URL; try { u = new URL(String(s || '').trim().replace(/^webcal:/i, 'https:')); } catch { return non('Ce lien n\'est pas valide.'); }
  if (u.protocol !== 'https:' || !(OK_HOST.test(u.hostname) || /calabrio|teleopti/i.test(u.hostname))) non('Ce lien ne vient pas de Calabrio (' + u.hostname + ').');
  return u.toString();
}
let cache: any = null;
async function calendrier(lien: string | null, frais = false) {
  if (!lien) return {err: 'aucun lien'};
  if (!frais && cache?.lien === lien && Date.now() - cache.t < 60000) return cache;
  try {
    const r = await fetch(lien, {headers: {'User-Agent': 'Mozilla/5.0 (time2relax-calendrier)', Accept: 'text/calendar, */*'}, signal: AbortSignal.timeout(12000)});
    const t = await r.text();
    if (!r.ok) return {err: 'Calabrio répond : erreur ' + r.status};
    if (!/BEGIN:VCALENDAR/.test(t)) return {err: 'ce lien ne donne pas un calendrier'};
    const c = lireIcs(t); if (!c.n) return {err: 'ce calendrier est vide'};
    return cache = {lien, jours: c.jours, t: Date.now()};
  } catch { return {err: 'Calabrio est injoignable'}; }
}
const OK_AG = /(^|\.)(calendar\.google\.com|icloud\.com|outlook\.live\.com|outlook\.office365\.com|outlook\.office\.com)$/i;
function agendaOk(s: unknown) {
  let u: URL; try { u = new URL(String(s || '').trim().replace(/^webcal:/i, 'https:')); } catch { return non('Ce lien n\'est pas valide.'); }
  if (u.protocol !== 'https:' || !OK_AG.test(u.hostname)) non('Seuls les agendas Google, iCloud et Outlook sont acceptés.');
  if (u.hostname === 'calendar.google.com' && !u.pathname.startsWith('/calendar/ical/')) non('Prends l\'« adresse secrète au format iCal » : elle finit par .ics.');
  return u.toString();
}
let cacheAg: any = null;
async function agenda(lien: string | null, frais = false): Promise<any> {
  if (!lien) return {l: []};
  const du = bxl(new Date()).slice(0, 10);
  if (!frais && cacheAg?.lien === lien && cacheAg.du === du && Date.now() - cacheAg.t < 60000) return cacheAg;
  try {
    const r = await fetch(lien, {headers: {'User-Agent': 'Mozilla/5.0 (time2relax-calendrier)', Accept: 'text/calendar, */*'}, signal: AbortSignal.timeout(12000)}), t = await r.text();
    if (!r.ok) return {l: null, err: 'agenda introuvable (erreur ' + r.status + ')'};
    if (!/BEGIN:VCALENDAR/.test(t)) return {l: null, err: 'ce lien ne donne pas un agenda'};
    if (t.length > 8000000) return {l: null, err: 'agenda trop gros'};
    return cacheAg = {lien, du, l: lireAgenda(ICAL, t, add(lundi(du), -1), add(du, 43)), t: Date.now()};
  } catch { return {l: null, err: 'agenda injoignable ou illisible'}; }
}
async function admin(req: Request) {
  const a = req.headers.get('Authorization') || ''; if (!/^Bearer ./.test(a)) non('Connecte-toi.', 401);
  const r = await fetch(URL_SB + '/auth/v1/user', {headers: {apikey: SRV, Authorization: a}}); if (!r.ok) non('Session expirée.', 401);
  const u = await r.json(), q = await sb('/rest/v1/t2r_admins?select=user_id&user_id=eq.' + encodeURIComponent(u.id));
  if (!q.ok || !(await q.json()).length) non('Ce compte n\'a pas accès.', 403);
}
const H = /^([01]\d|2[0-3]):[0-5]\d$/, D = /^\d{4}-\d{2}-\d{2}$/;
const heures = (q: any) => { if (!H.test(q.de) || !H.test(q.a)) non('Indique le début et la fin.'); if (mn(q.a) <= mn(q.de)) non("L'heure de fin doit suivre l'heure de début."); };

const stats = (db: any) => ({d: db.r.length, ok: db.r.filter((r: any) => r.s === 'ok').length, non: db.r.filter((r: any) => r.s === 'non').length});
function vueCollegue(M: any, db: any, cal: any, app: string, lien: boolean) {
  return {today: M.today, semaines: M.semaines.map((w: string) => ({w, clot: M.clot(w), close: M.close(w)})), err: lien ? (cal ? '' : 'planning') : 'lien', cons: db.cons || {}, st: stats(db), mailOn: !!CLE,
    jours: M.jours().map((j: string) => { const e = M.ech(j), pris = !!e && (M.fait(j) || e.app === app || !M.base(j)?.de), h = cal && (e && !pris ? M.base(j) : M.eff(j));
      return {j, ...(h ? {de: h.de, a: h.a} : {}), ...(M.fait(j) ? {fait: 1} : {}), ...(db.nt[j] && j >= M.today && !pris && !M.bloque(j) ? {note: db.nt[j]} : {}), ...(M.spe(j) && j >= M.today && !M.fait(j) && !M.bloque(j) ? {sp: M.spe(j)} : {}), etat: !h ? 'absent' : pris ? 'pris' : M.bloque(j) || j < M.today ? (e ? 'pris' : 'non') : e ? 'accord' : 'ok'}; }),
    miennes: db.r.filter((r: any) => r.app === app && r.j >= add(M.today, -7)).map((r: any) => ({id: r.id, j: r.j, de: r.de, a: r.a, b: r.b, l: r.l || r.b, im: r.im, imf: r.imf, s: r.s, pub: r.pub || '', val: r.s === 'ok' && r.cv?.k === 'ok', sp: (!r.s || r.s === 'ok') && r.cv?.k !== 'ok' && r.j >= M.today ? M.spe(r.j) : ''}))};
}
function vueAdmin(M: any, db: any, cal: any, lien: string | null, err: string, ag: any) {
  const f = (r: any, x = {}) => ({id: r.id, j: r.j, nom: r.nom, de: r.de, a: r.a, b: r.b, o: r.o, l: r.l || r.b, im: r.im, imf: r.imf, rem: r.rem, s: r.s, auto: r.auto, par: r.par, vu: r.vu, cv: r.cv, why: r.why, sp: (!r.s || r.s === 'ok') && r.cv?.k !== 'ok' && r.j >= M.today ? M.spe(r.j) : '', mail: !!r.mail && !!CLE, eus: M.eusT(M.eus(r.nom)), pris: M.fait(r.j), rival: M.ech(r.j) && M.ech(r.j) !== r ? M.ech(r.j).nom : '', ...x});
  const toi: any[] = [], seul: any[] = [];
  for (const l of M.parJour()) { const ok = M.avis(l[0])[0] === 'oui'; l.forEach((r: any, i: number) => { const v = M.avis(r); ok ? seul.push(f(r, {prio: i === 0})) : toi.push(f(r, {pourquoi: v[0] === 'toi' ? v[1] : 'un collègue attend ta réponse ce jour-là'})); }); }
  return {today: M.today, lien: lien ? new URL(lien).hostname : '', err, maj: cache?.t || 0, agenda: db.ag ? new URL(db.ag).hostname : '', agErr: ag.err || '', ab: !!db.ab, mv: db.mv, cl: db.cl, cons: db.cons || {}, st: stats(db), mailOn: !!CLE, mail: db.mail || '', tk: db.tk || '', semaines: M.semaines.map((w: string) => ({w, clot: M.clot(w), close: M.close(w)})),
    jours: M.jours().map((j: string) => { const h = M.eff(j), e = M.ech(j); return {j, ...(h ? {de: h.de, a: h.a} : {}), off: !!M.base(j)?.off, b: M.base(j)?.de ? M.base(j) : null, sp: M.spe(j), m: db.m[j] || '', note: db.nt[j] || '', jp: M.bloque(j) && db.m[j] !== 'bloque', dem: M.attente().filter((r: any) => r.j === j).map((r: any) => ({nom: r.nom, de: r.de, a: r.a})), avec: e?.nom || '', fait: M.fait(j), conflit: !!e && (!!M.rdv(e) || M.bloque(j))}; }),
    rdv: [...db.v, ...(ag.l || []).map((v: any) => ({...v, ag: 1}))].filter((v: any) => v.j >= M.semaines[0]), toi, seul, faits: db.r.filter((r: any) => r.s || r.j < M.today).sort((x: any, y: any) => x.j < y.j ? -1 : 1).map((r: any) => f(r))};
}

const muet = (r: any) => { r.n = r.s; r.mu = 1; };                       // Michaël a décoché « Prévenir » : fait comme si le mail était parti
function agir(q: any, db: any, M: any, cal: any) {
  switch (q.action) {
    case 'voir': case 'admin': return;
    case 'demander': {                                                  // jusqu'à 5 jours d'un coup : tout passe ou rien n'est enregistré
      const nom = String(q.nom || '').trim().replace(/\s+/g, ' ').slice(0, 60), L = Array.isArray(q.demandes) ? q.demandes : [q];
      if (nom.length < 2) non('Indique ton prénom et ton nom.');
      if (!L.length || L.length > 5) non('Choisis de 1 à 5 jours.');
      const ml = CLE ? adresse(q.mail) : ''; if (CLE && q.mail && !ml) non("L'adresse e-mail n'est pas valide.");
      if (!cal) non('Le planning de Michaël est injoignable pour le moment. Réessaie plus tard.', 503);
      for (const x of L) {
        const j = String(x?.j || ''), b = cal[j], e = M.ech(j), at = M.attente(), p = D.test(j) ? `${j.slice(8)}/${j.slice(5, 7)} : ` : '';
        const ko = (m: string, c = 400) => non(p + m, c);
        if (!H.test(x?.de) || !H.test(x?.a)) ko('indique le début et la fin.');
        if (mn(x.a) <= mn(x.de)) ko("l'heure de fin doit suivre l'heure de début.");
        if (!M.jours().includes(j) || j < M.today || !b?.de || M.fait(j) || M.bloque(j)) ko("ce jour n'est pas disponible.");
        if (x.de === b.de && x.a === b.a) ko('vous avez déjà les mêmes heures.');
        const p2 = partage(b, x); if (!p2) return ko("un des deux horaires est compris dans l'autre : il n'y a rien à échanger.");
        if (e && (e.app === q.app || cle(e.nom) === cle(nom))) ko("tu as déjà l'accord pour ce jour.");
        if (at.some((r: any) => r.j === j && (r.app === q.app || cle(r.nom) === cle(nom)))) ko('tu as déjà une demande en attente.');
        if (at.filter((r: any) => r.app === q.app).length >= 10 || at.length >= 150) non('Trop de demandes en attente.', 429);
        db.r.push({id: crypto.randomUUID(), t: Date.now(), app: q.app, j, nom, ...p2.moi, b: {de: b.de, a: b.a}, o: {de: x.de, a: x.a}, l: p2.lui, rem: String(q.rem || '').trim().slice(0, 200), s: '', ...(q.im ? {im: 1} : {}), ...(ml ? {mail: ml} : {})});
      }
      return;
    }
    case 'annuler': {                                                   // collègue : retire une demande en attente, annule un échange accepté (jusqu'à la veille)
      const r = db.r.find((r: any) => r.id === q.id && r.app === q.app); if (!r) return;
      if (!r.s) db.r = db.r.filter((x: any) => x !== r);
      else if (r.s === 'ok') { if (r.j <= M.today) non("C'est trop tard pour annuler ici : vois avec Michaël."); Object.assign(r, {s: 'ann', par: 'c', auto: 0, why: '', pub: 'Annulé par toi'}); }
      return;
    }
    case 'confier': for (const r of db.r) if (r.app === q.app && Array.isArray(q.ids) && q.ids.includes(r.id) && (!r.s || r.s === 'ok') && !r.imf) { if (q.im) r.im = 1; else delete r.im; } return; // im = Michaël introduit l'échange dans l'outil interne à sa place
    case 'introduit': { const r = db.r.find((r: any) => r.id === q.id && r.s === 'ok' && r.im); if (r) r.imf = 1; return; }
    case 'annule': { const r = db.r.find((r: any) => r.id === q.id && r.s === 'ok'); if (r) Object.assign(r, {s: 'ann', par: 'm', auto: 0, why: '', pub: 'Annulé par Michaël'}); if (r && q.muet) muet(r); return; }
    case 'effacer': { const r = db.r.find((r: any) => r.id === q.id); if (r && r.j >= M.today && r.s === 'ok') non("Annule d'abord cet échange."); q.sup = q.prev && r?.mail && r.j >= M.today ? r : null; db.r = db.r.filter((x: any) => x !== r); return; } // sup = à prévenir par mail
    case 'modifier': {                                                  // Michaël corrige une demande en attente : jour, heures prévues du collègue, heures de chacun après l'échange
      const r = db.r.find((r: any) => r.id === q.id && !r.s && r.j >= M.today); if (!r) return non('Cette demande n\'est plus en attente.');
      if (!cal) non('Calabrio ne répond pas pour le moment.', 503);
      for (const x of [q.o, q.l, q.moi]) heures(x || {});
      if (!M.jours().includes(q.j) || q.j < M.today || !cal[q.j]?.de || M.fait(q.j)) non("Ce jour n'est pas disponible.");
      if (M.attente().some((y: any) => y !== r && y.j === q.j && cle(y.nom) === cle(r.nom))) non(`${r.nom} a déjà une demande ce jour-là.`);
      const h = (x: any) => ({de: x.de, a: x.a}); Object.assign(r, {j: q.j, o: h(q.o), l: h(q.l), ...h(q.moi), b: h(cal[q.j]), man: 1, mo: 1}); return;
    }
    case 'mvu': delete db.mv[q.j]; return;                              // alerte vue
    case 'cal': db.tk = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, ''); return;
    case 'cal-': delete db.tk; return;
    case 'vu': { const r = db.r.find((r: any) => r.id === q.id); if (r) r.vu = 1; return; }
    case 'stop': { const m = db.r.find((r: any) => r.id === q.id)?.mail; if (m) db.r.forEach((r: any) => { if (r.mail === m) delete r.mail; }); return; }
    case 'repondre': if (!['ok', 'non', 're'].includes(q.rep) || db.r.some((r: any) => r.id === q.id && r.s === 'ann')) non('réponse inconnue'); try { M.repondre(q.id, q.rep); } catch (e: any) { non(e.message); } if (q.muet && q.rep !== 're') muet(db.r.find((r: any) => r.id === q.id)); return;
    case 'mode': if (!D.test(q.j) || !['', 'libre', 'bloque'].includes(q.m)) non('jour invalide'); if (q.m) db.m[q.j] = q.m; else delete db.m[q.j]; db.k[q.j] = 1; return;
    case 'abloc': if (q.on) { db.ab = 1; for (const j in db.m) db.k[j] = 1; } else delete db.ab; return; // les jours déjà réglés restent tels quels
    case 'note': { if (!D.test(q.j)) non('jour invalide'); const t = String(q.txt || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (t) db.nt[q.j] = t; else delete db.nt[q.j]; return; }
    case 'semaine': M.jours().filter((j: string) => lundi(j) === q.w && !M.bloque(j)).forEach((j: string) => db.m[j] = 'libre'); return;
    case 'rdv': if (!D.test(q.j)) non('jour invalide'); heures(q); if (db.v.length > 300) non('trop de rendez-vous'); db.v.push({id: String(q.id || crypto.randomUUID()).slice(0, 40), j: q.j, de: q.de, a: q.a}); return;
    case 'rdv-': db.v = db.v.filter((v: any) => v.id !== q.id); return;
    case 'cloture': if (!(q.d >= 1 && q.d <= 7) || !H.test(q.t)) non('clôture invalide'); db.cl = {d: Math.round(q.d), t: q.t}; return;
    case 'consigne': { const url = String(q.url || '').trim(); if (url && !(/^https?:\/\/\S+$/i.test(url) && url.length <= 500)) non('Le lien doit commencer par https://'); db.cons = {txt: String(q.txt || '').trim().slice(0, 1200), url}; return; }
    case 'clore': if (!M.semaines.includes(q.w)) non('semaine invalide'); db.f[q.w] = 1; return;
    default: non('action inconnue');
  }
}
const COLLEGUE = ['voir', 'demander', 'annuler', 'confier', 'stop'];

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: CORS});
  const dire = (o: any, status = 200) => new Response(JSON.stringify(o), {status, headers: CORS});
  try {
    if (req.method === 'GET') {                                           // calendrier du téléphone : le jeton de l'adresse fait office de clé
      const k = /\/([0-9a-f]{64})\.ics$/.exec(new URL(req.url).pathname)?.[1]; if (!k) non('POST seulement', 405);
      const db = neuf((await lire()).data); if (db.tk !== k) non('calendrier introuvable', 404);
      return new Response(fichierCal(db, add(bxl(new Date()).slice(0, 10), -31)), {headers: {'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store'}});
    }
    if (req.method !== 'POST') non('POST seulement', 405);
    const txt = await req.text(); if (txt.length > 4000) non('demande trop longue', 413);
    let q: any; try { q = JSON.parse(txt); } catch { non('demande illisible'); }
    const col = COLLEGUE.includes(q?.action);
    if (col) { if (!/^[0-9a-f-]{36}$/.test(q.app || '')) non('appareil inconnu'); } else await admin(req);
    let lien: string | null | undefined;
    if (q.action === 'lien') { lien = lienOk(q.lien); const c = await calendrier(lien, true); if (c.err) non('Lien non enregistré : ' + c.err + '.'); q.action = 'admin'; }
    if (q.action === 'oublier') { lien = null; cache = null; q.action = 'admin'; }
    let ag: string | null | undefined;
    if (q.action === 'agenda') { ag = agendaOk(q.lien); const c = await agenda(ag, true); if (c.err) non('Agenda non enregistré : ' + c.err + '.'); q.action = 'admin'; }
    if (q.action === 'agenda-') { ag = null; cacheAg = null; q.action = 'admin'; }
    let moi: string | undefined;
    if (q.action === 'mail') {
      if (!CLE) non("L'envoi de mails n'est pas encore activé.");
      moi = adresse(q.mail); if (q.mail && !moi) non("L'adresse e-mail n'est pas valide.");
      if (moi) try { await envoyer(CLE, DE, essai(moi)); } catch (e: any) { console.error(e?.message); non("Le mail d'essai n'est pas parti. " + String(e?.message || '').slice(0, 150)); }
      q.action = 'admin';
    }
    for (let i = 0; i < 6; i++) {
      const e = await lire(), L = lien === undefined ? e.lien : lien, LA = ag === undefined ? e.data.ag : ag, [c, A] = await Promise.all([calendrier(L), agenda(LA)]), cal = c.jours || null;
      const db = neuf(e.data), avant = JSON.stringify(neuf(e.data)), M = moteur(db, cal, bxl(new Date()), A.l);
      if (ag !== undefined) { if (ag) db.ag = ag; else delete db.ag; }
      if (moi !== undefined) { if (moi) db.mail = moi; else delete db.mail; }
      agir(q, db, M, cal); M.auto(); M.controler(Date.now()); M.surveiller(Date.now());
      const lim = add(M.today, -365), vieux = add(M.today, -31);         // demandes gardées 12 mois, le reste 1 mois
      db.r = db.r.filter((r: any) => r.j >= lim); db.v = db.v.filter((v: any) => v.j >= vieux);
      for (const k of ['m', 'f', 'k', 'nt']) for (const j in db[k]) if (j < vieux) delete db[k][j];
      db.r.forEach((r: any) => { if (r.mail && r.j < M.today) delete r.mail; });   // adresse effacée une fois la date passée
      const mails = CLE ? preparer(db, M, !!cal && !!A.l) : [];
      if (CLE && q.sup) mails.push(supprimee(q.sup));
      const change = lien !== undefined || JSON.stringify(db) !== avant;
      if (change && !(await ecrire(e.version, {data: db, ...(lien !== undefined ? {lien} : {})}))) continue;
      if (mails.length) {
        const p = Promise.allSettled(mails.map((m: any) => envoyer(CLE, DE, m))).then((l) => l.forEach((x: any) => { if (x.status === 'rejected') console.error('mail', x.reason?.message); }));
        const E = (globalThis as any).EdgeRuntime; if (E?.waitUntil) E.waitUntil(p); else await p;
      }
      const M2 = moteur(db, cal, bxl(new Date()), A.l);
      return dire(col ? vueCollegue(M2, db, cal, q.app, !!L) : vueAdmin(M2, db, cal, L, c.err || '', A));
    }
    non('Trop de demandes en même temps, réessaie.', 409);
  } catch (e: any) {
    if (e instanceof Refus) return dire({erreur: e.message}, e.code);
    console.error(e?.message); return dire({erreur: 'Erreur du serveur.'}, 500);
  }
});
