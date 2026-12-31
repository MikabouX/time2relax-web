'use strict';

/* ---------- Démarrage ---------- */

(function boot() {
  LANG = S.prefs.lang || detectLang();
  applyTheme();

  // Données locales abîmées : on repart propre plutôt que de planter.
  if (!Array.isArray(S.entries)) S.entries = [];
  if (!Array.isArray(S.deleted)) S.deleted = [];
  S.entries = S.entries.filter((e) => e && typeof e.id === 'string' && typeof e.seconds === 'number');
  pruneOld(); // historique gardé une semaine
  if (S.run && (typeof S.run.start !== 'number' || (S.run.type !== 'break' && S.run.type !== 'lunch'))) {
    S.run = null;
    saveRun();
  }
  // Ancienne session (compte e-mail / mot de passe) : remplacée par le nom d'utilisateur.
  if (S.session && typeof S.session.username !== 'string') {
    S.session = null;
    store.remove('t2r.session');
  }

  if (!S.prefs.setupDone) S.view = 'welcome';
  try { history.replaceState({ v: S.view, d: 0 }, ''); } catch (_) { /* file:// restreint */ }

  render();

  if (S.run) {
    resetAlerts(true);
    startTicker();
  }
  // Le compte à rebours du prochain break prévu avance aussi sans chrono en cours.
  setInterval(() => {
    if (S.view === 'home' && !S.run) { if (PHONE) { updateRing(false); updateTitle(); } else updatePlan(); }
    checkPlanReminders();
  }, 1000);

  if (syncEnabled() && S.session) { syncNow(); startRunPolling(); }
  // Comme un autre téléphone : lecture à l'ouverture de la page (si le nom de l'appli est connu).
  dogAutoFetch();
  if (S.view === 'follows') followsMaybeFetch();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    // Retour sur la page : le chrono du téléphone a pu changer (au plus une lecture toutes les 2 minutes,
    // tout de suite si on suit un chrono du téléphone).
    if (PHONE && dogName()) dogFetch(dogName(), true);
    else dogAutoFetch();
    if (S.view === 'follows') followsMaybeFetch();
    pruneOld();
    if (S.view === 'home') render(); // recompte la journée si la date a changé pendant la nuit
    if (syncEnabled() && S.session) { syncNow(); runPoll(); }
  });
  window.addEventListener('online', () => { if (syncEnabled() && S.session) { syncNow(); runPoll(); } });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // updateViaCache « none » : le fichier sw.js lui-même est toujours revérifié (sinon le cache du navigateur le garde).
    const hadSw = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        // Vérifie aussi s'il y a une nouvelle version quand on revient sur la page.
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      })
      .catch(() => { /* hors-ligne indisponible, sans gravité */ });
    // Nouvelle version installée : on recharge une fois (sauf pendant un chrono), pour ne jamais mélanger ancienne et nouvelle.
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSw || reloaded) return;
      reloaded = true;
      if (!S.run) location.reload();
    });
  }

  // Pour les tests automatiques.
  window.t2r = { tick, state: S, render, runPoll, planState, checkPlanReminders };
}());
