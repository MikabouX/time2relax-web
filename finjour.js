/* Fin de journée : une petite fête (confettis + message) quand la journée de travail est finie.
   Horaires : planning Calabrio (planning.js) s'il est connu, sinon les horaires réglés dans Topo (localStorage topo-jauge).
   Une seule fois par jour pour tout le site (localStorage finjour-vu), et seulement dans les 3 heures qui suivent la fin.
   Rien n'est envoyé. Inclus par le simulateur (toutes ses pages) et par Topo hors mode intégré. */
(function () {
  'use strict';
  if (/[?&]embed=1/.test(location.search)) return;
  var MSG = [
    ['Journée finie ! 🎉', 'Raccroche le casque, le canapé t\'attend.'],
    ['C\'est fini pour aujourd\'hui ! 🥳', 'Plus aucune facture d\'énergie jusqu\'à demain.'],
    ['Bravo, journée bouclée ! 🏁', 'Les compteurs peuvent tourner sans toi.'],
    ['Liberté ! 🕊️', 'Le dernier client est servi, à toi la soirée.'],
    ['Mission accomplie ! 🚀', 'Index relevés, acomptes calculés : bonne soirée !']
  ];
  // ---- Fêtes et jours fériés (Belgique) ----
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function paques(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), j = (h + l - 7 * m + 114) % 31 + 1; return new Date(y, mo - 1, j); }
  function plus(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; }
  function meme(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function ferie(d) {
    var k = (d.getMonth() + 1) * 100 + d.getDate(), F = {101: 'le Nouvel An', 501: 'la Fête du Travail', 721: 'la Fête nationale', 815: 'l\'Assomption', 1101: 'la Toussaint', 1111: 'l\'Armistice', 1225: 'Noël'};
    if (F[k]) return F[k];
    var p = paques(d.getFullYear()), M = [[1, 'le lundi de Pâques'], [39, 'l\'Ascension'], [50, 'le lundi de Pentecôte']];
    for (var i = 0; i < M.length; i++) if (meme(plus(p, M[i][0]), d)) return M[i][1];
    return '';
  }
  // fête du jour : [titre, texte, emoji]
  function fete0(d) {
    var k = (d.getMonth() + 1) * 100 + d.getDate(), p = paques(d.getFullYear());
    var F = {
      101: ['Bonne année ! 🥂', 'Première journée de l\'année bouclée, chapeau !', '🎆'],
      106: ['Bonne Épiphanie ! 👑', 'Journée finie : place à la galette des rois.', '👑'],
      202: ['Joyeuse Chandeleur ! 🥞', 'Journée finie, les crêpes t\'attendent.', '🥞'],
      214: ['Joyeuse Saint-Valentin ! 💘', 'Journée finie : file retrouver ton amour.', '💘'],
      401: ['Poisson d\'avril ! 🐟', 'Ce n\'est pas une blague : ta journée est finie.', '🐟'],
      501: ['Bonne fête du Travail ! 🌹', 'Travailler un 1er mai, ça mérite un muguet.', '🌹'],
      721: ['Bonne fête nationale ! 🇧🇪', 'Journée finie : place au défilé et aux feux d\'artifice.', '🇧🇪'],
      927: ['Bonne fête de la Wallonie-Bruxelles ! 🐓', 'Journée finie, profite de la soirée.', '🐓'],
      1031: ['Joyeux Halloween ! 🎃', 'Journée finie : sauve-toi avant les fantômes.', '🎃'],
      1206: ['Bonne Saint-Nicolas ! 🎁', 'Journée finie : n\'oublie pas tes chaussures devant la cheminée.', '🎁'],
      1224: ['Joyeux réveillon ! 🎄', 'Journée finie : bonne soirée de Noël en famille.', '🎄'],
      1225: ['Joyeux Noël ! 🎅', 'Travailler à Noël, quel courage. Va vite profiter.', '🎅'],
      1226: ['Joyeuses fêtes ! 🎄', 'Journée finie, reprends un peu de bûche.', '🎄'],
      1231: ['Bon réveillon ! 🥂', 'Dernière journée de l\'année bouclée. Bonne année d\'avance !', '🎆']
    };
    if (F[k]) return F[k];
    if (meme(p, d)) return ['Joyeuses Pâques ! 🐣', 'Journée finie : à la chasse aux œufs !', '🐣'];
    if (meme(plus(p, -47), d)) return ['Joyeux Mardi gras ! 🎭', 'Journée finie : place au carnaval.', '🎭'];
    var fr = ferie(d); if (fr) return ['Joyeux jour férié ! 🎉', 'Merci d\'avoir travaillé pour ' + fr + '. Bonne soirée !', '🎉'];
    return null;
  }
  function message() {
    var d = new Date(), dm = plus(d, 1), x = fete0(d); if (x) return x;
    var fd = ferie(dm);
    if (fd) return ['Demain c\'est ' + fd + ' ! 🎉', 'Journée finie : profite bien de ce jour de congé.', '🎉'];
    var pr = window.Planning && Planning.prochain ? Planning.prochain() : null;
    var cg = window.Planning && Planning.congeDemain ? Planning.congeDemain() : '';
    if (cg && pr) { var nj = Math.round((plus(pr, 0) - plus(d, 0)) / 86400000); return ['Bon congé ! 🌴', 'Demain : ' + cg + '. Retour au planning ' + JOURS[pr.getDay()] + ' ' + pr.getDate() + '/' + (pr.getMonth() + 1) + (nj > 2 ? ' : profite bien de ces ' + (nj - 1) + ' jours' : '') + ' !', '🌴']; }
    if (cg) return ['Bon congé ! 🌴', 'Demain : ' + cg + '. Profite bien !', '🌴'];
    if (pr) {
      var n = Math.round((plus(pr, 0) - plus(d, 0)) / 86400000);
      if (n >= 2) return d.getDay() === 5 && n <= 3 ? ['Bon week-end ! 🏖️', 'Pas de planning avant ' + JOURS[pr.getDay()] + ' : repose-toi bien.', '🏖️']
        : ['Bon congé ! 🌴', 'Prochaine journée au planning : ' + JOURS[pr.getDay()] + ' ' + pr.getDate() + '/' + (pr.getMonth() + 1) + '. Profites-en !', '🌴'];
      if (n === 1) return null;
    }
    if (pr === false) return ['Bon congé ! 🌴', 'Rien au planning pour les prochains jours : profites-en bien.', '🌴'];
    if (d.getDay() === 5) return ['Bon week-end ! 🏖️', 'La semaine est bouclée, à toi les deux jours de repos.', '🏖️'];
    if (d.getDay() === 6 || d.getDay() === 0) return ['Bravo pour ce week-end travaillé ! 💪', 'Journée finie : va vite profiter du reste du week-end.', '💪'];
    return null;
  }
  function jour() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function lireJ(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function hm(v) { var m = /^(\d\d):(\d\d)$/.exec(v || ''); if (!m) return null; var d = new Date(); d.setHours(+m[1], +m[2], 0, 0); return d; }
  function fin() {
    var pl = window.Planning && Planning.journee ? Planning.journee() : null;
    if (pl && pl.f) return pl.f;
    var mon = lireJ('topo-jauge', null); return mon && mon.f ? hm(mon.f) : null;
  }
  function deja() { try { return localStorage.getItem('finjour-vu') === jour(); } catch (e) { return true; } }
  function marquer() { try { localStorage.setItem('finjour-vu', jour()); } catch (e) {} }

  function fete() {
    marquer();
    var calme = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sp = message(), m = sp || MSG[Math.floor(Math.random() * MSG.length)];
    var st = document.createElement('style');
    st.textContent = '#finJ{position:fixed;inset:0;z-index:2147483000;pointer-events:none}' +
      '#finJ canvas{position:absolute;inset:0;width:100%;height:100%}' +
      '#finJ .fj{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.6);opacity:0;pointer-events:auto;cursor:pointer;' +
      'background:linear-gradient(135deg,#fff,#fff7e0);border:3px solid #f6852b;border-radius:24px;padding:22px 30px 18px;text-align:center;' +
      'box-shadow:0 20px 60px rgba(0,40,80,.35);font:600 16px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1b2733;max-width:min(440px,88vw);' +
      'transition:transform .5s cubic-bezier(.2,1.6,.4,1),opacity .4s}' +
      '#finJ .fj.on{transform:translate(-50%,-50%) scale(1);opacity:1}' +
      '#finJ .fj b{display:block;font-size:26px;margin-bottom:6px;color:#00609e}' +
      '#finJ .fj .em{font-size:44px;display:block;animation:fjS 1.2s ease-in-out infinite}' +
      '#finJ .fj small{display:block;margin-top:10px;font-size:12px;color:#6b7785;font-weight:400}' +
      '@keyframes fjS{0%,100%{transform:rotate(-12deg) scale(1)}50%{transform:rotate(12deg) scale(1.15)}}' +
      '@media (prefers-reduced-motion:reduce){#finJ .fj{transition:none}#finJ .fj .em{animation:none}}';
    document.head.appendChild(st);
    var box = document.createElement('div'); box.id = 'finJ';
    var cv = document.createElement('canvas'); box.appendChild(cv);
    var c = document.createElement('div'); c.className = 'fj'; c.setAttribute('role', 'status');
    c.innerHTML = '<span class="em">' + (sp ? sp[2] : '🎉') + '</span><b></b><span></span><small>clique pour fermer</small>';
    c.querySelector('b').textContent = m[0]; c.querySelector('span:not(.em)').textContent = m[1];
    box.appendChild(c); document.body.appendChild(box);
    requestAnimationFrame(function () { c.classList.add('on'); });
    var fini = false;
    function fermer() { if (fini) return; fini = true; c.classList.remove('on'); setTimeout(function () { box.remove(); st.remove(); }, 450); }
    c.addEventListener('click', fermer);
    setTimeout(fermer, 9000);
    if (calme) return;
    var x = cv.getContext('2d'), W, H, dpr = window.devicePixelRatio || 1;
    function taille() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    taille(); addEventListener('resize', taille);
    var COL = ['#f6852b', '#009fe3', '#fdd835', '#43a047', '#e53935', '#8e44ad', '#ff80ab'], P = [];
    function salve(cx) { for (var i = 0; i < 90; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 1.3, v = 9 + Math.random() * 9;
      P.push({ x: cx, y: H + 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.35, r: 4 + Math.random() * 5, c: COL[i % COL.length], t: Math.random() * 6, w: .1 + Math.random() * .3, f: Math.random() < .3 }); } }
    salve(W * .15); salve(W * .85); setTimeout(function () { salve(W * .5); }, 700); setTimeout(function () { salve(W * .3); salve(W * .7); }, 1500);
    var t0 = performance.now();
    (function boucle(t) {
      x.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += .32; p.vx *= .99; p.vy *= .99; p.x += p.vx; p.y += p.vy; p.t += p.w;
        x.save(); x.translate(p.x, p.y); x.rotate(p.t); x.fillStyle = p.c;
        if (p.f) { x.beginPath(); x.arc(0, 0, p.r * .6, 0, 7); x.fill(); } else x.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25);
        x.restore(); });
      P = P.filter(function (p) { return p.y < H + 40; });
      if (t - t0 < 9000 && (P.length || t - t0 < 1600)) requestAnimationFrame(boucle); else x.clearRect(0, 0, W, H);
    })(t0);
  }

  function verifier() {
    if (deja() || document.hidden) return;
    var f = fin(); if (!f) return;
    var now = new Date(), apres = now >= f && now - f < 3 * 3600000;
    // à l'ouverture après la fin, ou au moment où l'heure de fin passe pendant que la page est ouverte
    if (apres) fete();
  }
  window.finJourneeTest = fete;
  window.finJourneeMessage = function (iso) { var o = Date; if (iso) { var t = new o(iso).getTime(); Date = function () { return arguments.length ? new (Function.prototype.bind.apply(o, [null].concat([].slice.call(arguments))))() : new o(t); }; Date.now = function () { return t; }; } try { return message(); } finally { Date = o; } };   // pour essayer : finJourneeTest() dans la console
  setTimeout(verifier, 2500);
  setInterval(verifier, 20000);
  document.addEventListener('visibilitychange', verifier);
})();
