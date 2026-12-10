// Service worker du rappel « Sandwichs » : affiche la notification de 9 h et ouvre la page au clic.
// Pas de cache ni d'interception des pages (c'est le rôle de /sw.js, sans incidence ici).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || '🥪 Sandwichs du jour', {
    body: d.body || 'Pense à commander ton sandwich : la commande part avant 10 h.',
    icon: 'icon-192.png', badge: 'icon-192.png', tag: 'sandwichs-rappel', renotify: true,
    data: { url: d.url || self.registration.scope },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
