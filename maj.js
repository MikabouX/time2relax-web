// Mise à jour automatique : toutes les 5 min, vérifie si une nouvelle version de la page est en ligne.
// Si oui, recharge dès que la page est au repos (2 min sans clavier ni souris, ou onglet caché),
// après avoir laissé la page sauver ce qu'il faut (MAJ.avant). MAJ.occupe() peut bloquer le rechargement.
(function(){
  var MAJ = window.MAJ = {avant: null, occupe: null, chemins: [location.pathname], delai: 120000}, ref = null, nouvelle = false, dernier = Date.now();
  function sig(r){ return r.headers.get('etag') || r.headers.get('last-modified') || r.text().then(function(t){ return t.length + ':' + t.slice(-200); }); }
  function verifier(){
    // cache « reload » : remet aussi le cache du navigateur à jour, le rechargement aura la nouvelle page
    Promise.all(MAJ.chemins.map(function(c){ return fetch(c, {cache: 'reload'}).then(function(r){ return r.ok ? sig(r) : '?'; }); })).then(function(l){
      var s = l.join('|'); if (s.indexOf('?') >= 0) return;
      if (ref === null) ref = s; else if (s !== ref) nouvelle = true;
      essayer();
    }).catch(function(){});
  }
  function essayer(){
    if (!nouvelle) return;
    var repos = document.hidden || Date.now() - dernier > MAJ.delai, ae = document.activeElement;
    if (!repos || (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !document.hidden)) return;
    if (MAJ.occupe && MAJ.occupe()) return;
    try { if (MAJ.avant) MAJ.avant(); } catch (e) {}
    location.reload();
  }
  MAJ.verifier = verifier;
  ['keydown', 'pointerdown', 'mousemove', 'wheel', 'touchstart', 'input'].forEach(function(t){ addEventListener(t, function(){ dernier = Date.now(); }, {passive: true, capture: true}); });
  document.addEventListener('visibilitychange', essayer);
  if (window.parent === window){ setTimeout(verifier, 3000); setInterval(verifier, 300000); setInterval(essayer, 30000); }   // dans un volet : c'est la page parente qui vérifie
})();
