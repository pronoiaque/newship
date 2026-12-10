/* Service worker NewShip : jeu jouable hors ligne après une première visite.
 * Stratégie : réseau d'abord pour la page (mises à jour), cache d'abord pour les ressources
 * fingerprintées de Vite, cache puis revalidation pour les modèles, textures et décodeurs. */
const CACHE = 'newship-v2';
/** Fichiers de Vite avec empreinte dans le nom : immuables, cache d'abord. */
const IMMUABLE = /-[A-Za-z0-9_-]{8,}\.(js|css|wasm)$/;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['./', './index.html', './favicon.svg', './manifest.webmanifest'])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const copie = r.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copie));
          return r;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }
  const reseau = () =>
    fetch(req).then((r) => {
      if (r.ok) {
        const copie = r.clone();
        caches.open(CACHE).then((c) => c.put(req, copie));
      }
      return r;
    });
  if (IMMUABLE.test(new URL(req.url).pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || reseau()));
    return;
  }
  // Modèles, textures, décodeurs (noms stables) : servis depuis le cache s'il y est, et
  // revalidés en arrière-plan pour la visite suivante.
  e.respondWith(
    caches.match(req).then((hit) => {
      const frais = reseau().catch(() => hit);
      return hit || frais;
    }),
  );
});
