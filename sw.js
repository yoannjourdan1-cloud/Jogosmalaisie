const CACHE_NAME = 'voyage-2027-offline-v20';

// Installation : mise en cache immédiate de toutes les variantes de l'accueil
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      const urls = ['./', './index.html', './documents.html', './manifest.json'];
      for (const u of urls) {
        try {
          const resp = await fetch(u, { cache: 'reload' });
          if (resp.ok) await cache.put(u, resp);
        } catch (e) {}
      }
    })
  );
  self.skipWaiting();
});

// Activation : prise de contrôle immédiate de la page
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Interception réseau : priorité au cache en mode avion (ignore les paramètres d'URL)
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  // Taux de change : toujours réseau, jamais de taux périmé servi depuis le cache.
  if (/open\.er-api\.com|frankfurter\.app/.test(event.request.url)) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, copy.clone());
            cache.put('./index.html', copy.clone());
            cache.put('./', copy);
          });
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(event.request, { ignoreSearch: true })) ||
            (await cache.match('./index.html')) ||
            (await cache.match('./'))
          );
        })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(event.request)
        .then(response => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => new Response('', { status: 408 }));
    })
  );
});