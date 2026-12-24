/* Accès au serveur (Supabase) et mémoire de l'appareil, partagés par la page d'appel et Topo Admin (nouvelle version).
   Seulement des lectures publiques et les mêmes envois que la page Topo ; aucun nom, numéro ni note de client. */
(function (g) {
  'use strict';
  const URL = 'https://gxftbzbvbveocwpdavtt.supabase.co', KEY = 'sb_publishable_9fKWGXevueh6hHJpGQvmhg_EFOd_-dR';
  const D = {URL, KEY};

  // ---------- Mémoire de l'appareil : la nouvelle version n'écrit que des clés « nv-… » ----------
  D.lire = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  D.ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  D.oublier = k => { try { localStorage.removeItem(k); } catch (e) {} };
  D.uuid = () => {
    if (g.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => (x + 256).toString(16).slice(1)).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  };
  // Même appareil que la page Topo actuelle : le serveur ne compte pas deux postes
  D.appareil = () => { let a = D.lire('topo-appareil', null); if (!a) { a = D.uuid(); D.ecrire('topo-appareil', a); } return a; };

  // ---------- Requêtes ----------
  D.envoyer = (chemin, corps, jeton, plus) => fetch(URL + chemin, Object.assign({method: 'POST', headers: Object.assign({apikey: KEY, 'Content-Type': 'application/json'}, jeton ? {Authorization: 'Bearer ' + jeton} : {}), body: JSON.stringify(corps || {})}, plus || {})).then(async r => {
    const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) { const e = new Error((d && (d.message || d.msg || d.error_description || d.error)) || 'Erreur ' + r.status); e.status = r.status; throw e; }
    return d;
  });
  D.rpc = (fn, a) => D.envoyer('/rest/v1/rpc/' + fn, a);
  // Réponse du serveur, gardée sur l'appareil : la copie sert tout de suite, puis la réponse fraîche la remplace
  D.garder = (cle, lireServeur, recu) => { const c = D.lire(cle, null); if (c) recu(c, true); return lireServeur().then(v => { if (v) { D.ecrire(cle, v); recu(v, false); } return v; }); };

  // ---------- Classement officiel des raisons d'appel (Topo Admin) : {codes: [[code, catégorie, sous, nom, libellé]], map: {raison: code, 'x' = masquée, '=Nom' = alias}} ----------
  D.classement = ref => {
    const map = (ref && ref.map) || {}, codes = (ref && ref.codes) || [], infos = {}, cats = {}; codes.forEach(c => { infos[c[0]] = c; cats[c[1]] = c[3]; });
    const finale = r => { let n = 0; while (map[r] && map[r].charAt(0) === '=' && n++ < 10) r = map[r].slice(1); return r; };
    const code = r => { const c = map[finale(r)]; return c && infos[c] ? c : ''; };
    const l = Object.keys(map).filter(r => infos[map[r]]).sort((a, b) => infos[map[a]][1] - infos[map[b]][1] || infos[map[a]][2] - infos[map[b]][2] || a.localeCompare(b, 'fr'));
    return {codes, map, infos, cats, finale, code, liste: l, connu: r => !!map[finale(r)], categorie: r => { const c = code(r); return c ? infos[c][1] + ' · ' + infos[c][3] : 'Non classé'; }};
  };

  // ---------- Presse-papiers et envoi ----------
  D.copier = t => {
    const secours = () => { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok; };
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(() => true, secours) : Promise.resolve(secours());
  };
  // Partage du téléphone ou de l'ordinateur ; sinon l'e-mail, avec le texte complet aussi copié
  D.partager = (sujet, texte) => {
    if (navigator.share) return navigator.share({title: sujet, text: texte}).catch(() => {});
    D.copier(texte); const c = texte.length > 1800 ? texte.slice(0, 1800) + '\n… (texte complet copié : coller ici)' : texte;
    location.href = 'mailto:?subject=' + encodeURIComponent(sujet) + '&body=' + encodeURIComponent(c); return Promise.resolve();
  };
  D.telecharger = (nom, texte, type) => { const a = document.createElement('a'); a.href = g.URL.createObjectURL(new Blob([texte], {type: type || 'text/plain;charset=utf-8'})); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => g.URL.revokeObjectURL(a.href), 5000); };
  g.NVDonnees = D;
})(window);
