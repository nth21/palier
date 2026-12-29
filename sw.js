// Changer VERSION à chaque publication pour que les téléphones reçoivent la mise à jour.
const VERSION = 'palier-12';
const FILES = ['./', 'style.css', 'app.js', 'logic.js', 'data.js', 'body.js', 'instrument.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/mons-192.png', 'icons/mons-512.png', 'icons/mons-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('palier-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
