'use strict';
/* Corevia PWA: shell cache-first, beneficios.json network-first. */
const CACHE = 'corevia-v2-shell-4';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js',
  'assets/logo.svg', 'assets/icon.svg', 'assets/manifest.webmanifest',
  'assets/icon-192.png', 'assets/icon-512.png',
  'assets/destacado-github.png', 'assets/destacado-google.png', 'assets/destacado-jetbrains.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('beneficios.json')) {
    // Network-first: datos siempre frescos; caché solo como respaldo offline.
    e.respondWith(fetch(e.request)
      .then((res) => {
        const copia = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return res;
      })
      .catch(() => caches.match(e.request)));
    return;
  }
  // Network-first también para el shell: nunca UI obsoleta tras actualizar;
  // la caché solo respalda sin conexión.
  e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) {
        const copia = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })
      .then((hit) => hit || caches.match('index.html'))));
});
