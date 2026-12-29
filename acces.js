// Mot de passe commun de Topo et Vianeo (choisi dans Topo Admin). À charger en premier dans <head>.
// Sans jeton, la suite de la page n'est pas chargée. Le jeton reste dans ce navigateur jusqu'au changement de mot de passe.
(function(){
  'use strict';
  var CLE = 'acces-pages', jeton = '';
  try { jeton = localStorage.getItem(CLE) || ''; } catch (e) {}
  function rpc(fn, a){
    return fetch('https://gxftbzbvbveocwpdavtt.supabase.co/rest/v1/rpc/' + fn, {method: 'POST', headers: {'apikey': 'sb_publishable_9fKWGXevueh6hHJpGQvmhg_EFOd_-dR', 'Content-Type': 'application/json'}, body: JSON.stringify(a)})
      .then(function(r){ return r.json().then(function(d){ if (!r.ok) throw new Error(d && d.message || 'Erreur ' + r.status); return d; }); });
  }
  function garder(j){ try { if (j) localStorage.setItem(CLE, j); else localStorage.removeItem(CLE); return true; } catch (e) { return false; } }
  if (jeton){   // déjà ouvert ici : la page s'affiche tout de suite, le jeton est revérifié en arrière-plan (hors ligne : on laisse travailler)
    rpc('acces_etat', {p_jeton: jeton}).then(function(e){ if (e === 'non'){ garder(''); location.reload(); } }).catch(function(){});
    return;
  }
  window.stop();
  var titre = /vianeo/.test(location.pathname) ? 'Vianeo' : 'Topo', R = document.documentElement;
  R.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>' + titre + '</title><style>' +
    '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:#f5f7fb;color:#18202c;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
    'form{width:min(360px,100%);background:#fff;border:1px solid #dde2ea;border-radius:14px;padding:20px}h1{font-size:20px;margin:0 0 12px}label{display:block;font-size:14px;margin-bottom:4px}' +
    'input,button{width:100%;font:inherit;padding:10px 12px;border-radius:10px}input{border:1.5px solid #9aa3b1}button{margin-top:10px;border:0;background:#1e6fd9;color:#fff;font-weight:700;cursor:pointer}button:disabled{opacity:.6}' +
    'p{margin:10px 0 0;font-size:14px;color:#b03226;min-height:1.4em}[hidden]{display:none}</style></head><body><form id="f" hidden><h1>🔒 ' + titre + '</h1><label for="m">Mot de passe</label><input id="m" type="password" autocomplete="current-password" required><button id="b">Ouvrir</button><p id="e" role="alert"></p></form></body>';
  var $ = function(i){ return document.getElementById(i); };
  function ouvrir(j){ if (garder(j)) location.reload(); else { $('f').hidden = false; $('e').textContent = 'Ce navigateur bloque l\'enregistrement local : la page ne peut pas s\'ouvrir.'; } }
  function dire(x){ $('e').textContent = /fetch|network|load failed/i.test(x.message) ? 'Connexion impossible. Vérifie ta connexion et réessaie.' : x.message; }
  // Ouvert dans l'autre page (Topo ou Vianeo) : celle-ci s'ouvre aussi
  addEventListener('storage', function(e){ if (e.key === CLE && e.newValue) location.reload(); });
  $('f').addEventListener('submit', function(ev){
    ev.preventDefault(); $('b').disabled = true; $('e').textContent = '';
    rpc('acces_ouvrir', {p_mdp: $('m').value}).then(function(j){
      if (j) return ouvrir(j);
      $('e').textContent = 'Mot de passe incorrect.'; $('m').select();
    }).catch(dire).then(function(){ $('b').disabled = false; });
  });
  rpc('acces_etat', {p_jeton: ''}).then(function(e){ if (e === 'libre') ouvrir('libre'); else { $('f').hidden = false; $('m').focus(); } }).catch(function(x){ $('f').hidden = false; dire(x); });
})();
