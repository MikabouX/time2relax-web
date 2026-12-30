// Mails de réponse (Resend, clé dans le secret RESEND_API_KEY). Sans clé, rien n'est proposé ni envoyé.
const PAGE = 'https://time2relax.app/echange-h4t9/', MAX_JOUR = 80;        // Resend gratuit : 100 par jour
const long = (j) => new Date(j + 'T12:00:00Z').toLocaleDateString('fr-BE', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
export const adresse = (s) => { const m = String(s || '').trim().toLowerCase(); return m.length <= 120 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(m) ? m : ''; };
export async function envoyer(cle, de, m) {
  const r = await fetch('https://api.resend.com/emails', {method: 'POST', headers: {Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json'}, body: JSON.stringify({from: de, to: [m.a], subject: m.sujet, text: m.texte, ...(m.urgent ? {headers: {'X-Priority': '1', Importance: 'high'}} : {})}), signal: AbortSignal.timeout(10000)});
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
}
export const essai = (a) => ({a, sujet: "Échanges d'horaire : c'est activé", texte: `Bonjour Michaël,\n\nTu recevras un mail ici quand une demande attend ta réponse.\n\n${PAGE}#michael`});
export const supprimee = (r) => ({a: r.mail, sujet: "Échange d'horaire : demande supprimée", texte: ['Bonjour,', '', `Michaël a supprimé ta demande du ${long(r.j)}${r.o ? ` (ton horaire : ${r.o.de} – ${r.o.a})` : ''}.`, "Si c'était une erreur d'encodage, tu peux en refaire une ici :", PAGE, '', 'Michaël Bardiaux'].join('\n')});
// Prépare les mails à envoyer et marque les demandes, pour ne jamais écrire deux fois la même chose
export function preparer(db, M, sur) {
  const out = [], bouge = db.mail ? Object.entries(db.mv).filter(([, v]) => !v.n).sort() : []; // jour bloqué modifié dans Calabrio : toujours envoyé, en premier
  if (bouge.length) {
    bouge.forEach(([, v]) => { v.n = 1; });
    out.push({a: db.mail, urgent: 1, sujet: `URGENT : ton horaire du ${long(bouge[0][0])} a changé${bouge.length > 1 ? ` (et ${bouge.length - 1} autre${bouge.length > 2 ? 's' : ''})` : ''}`, texte: ['Bonjour Michaël,', '', 'Calabrio a bougé sur un jour que tu avais bloqué :', ...bouge.map(([d, v]) => `- ${long(d)} : ${v.av} avant, ${v.ap} maintenant`), '', PAGE + '#michael'].join('\n')});
  }
  const j = M.today, place = () => { if (db.mj?.j !== j) db.mj = {j, n: 0}; return db.mj.n < MAX_JOUR && !!++db.mj.n; };
  const g = Map.groupBy(db.r.filter((r) => r.mail && r.s && r.n !== r.s && r.par !== 'c' && r.j >= j), (r) => r.mail);
  for (const [a, l] of g) {
    if (!place()) break;
    l.sort((x, y) => (x.j < y.j ? -1 : 1)).forEach((r) => { r.n = r.s; });
    const ok = l.filter((r) => r.s === 'ok'), ko = l.filter((r) => r.s === 'non'), an = l.filter((r) => r.s === 'ann'), t = ['Bonjour,', ''];
    if (ok.length) t.push('ACCEPTÉ', ...ok.map((r) => `- ${long(r.j)} : tu fais ${(r.l || r.b).de} – ${(r.l || r.b).a}, Michaël fait ${r.de} – ${r.a}${r.im ? " (Michaël l'introduit dans l'outil interne)" : ''}${M.spe(r.j) ? `. Attention, risque de refus : Michaël a « ${M.spe(r.j)} »` : ''}`), '');
    if (an.length) t.push('ANNULÉ PAR MICHAËL', ...an.map((r) => `- ${long(r.j)} : chacun garde ses heures de départ`), "Si tu l'as déjà introduit dans l'outil interne, annule-le là aussi.", '');
    if (ko.length) t.push('REFUSÉ', ...ko.map((r) => `- ${long(r.j)}${r.pub ? ' : ' + r.pub : ''}`), '');
    if (ok.some((r) => !r.im) && (db.cons?.url || db.cons?.txt)) t.push("À introduire maintenant dans l'outil interne :", ...(db.cons.url ? [db.cons.url] : []), ...(db.cons.txt ? [db.cons.txt] : []), '');
    t.push('Le détail : ' + PAGE, '', 'Michaël Bardiaux', '', 'Ne plus recevoir ces mails : ' + PAGE + '#stop-' + l[0].id);
    out.push({a, sujet: "Échange d'horaire : " + ([ok, ko, an].filter((x) => x.length).length > 1 ? 'tes réponses' : ok.length ? 'accepté' : an.length ? 'annulé' : 'refusé'), texte: t.join('\n')});
  }
  const moi = db.mail && sur ? db.r.filter((r) => !r.s && !r.nm && r.j >= j && M.avis(r)[0] === 'toi') : [];
  if (moi.length && place()) {
    moi.forEach((r) => { r.nm = 1; });
    out.push({a: db.mail, sujet: `${moi.length} demande${moi.length > 1 ? 's' : ''} d'échange à trancher`, texte: ['Bonjour Michaël,', '', ...moi.map((r) => `- ${r.nom}, ${long(r.j)} : tu ferais ${r.de} – ${r.a} au lieu de ${r.b.de} – ${r.b.a}${r.l ? `, et ${r.nom} ${r.l.de} – ${r.l.a} au lieu de ${r.o.de} – ${r.o.a}` : ''} (${M.avis(r)[1]})`), '', PAGE + '#michael'].join('\n')});
  }
  // Refus décidés par le planning : Michaël les reçoit aussi et peut accepter quand même (sauf ceux qui découlent d'un échange déjà donné)
  const ref = db.mail ? db.r.filter((r) => r.s === 'non' && r.auto && !r.nr && r.j >= j && !/^jour déjà/.test(r.why)) : [];
  if (ref.length && place()) {
    ref.forEach((r) => { r.nr = 1; });
    out.push({a: db.mail, sujet: `${ref.length} demande${ref.length > 1 ? 's refusées' : ' refusée'} par le planning`, texte: ['Bonjour Michaël,', '', 'Le planning a refusé, mais tu peux encore accepter :', ...ref.map((r) => `- ${r.nom}, ${long(r.j)} : tu ferais ${r.de} – ${r.a} au lieu de ${r.b.de} – ${r.b.a}${r.l ? `, et ${r.nom} ${r.l.de} – ${r.l.a} au lieu de ${r.o.de} – ${r.o.a}` : ''}. Raison : ${r.why}`), '', PAGE + '#michael'].join('\n')});
  }
  // Échanges que des collègues lui demandent d'introduire dans l'outil interne
  const imp = db.mail ? db.r.filter((r) => r.s === 'ok' && r.im && !r.imf && !r.ni && r.cv?.k !== 'ok' && r.j >= j) : [];
  if (imp.length && place()) {
    imp.forEach((r) => { r.ni = 1; });
    out.push({a: db.mail, sujet: `${imp.length} échange${imp.length > 1 ? 's' : ''} à introduire pour ${imp.every((r) => r.nom === imp[0].nom) ? imp[0].nom : 'tes collègues'}`, texte: ['Bonjour Michaël,', '', "On te demande de l'introduire dans l'outil interne :", ...imp.map((r) => `- ${long(r.j)} : ${r.nom} ${(r.l || r.b).de} – ${(r.l || r.b).a}, toi ${r.de} – ${r.a}`), '', ...(db.cons?.url ? [db.cons.url, ''] : []), 'Une fois fait, coche-le ici : ' + PAGE + '#michael'].join('\n')});
  }
  // Échange accepté sur un jour où une activité spéciale est apparue depuis l'accord
  const ris = db.mail ? db.r.filter((r) => r.s === 'ok' && r.cv?.k !== 'ok' && r.j >= j && M.spe(r.j) && r.sg !== M.spe(r.j)) : [];
  if (ris.length && place()) {
    ris.forEach((r) => { r.sg = M.spe(r.j); });
    out.push({a: db.mail, sujet: "Échange d'horaire : risque de refus", texte: ['Bonjour Michaël,', '', "Tu as une activité spéciale un jour d'échange, l'outil interne risque de refuser :", ...ris.map((r) => `- ${long(r.j)}, avec ${r.nom} : ${M.spe(r.j)}`), '', PAGE + '#michael'].join('\n')});
  }
  // Écart avec Calabrio : signalé une fois, s'il dure depuis près d'une heure (le temps d'un encodage en cours)
  const err = db.mail ? db.r.filter((r) => r.cv?.k === 'err' && r.ce !== r.cv.m && r.j >= j && Date.now() - r.cv.t >= 50 * 60000) : [];
  if (err.length && place()) {
    err.forEach((r) => { r.ce = r.cv.m; });
    out.push({a: db.mail, sujet: 'Échange à vérifier dans Calabrio', texte: ['Bonjour Michaël,', '', ...err.map((r) => `- ${long(r.j)}, avec ${r.nom} : ${r.cv.m}.\n  ${r.s === 'ann' ? `Tu devrais garder ${r.b.de} – ${r.b.a}` : `Horaire convenu : toi ${r.de} – ${r.a}, ${r.nom} ${(r.l || r.b).de} – ${(r.l || r.b).a}`}.`), '', PAGE + '#michael'].join('\n')});
  }
  const ann = db.mail ? db.r.filter((r) => r.s === 'ann' && r.par === 'c' && !r.na && r.j >= j) : [];
  if (ann.length && place()) {
    ann.forEach((r) => { r.na = 1; });
    out.push({a: db.mail, sujet: "Échange annulé par ton collègue", texte: ['Bonjour Michaël,', '', ...ann.map((r) => `- ${r.nom}, ${long(r.j)} : tu gardes ${r.b.de} – ${r.b.a}`), '', "S'il est déjà dans l'outil interne, vérifie qu'il y est annulé aussi.", '', PAGE + '#michael'].join('\n')});
  }
  return out;
}
