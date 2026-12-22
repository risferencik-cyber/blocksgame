/* Kapesní Arkáda – service worker: offline chod appky (network-first, fallback z cache). */
'use strict';

const CACHE = 'kapesni-arkada-v2';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/core.js',
  'js/pixel-art.js',
  'js/catalog.js',
  'js/games/snake.js',
  'js/games/blocks.js',
  'js/games/flappy.js',
  'js/games/maze.js',
  'js/games/raycast.js',
  'js/games/platformer.js',
  'js/games/dash.js',
  'js/games/pexeso.js',
  'js/games/merge.js',
  'js/games/space.js',
  'js/games/pong.js',
  'js/games/tictactoe.js',
  'js/games/reaction.js',
  'js/app.js',
  'assets/fonts/press-start-2p-latin.woff2',
  'assets/fonts/press-start-2p-latin-ext.woff2',
  'assets/fonts/pixelify-sans-latin.woff2',
  'assets/fonts/pixelify-sans-latin-ext.woff2',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  // Navigace: zkus síť, při výpadku index.html z cache (offline start z plochy).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // Ostatní soubory: nejdřív čerstvá verze ze sítě, jinak uložená kopie.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
