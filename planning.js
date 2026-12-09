/* Mon planning Calabrio (calendrier partagé MyTime) : 3 activités avant, 3 après, heure de fin.
   Utilisé par le simulateur (barre du haut) et par Topo (bandeau fin).
   - Le lien est gardé dans ce navigateur seulement (localStorage « cal-lien ») ; dernier calendrier du jour en cache (« cal-cache »).
   - Lecture directe si Calabrio l'autorise, sinon via le relais Supabase « cal-relais » qui ne garde rien.
   Planning.init({btn, txt, pop, url, key}) : btn = bouton, txt = zone du résumé, pop = fenêtre de détail. */
(function(){
  'use strict';
  var LIEN = null, EVTS = [], MAJ = null, ERR = '', VUES = [], CHARGE = false, URL_SB = '', KEY_SB = '';
  try {
    LIEN = localStorage.getItem('cal-lien');
    var c = JSON.parse(localStorage.getItem('cal-cache') || 'null');
    if (c){ EVTS = c.e.map(function(x){ return {d: new Date(x[0]), f: new Date(x[1]), s: x[2]}; }); MAJ = new Date(c.t); }
  } catch (e) {}
  function d2(n){ return String(n).padStart(2, '0'); }
  function hm(d){ return d2(d.getHours()) + ':' + d2(d.getMinutes()); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function dateIcs(v){
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/.exec(v); if (!m) return null;
    return m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)))
                : new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  function lireIcs(t){
    var lignes = t.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/), out = [], ev = null;
    lignes.forEach(function(l){
      if (l === 'BEGIN:VEVENT') ev = {};
      else if (l === 'END:VEVENT'){ if (ev && ev.d) out.push({d: ev.d, f: ev.f || ev.d, s: ev.s || ''}); ev = null; }
      else if (ev){
        var i = l.indexOf(':'); if (i < 0) return;
        var k = l.slice(0, i).split(';')[0].toUpperCase(), v = l.slice(i + 1).trim();
        if (k === 'DTSTART') ev.d = dateIcs(v); else if (k === 'DTEND') ev.f = dateIcs(v);
        else if (k === 'SUMMARY') ev.s = v.replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/gi, ' ');
      }
    });
    return out.filter(function(e){ return e.d; }).sort(function(a, b){ return a.d - b.d; });
  }
  function duJour(){ var a = new Date(); a.setHours(0, 0, 0, 0); var b = new Date(a.getTime() + 86400000); return EVTS.filter(function(e){ return e.f > a && e.d < b; }); }
  function resume(){
    var j = duJour(), now = new Date();
    if (!LIEN) return 'Planning';
    if (!j.length) return ERR ? 'Planning : ' + esc(ERR) : 'Pas d\'activité aujourd\'hui';
    var apres = j.filter(function(e){ return e.d > now; }).slice(0, 3), fin = j[j.length - 1].f;
    return apres.map(function(e){ return '<b>' + hm(e.d) + '</b> ' + esc(e.s); }).join(' · ') +
      (fin > now ? ' <span class="cfin">fin ' + hm(fin) + '</span>' : ' <span class="cfin">journée finie</span>');
  }
  // Heure actuelle à gauche du résumé
  function dessiner(){ var h = '<span class="chr">' + hm(new Date()) + '</span> '; VUES.forEach(function(v){ v.txt.innerHTML = h + resume(); }); }
  function detail(v){
    var h;
    if (!LIEN){
      h = '<h4>Mon planning Calabrio</h4><div>Colle le lien de partage de ton calendrier (MyTime). Il reste sur cet ordinateur seulement.</div>' +
        '<input type="url" data-in placeholder="https://…" autocomplete="off"><div class="acts"><button type="button" class="sec" data-c="x">Fermer</button><button type="button" class="grdbtn" data-c="ok">Enregistrer</button></div>';
    } else {
      var j = duJour(), now = new Date();
      var avant = j.filter(function(e){ return e.d <= now; }).slice(-3), apres = j.filter(function(e){ return e.d > now; }).slice(0, 3);
      var ligne = function(e, cls){ return '<div class="ev ' + cls + '"><b>' + hm(e.d) + '–' + hm(e.f) + '</b><span>' + esc(e.s) + '</span></div>'; };
      h = '<h4>3 avant</h4>' + (avant.length ? avant.map(function(e){ return ligne(e, e.f > now ? 'now' : 'passe'); }).join('') : '<div class="hint">—</div>') +
        '<h4>3 après</h4>' + (apres.length ? apres.map(function(e){ return ligne(e, ''); }).join('') : '<div class="hint">—</div>') +
        (j.length ? '<div class="fin">Fin de journée : ' + hm(j[j.length - 1].f) + '</div>' : '') +
        '<div class="hint" style="margin-top:6px">' + (ERR ? '⚠️ ' + esc(ERR) + ' · ' : '') + (MAJ ? 'Mis à jour à ' + hm(MAJ) : '') + '</div>' +
        '<div class="acts"><button type="button" class="sec" data-c="oub">Oublier le lien</button><button type="button" class="sec" data-c="maj">↻ Actualiser</button><button type="button" class="grdbtn" data-c="x">Fermer</button></div>';
    }
    v.pop.innerHTML = h; v.pop.hidden = false;
    var i = v.pop.querySelector('[data-in]'); if (i){ i.focus(); i.addEventListener('keydown', function(e){ if (e.key === 'Enter') enregistrer(v); }); }
  }
  function enregistrer(v){
    var i = v.pop.querySelector('[data-in]'), val = (i.value || '').trim();
    if (!/^(https|webcal):\/\//i.test(val)){ i.focus(); return; }
    LIEN = val.replace(/^webcal:/i, 'https:'); try { localStorage.setItem('cal-lien', LIEN); } catch (e) {}
    v.pop.hidden = true; charger(v);
  }
  function charger(ouvrir){
    if (!LIEN){ dessiner(); return; }
    var fini = function(t){
      EVTS = lireIcs(t); MAJ = new Date(); ERR = '';
      try { localStorage.setItem('cal-cache', JSON.stringify({t: MAJ.getTime(), e: duJour().map(function(e){ return [e.d.getTime(), e.f.getTime(), e.s]; })})); } catch (e) {}
      dessiner(); if (ouvrir) detail(ouvrir);
    };
    var echec = function(m){ ERR = m; dessiner(); if (ouvrir) detail(ouvrir); };
    fetch(LIEN, {cache: 'no-store'}).then(function(r){ if (!r.ok) throw 0; return r.text(); })
      .then(function(t){ if (!/BEGIN:VCALENDAR/.test(t)) throw 0; fini(t); })
      .catch(function(){
        return fetch(URL_SB + '/functions/v1/cal-relais', {method: 'POST', headers: {'Content-Type': 'application/json', 'apikey': KEY_SB}, body: JSON.stringify({lien: LIEN})})
          .then(function(r){ return r.text().then(function(t){
            if (!r.ok) throw new Error(t || 'erreur ' + r.status);
            if (!/BEGIN:VCALENDAR/.test(t)) throw new Error('ce lien ne donne pas un calendrier');
            fini(t);
          }); })
          .catch(function(e){ echec(e && e.message ? e.message : 'calendrier injoignable'); });
      });
  }
  // Même lien entre le simulateur et Topo (même site) : on suit les changements faits dans un autre onglet
  window.addEventListener('storage', function(e){
    if (e.key === 'cal-lien'){ LIEN = e.newValue; if (!LIEN) EVTS = []; charger(false); }
  });
  window.Planning = {
    init: function(o){
      var v = {btn: o.btn, txt: o.txt, pop: o.pop}; VUES.push(v);
      URL_SB = o.url || URL_SB; KEY_SB = o.key || KEY_SB;
      v.btn.addEventListener('click', function(e){ e.stopPropagation(); if (!v.pop.hidden){ v.pop.hidden = true; return; } detail(v); });
      v.pop.addEventListener('click', function(e){
        e.stopPropagation();
        var b = e.target.closest('[data-c]'); if (!b) return;
        if (b.dataset.c === 'x') v.pop.hidden = true;
        if (b.dataset.c === 'ok') enregistrer(v);
        if (b.dataset.c === 'maj') charger(v);
        if (b.dataset.c === 'oub' && confirm('Oublier le lien du planning sur cet ordinateur ?')){
          LIEN = null; EVTS = []; try { localStorage.removeItem('cal-lien'); localStorage.removeItem('cal-cache'); } catch (x) {}
          detail(v); dessiner();
        }
      });
      document.addEventListener('click', function(){ v.pop.hidden = true; });
      dessiner();
      if (!CHARGE){ CHARGE = true; charger(false); setInterval(dessiner, 10000); setInterval(function(){ charger(false); }, 15 * 60000); }
    }
  };
})();
