/* Tietotuokio service worker – välimuistin nimi vaihtuu version mukana.
 * Verkko ensin: netissä haetaan aina uusin versio (myös kuukauden Ajankohtaista),
 * ilman nettiä käytetään välimuistia. file://-käytössä tätä ei rekisteröidä. */
const CACHE = 'tietotuokio-v0.6.0';
const ASSETS = [
  './',
  './index.html',
  './editori.html',
  './manifest.webmanifest',
  './css/tyyli.css',
  './js/config.js',
  './js/tallennus.js',
  './js/asetukset.js',
  './js/peli.js',
  './js/editori.js',
  './data/kysymykset.json',
  './data/ajankohtaista.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('tietotuokio-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
