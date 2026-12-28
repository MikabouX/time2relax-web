// Agenda personnel (Google, iCloud, Outlook) au format iCal → heures occupées [{j, de, a, t, jour}] à l'heure de Bruxelles.
// Respecte les répétitions, les exceptions, les événements annulés et ceux marqués « Disponible ».
import { add, bxl } from './moteur.js';
export function lireAgenda(ICAL, t, du, au) {
  const vieux = add(du, -60).replace(/-/g, '');
  // On écarte d'abord les vieux événements simples : un agenda complet peut couvrir des années
  t = t.replace(/BEGIN:VEVENT[\s\S]*?END:VEVENT\r?\n?/g, (b) => /\n(RRULE|RDATE|RECURRENCE-ID)/.test(b) || (/\nDTSTART[^:]*:(\d{8})/.exec(b)?.[1] || '0') >= vieux ? b : '');
  const c = new ICAL.Component(ICAL.parse(t)), out = [], par = new Map();
  for (const z of c.getAllSubcomponents('vtimezone')) { const tz = new ICAL.Timezone(z); ICAL.TimezoneService.register(tz, tz.tzid); }
  const loc = (x) => x.isDate ? null : x.zone && x.zone.tzid !== 'floating' ? bxl(x.toJSDate()) : x.toString().slice(0, 16);
  const pris = (comp, s, e) => {
    if (/cancelled/i.test(comp.getFirstPropertyValue('status') || '') || /transparent/i.test(comp.getFirstPropertyValue('transp') || '')) return;
    const nom = String(comp.getFirstPropertyValue('summary') || '').slice(0, 80);
    if (s.isDate) { const fin = e && e.toString() > s.toString() ? e.toString() : add(s.toString(), 1); for (let j = s.toString(), i = 0; j < fin && i < 90; j = add(j, 1), i++) if (j >= du && j <= au) out.push({j, de: '00:00', a: '23:59', t: nom, jour: 1}); return; }
    const S = loc(s), E = loc(e || s); if (E <= S) return;
    for (let j = S.slice(0, 10), i = 0; j <= E.slice(0, 10) && i < 90; j = add(j, 1), i++) {
      const de = j === S.slice(0, 10) ? S.slice(11) : '00:00', a = j === E.slice(0, 10) ? E.slice(11) : '23:59';
      if (j >= du && j <= au && a > de) out.push({j, de, a, t: nom, ...(de === '00:00' && a === '23:59' ? {jour: 1} : {})});
    }
  };
  for (const v of c.getAllSubcomponents('vevent')) { const u = v.getFirstPropertyValue('uid') || Math.random(), o = par.get(u) || {ex: []}; if (v.hasProperty('recurrence-id')) o.ex.push(v); else o.m = v; par.set(u, o); }
  for (const {m, ex} of par.values()) {
    try {
      if (!m) { ex.forEach((v) => { const e = new ICAL.Event(v); pris(v, e.startDate, e.endDate); }); continue; }
      const ev = new ICAL.Event(m, {exceptions: ex});
      if (!ev.isRecurring()) { pris(m, ev.startDate, ev.endDate); continue; }
      const it = ev.iterator(), lim = add(au, 1);
      for (let n, i = 0; i < 8000 && (n = it.next()); i++) {
        const j = n.toString().slice(0, 10); if (j > lim) break; if (j < add(du, -31)) continue;
        const o = ev.getOccurrenceDetails(n); pris(o.item.component, o.startDate, o.endDate);
      }
    } catch { out.rate = (out.rate || 0) + 1; }
  }
  return out.sort((x, y) => (x.j + x.de < y.j + y.de ? -1 : 1));
}
