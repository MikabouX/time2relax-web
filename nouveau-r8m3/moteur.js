/* Petit moteur d'affichage, sans dépendance, partagé par la page d'appel et Topo Admin (nouvelle version).
   Gabarit : du HTML avec {{ chemin }} dans les textes et les attributs, <si v="chemin">…</si> et <pour l="liste" en="x">…</pour>.
   NVMoteur.monter(racine, gabarit, valeurs) affiche et rend une fonction « rafraichir » ; valeurs() donne l'objet lu par les trous.
   Attributs en plus : foyer="{{ oui }}" donne le curseur au champ, montre="{{ f }}" appelle f(élément) une fois affiché.
   Seul ce qui change est touché : le curseur, la sélection et le défilement restent en place. NV_TEST = true signale les trous vides. */
(function (g) {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg', SEULES = new Set(['img', 'input', 'br', 'hr']), BOOL = {checked: 'checked', disabled: 'disabled', hidden: 'hidden', readonly: 'readOnly'};
  const decoder = t => { if (t.indexOf('&') < 0) return t; const a = document.createElement('textarea'); a.innerHTML = t; return a.value; };

  // ---------- Lecture du gabarit ----------
  const trou = t => { const m = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/.exec(t); return m ? m[1].split('.') : null; };
  const morceaux = t => t.split(/(\{\{[^{}]+\}\})/).filter(x => x !== '').map(x => trou(x) || x);
  function compiler(src) {
    const racine = [], pile = [{e: racine, tag: ''}], re = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
    let m, fin = 0;
    while ((m = re.exec(src))) {
      if (m.index !== fin) throw new Error('Gabarit illisible vers : ' + src.slice(fin, fin + 80));
      fin = re.lastIndex; const haut = pile[pile.length - 1];
      if (m[1]) { if (haut.tag !== m[1]) throw new Error('</' + m[1] + '> au lieu de </' + haut.tag + '>'); pile.pop(); }
      else if (m[2]) {
        const n = {tag: m[2], e: [], fixe: [], vif: [], ev: []};
        for (const a of m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) {
          const v = a[2] === undefined ? '' : decoder(a[2]);
          if (n.tag === 'si') { if (a[1] === 'v') n.c = v.split('.'); }
          else if (n.tag === 'pour') { if (a[1] === 'l') n.c = v.split('.'); if (a[1] === 'en') n.en = v; }
          else if (/^on[A-Z]/.test(a[1])) n.ev.push([a[1].slice(2).toLowerCase(), trou(v)]);
          else if (v.indexOf('{{') < 0) n.fixe.push([a[1], v]);
          else n.vif.push([a[1], trou(v) || {p: morceaux(v)}]);
        }
        haut.e.push(n);
        if (!m[4] && !SEULES.has(n.tag)) pile.push(n);
      } else if (m[5]) {
        let t = m[5]; if (/^\s*$/.test(t) && t.indexOf('\n') >= 0) continue;   // retours à la ligne du gabarit
        t = decoder(t.replace(/\s*\n\s*/g, ' ')).replace(/ ([:;?!»€%])/g, '\u00a0$1').replace(/« /g, '«\u00a0');   // espaces insécables du français
        haut.e.push({p: morceaux(t)});
      }
    }
    if (pile.length > 1) throw new Error('Balise non fermée : ' + pile[pile.length - 1].tag);
    return racine;
  }

  // ---------- Affichage ----------
  const absents = new Set();
  function lire(c, ctx) {
    if (g.NV_TEST && !(c[0] in ctx) && !absents.has(c[0])) { absents.add(c[0]); console.error('Trou sans valeur : ' + c.join('.')); }
    let v = ctx; for (const k of c) { if (v == null) return undefined; v = v[k]; } return v;
  }
  const valeur = (x, ctx) => Array.isArray(x) ? lire(x, ctx) : x.p.map(y => { if (typeof y === 'string') return y; const v = lire(y, ctx); return v == null ? '' : v; }).join('');
  function poserAttribut(el, nom, v) {
    if (BOOL[nom]) { el[BOOL[nom]] = !!v; return; }
    if (nom === 'class' && !(el instanceof SVGElement)) { el.className = v == null ? '' : v; return; }
    if (v == null || (v === false && nom.indexOf('aria-') !== 0)) el.removeAttribute(nom); else el.setAttribute(nom, v === true && nom.indexOf('aria-') !== 0 ? '' : String(v));
  }
  function poserValeur(el, v) {
    v = v == null ? '' : String(v); if (el.value === v) return;
    if (el.type === 'date' && document.activeElement === el) return;   // date en cours de frappe : on attend la sortie du champ
    let r = null; try { if (document.activeElement === el && el.selectionEnd != null) r = el.value.length - el.selectionEnd; } catch (e) {}
    el.value = v;
    if (r != null) { const p = Math.max(0, v.length - r); try { el.setSelectionRange(p, p); } catch (e) {} }   // le curseur reste au même endroit
  }
  function creer(n, ctx, parent, avant, svg, R) {
    if (n.p) {
      const t = document.createTextNode(''), vif = n.p.some(x => typeof x !== 'string'), lireT = c => valeur(n, c);
      t.data = lireT(ctx); parent.insertBefore(t, avant);
      return {maj: vif ? c => { const v = lireT(c); if (t.data !== v) t.data = v; } : () => {}, oter: () => t.remove()};
    }
    if (n.tag === 'si') {
      const f = document.createComment(''); parent.insertBefore(f, avant); let l = null;
      const maj = c => {
        const oui = !!lire(n.c, c);
        if (oui && !l) l = n.e.map(x => creer(x, c, parent, f, svg, R)); else if (oui) l.forEach(x => x.maj(c)); else if (l) { l.forEach(x => x.oter()); l = null; }
      };
      maj(ctx); return {maj, oter: () => { if (l) l.forEach(x => x.oter()); f.remove(); }};
    }
    if (n.tag === 'pour') {
      const f = document.createComment(''); parent.insertBefore(f, avant); const l = [];
      const maj = c => {
        const v = lire(n.c, c) || [];
        while (l.length > v.length) l.pop().forEach(x => x.oter());
        v.forEach((x, i) => { const k = Object.create(c); k[n.en] = x; if (l[i]) l[i].forEach(y => y.maj(k)); else l.push(n.e.map(y => creer(y, k, parent, f, svg, R))); });
      };
      maj(ctx); return {maj, oter: () => { l.forEach(z => z.forEach(x => x.oter())); f.remove(); }};
    }
    const estSvg = svg || n.tag === 'svg', el = estSvg ? document.createElementNS(SVG, n.tag) : document.createElement(n.tag), suivi = {}, h = {};
    n.fixe.forEach(a => { if (BOOL[a[0]]) el[BOOL[a[0]]] = true; else el.setAttribute(a[0], a[1]); });
    n.ev.forEach(x => {
      const type = x[0] === 'change' && (n.tag === 'textarea' || (n.tag === 'input' && !/^(checkbox|radio|file)$/.test(el.type))) ? 'input' : x[0];
      el.addEventListener(type, e => { const f = h[x[0]]; if (f) f(e); R(); });
    });
    const enfants = n.e.map(x => creer(x, ctx, el, null, estSvg, R));
    const attributs = c => {
      n.ev.forEach(x => { h[x[0]] = lire(x[1], c); });
      n.vif.forEach(a => {
        const v = valeur(a[1], c);
        if (a[0] === 'value') poserValeur(el, v);
        else if (a[0] === 'checked') { if (el.checked !== !!v) el.checked = !!v; }
        else if (a[0] === 'foyer') { if (v && !suivi.foyer) queueMicrotask(() => el.focus()); suivi.foyer = v; }
        else if (a[0] === 'montre') { if (!suivi.montre) { suivi.montre = true; queueMicrotask(() => v(el)); } }
        else if (suivi[a[0]] !== v || !(a[0] in suivi)) { suivi[a[0]] = v; poserAttribut(el, a[0], v); }
      });
    };
    attributs(ctx); parent.insertBefore(el, avant);
    return {maj: c => { enfants.forEach(x => x.maj(c)); attributs(c); }, oter: () => el.remove()};
  }
  function monter(racine, gabarit, valeurs) {
    const arbre = compiler(gabarit); let l = null, prevu = false;
    const rendre = () => { prevu = false; const c = valeurs(); if (l) l.forEach(x => x.maj(c)); else l = arbre.map(n => creer(n, c, racine, null, false, rafraichir)); };
    const rafraichir = () => { if (!prevu) { prevu = true; queueMicrotask(rendre); } };
    racine.addEventListener('focusout', rafraichir);
    rendre(); return rafraichir;
  }
  g.NVMoteur = {monter, compiler};
})(window);
