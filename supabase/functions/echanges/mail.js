// Mails de réponse (Resend, clé dans le secret RESEND_API_KEY). Sans clé, rien n'est proposé ni envoyé.
const PAGE = 'https://time2relax.app/echange-h4t9/', MAX_JOUR = 80;        // Resend gratuit : 100 par jour
const long = (j) => new Date(j + 'T12:00:00Z').toLocaleDateString('fr-BE', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
export const adresse = (s) => { const m = String(s || '').trim().toLowerCase(); return m.length <= 120 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(m) ? m : ''; };
export async function envoyer(cle, de, m) {
  const r = await fetch('https://api.resend.com/emails', {method: 'POST', headers: {Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json'}, body: JSON.stringify({from: de, to: [m.a], subject: m.sujet, text: m.texte}), signal: AbortSignal.timeout(10000)});
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
}
export const essai = (a) => ({a, sujet: "Échanges d'horaire : c'est activé", texte: `Bonjour Michaël,\n\nTu recevras un mail ici quand une demande attend ta réponse.\n\n${PAGE}#michael`});
// Prépare les mails à envoyer et marque les demandes, pour ne jamais écrire deux fois la même chose
export function preparer(db, M, sur) {
  const out = [], j = M.today, place = () => { if (db.mj?.j !== j) db.mj = {j, n: 0}; return db.mj.n < MAX_JOUR && !!++db.mj.n; };
  const g = Map.groupBy(db.r.filter((r) => r.mail && r.s && r.n !== r.s && r.j >= j), (r) => r.mail);
  for (const [a, l] of g) {
    if (!place()) break;
    l.sort((x, y) => (x.j < y.j ? -1 : 1)).forEach((r) => { r.n = r.s; });
    const ok = l.filter((r) => r.s === 'ok'), ko = l.filter((r) => r.s === 'non'), t = ['Bonjour,', ''];
    if (ok.length) t.push('ACCEPTÉ', ...ok.map((r) => `- ${long(r.j)} : tu fais ${r.b.de} – ${r.b.a}, Michaël fait ${r.de} – ${r.a}`), '');
    if (ko.length) t.push('REFUSÉ', ...ko.map((r) => `- ${long(r.j)}${r.pub ? ' : ' + r.pub : ''}`), '');
    if (ok.length && (db.cons?.url || db.cons?.txt)) t.push("À introduire maintenant dans l'outil interne :", ...(db.cons.url ? [db.cons.url] : []), ...(db.cons.txt ? [db.cons.txt] : []), '');
    t.push('Le détail : ' + PAGE, '', 'Michaël Bardiaux', '', 'Ne plus recevoir ces mails : ' + PAGE + '#stop-' + l[0].id);
    out.push({a, sujet: "Échange d'horaire : " + (ok.length && ko.length ? 'tes réponses' : ok.length ? 'accepté' : 'refusé'), texte: t.join('\n')});
  }
  const moi = db.mail && sur ? db.r.filter((r) => !r.s && !r.nm && r.j >= j && M.avis(r)[0] === 'toi') : [];
  if (moi.length && place()) {
    moi.forEach((r) => { r.nm = 1; });
    out.push({a: db.mail, sujet: `${moi.length} demande${moi.length > 1 ? 's' : ''} d'échange à trancher`, texte: ['Bonjour Michaël,', '', ...moi.map((r) => `- ${r.nom}, ${long(r.j)} : tu ferais ${r.de} – ${r.a} au lieu de ${r.b.de} – ${r.b.a} (${M.avis(r)[1]})`), '', PAGE + '#michael'].join('\n')});
  }
  return out;
}
