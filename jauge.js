/* Fine jauge de la journée de travail, sous l'en-tête du simulateur (toutes les pages).
   Avance avec le temps ; après la fin : enseigne de barbier (cylindre multicolore qui tourne) jusqu'au lendemain.
   Horaires : planning Calabrio (planning.js) sinon ceux réglés ici ou dans Topo (localStorage topo-jauge, partagé).
   Un clic sur la jauge permet de régler les horaires quand il n'y a pas de planning. Rien n'est envoyé. */
(function () {
  'use strict';
  if (/[?&]embed=1/.test(location.search)) return;
  var host = document.querySelector('header'); if (!host) return;
  var st = document.createElement('style');
  st.textContent =
    '#jfine{position:absolute;left:0;right:0;bottom:0;height:7px;z-index:2;cursor:pointer;background:rgba(255,255,255,.28);overflow:hidden}' +
    '#jfine i{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,#43c46d,#ffffff);transition:width 1s linear}' +
    '#jfine.fin5 i{background:#ffb02e} #jfine.fin2 i{background:#ff5a4a}' +
    '#jfine.fini i{width:100%!important;transition:none;background:repeating-linear-gradient(-45deg,#e53935 0 6px,#fff 6px 12px,#1e88e5 12px 18px,#fdd835 18px 24px,#43a047 24px 30px,#fff 30px 36px);background-size:50.91px 50.91px;animation:jfBarb 1.2s linear infinite}' +
    '#jfine.fini::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,0) 45%,rgba(0,0,0,.3))}' +
    '@keyframes jfBarb{to{background-position:50.91px 0}}' +
    '@media (prefers-reduced-motion:reduce){#jfine.fini i{animation-duration:6s}}' +
    '#jfset{position:absolute;right:12px;top:100%;margin-top:6px;z-index:60;background:#fff;color:#1b2733;border-radius:12px;padding:10px 12px;box-shadow:0 10px 30px rgba(0,30,60,.25);font:14px system-ui,sans-serif;display:flex;gap:6px;align-items:center;flex-wrap:wrap}' +
    '#jfset input{font:inherit;padding:3px 5px;border:1px solid #c9d3dc;border-radius:7px} #jfset button{font:inherit;border:0;border-radius:999px;background:#0b6fb3;color:#fff;padding:4px 12px;cursor:pointer}';
  document.head.appendChild(st);
  var J = document.createElement('div'); J.id = 'jfine'; J.setAttribute('role', 'progressbar'); J.setAttribute('aria-label', 'Journée de travail');
  J.setAttribute('aria-valuemin', '0'); J.setAttribute('aria-valuemax', '100'); J.tabIndex = 0;
  var F = document.createElement('i'); J.appendChild(F); host.appendChild(J);
  function lire() { try { return JSON.parse(localStorage.getItem('topo-jauge')) || {d: '08:00', f: '16:30'}; } catch (e) { return {d: '08:00', f: '16:30'}; } }
  function hm(v) { var m = /^(\d\d):(\d\d)$/.exec(v || ''); if (!m) return null; var d = new Date(); d.setHours(+m[1], +m[2], 0, 0); return d; }
  function hh(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function lh(ms) { var m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; }
  function maj() {
    var pl = window.Planning && Planning.journee ? Planning.journee() : null, mon = lire();
    var d = pl ? pl.d : hm(mon.d), f = pl ? pl.f : hm(mon.f), now = new Date();
    if (!d || !f || f <= d) { J.hidden = true; return; }
    J.hidden = false;
    var p = Math.max(0, Math.min(100, (now - d) / (f - d) * 100)), reste = f - now;
    F.style.width = p + '%'; J.setAttribute('aria-valuenow', Math.round(p));
    J.classList.toggle('fini', reste <= 0); J.classList.toggle('fin5', reste <= 30 * 60000 && reste > 10 * 60000); J.classList.toggle('fin2', reste > 0 && reste <= 10 * 60000);
    J.title = (now < d ? 'Début à ' + hh(d) : reste > 0 ? 'Reste ' + lh(reste) + ' · fin ' + hh(f) : 'Journée finie 🎉') + (pl ? ' (planning)' : ' · clic pour régler les horaires');
  }
  J.addEventListener('click', function () {
    if (window.Planning && Planning.journee && Planning.journee()) return;
    var s = document.getElementById('jfset'); if (s) { s.remove(); return; }
    var mon = lire(); s = document.createElement('div'); s.id = 'jfset';
    s.innerHTML = 'Journée de <input type="time" id="jfD"> à <input type="time" id="jfF"> <button type="button" id="jfOk">OK</button>';
    host.appendChild(s); s.querySelector('#jfD').value = mon.d; s.querySelector('#jfF').value = mon.f;
    s.querySelector('#jfOk').addEventListener('click', function () {
      try { localStorage.setItem('topo-jauge', JSON.stringify({d: s.querySelector('#jfD').value, f: s.querySelector('#jfF').value})); } catch (e) {}
      s.remove(); maj();
    });
  });
  addEventListener('storage', function (e) { if (e.key === 'topo-jauge' || e.key === 'cal-cache') maj(); });
  maj(); setInterval(maj, 20000); setTimeout(maj, 2500);
})();
