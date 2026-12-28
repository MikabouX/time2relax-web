// Calendrier à abonner (.../echanges/<jeton>.ics) : demandes en attente et échanges acceptés, pour le téléphone de Michaël.
// Un échange encodé dans Calabrio (cv.k = ok) n'y figure plus : il ferait doublon avec le planning Calabrio.
// Tout est marqué « Disponible » : relié par erreur comme agenda personnel, il ne bloquerait rien.
const TZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Brussels', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\r?\n/g, '\\n');
const plier = (l) => { const o = []; let c = '', n = 0; for (const x of l) { const k = new TextEncoder().encode(x).length; if (n + k > 73) { o.push(c); c = ' '; n = 1; } c += x; n += k; } return [...o, c].join('\r\n'); };
export function fichierCal(db, du) {
  const q = (j, h) => 'TZID=Europe/Brussels:' + j.replace(/-/g, '') + 'T' + h.replace(':', '') + '00', t = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = db.r.filter((r) => r.j >= du && (!r.s || r.cv?.k === 'err' || (r.s === 'ok' && r.cv?.k !== 'ok'))).map((r) => ['BEGIN:VEVENT', `UID:${r.id}@time2relax.app`, 'DTSTAMP:' + t, 'DTSTART;' + q(r.j, r.de), 'DTEND;' + q(r.j, r.a),
    'SUMMARY:' + esc(r.s && r.cv?.k === 'err' ? `À vérifier : échange avec ${r.nom}` : r.s ? `Échange avec ${r.nom}` : `Demande de ${r.nom} (en attente)`), 'STATUS:' + (r.s ? 'CONFIRMED' : 'TENTATIVE'), 'TRANSP:TRANSPARENT',
    'DESCRIPTION:' + esc(`${r.s && r.cv?.k === 'err' ? `Attention : ${r.cv.m}.\n` : ''}Tu ${r.s ? 'fais' : 'ferais'} ${r.de} – ${r.a} au lieu de ${r.b.de} – ${r.b.a}.${r.rem ? `\n« ${r.rem} »` : ''}\nhttps://time2relax.app/echange-h4t9/#michael`), 'END:VEVENT']).flat();
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//time2relax.app//Echanges//FR', 'METHOD:PUBLISH', "X-WR-CALNAME:Échanges d'horaire", 'X-WR-TIMEZONE:Europe/Brussels', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...TZ, ...ev, 'END:VCALENDAR', ''].map(plier).join('\r\n');
}
