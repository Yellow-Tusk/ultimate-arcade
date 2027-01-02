const CACHE_NAME = 'ultimate-arcade-v1.88';

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './offline.html',
  './style.css?v=1.88',
  './js/main.js?v=1.88',
  './js/vendor/confetti.min.js',
  './js/vendor/lucide.min.js',
  './manifest.json?v=29',
  './js/core/anim3d.js',
  './js/core/arcade-engine.js',
  './js/core/audio.js',
  './js/core/firebase.js',
  './js/core/icons.js',
  './js/core/loader.js',
  './js/core/modes.js',
  './js/core/state.js',
  './js/core/ui.js',
  './js/games/backgammon.js',
  './js/games/battleship.js',
  './js/games/blackjack.js',
  './js/games/breaker.js',
  './js/games/briscola.js',
  './js/games/checkers.js',
  './js/games/chess.js',
  './js/games/clon.js',
  './js/games/connect4.js',
  './js/games/crown.js',
  './js/games/domino.js',
  './js/games/dots.js',
  './js/games/game2048.js',
  './js/games/gomoku.js',
  './js/games/hexon.js',
  './js/games/lexis.js',
  './js/games/mancala.js',
  './js/games/mastermind.js',
  './js/games/matrixkiller.js',
  './js/games/memory.js',
  './js/games/mill.js',
  './js/games/mines.js',
  './js/games/othello.js',
  './js/games/quarto.js',
  './js/games/quoridor.js',
  './js/games/scopa.js',
  './js/games/spark.js',
  './js/games/sudoku.js',
  './js/games/tetrix.js',
  './js/games/trio.js',
  './js/games/tris.js',
  './js/games/uno.js',
  './js/games/viper.js',
  './js/games/yahtzee.js',
  './192.png',
  './512.png'
];

const NETWORK_TIMEOUT_MS = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS_TO_CACHE.map((url) =>
          fetch(new Request(url, { cache: 'reload' })).then((res) => {
            if (!res || !res.ok) throw new Error(`Cache install failed: ${url}`);
            return cache.put(url, res);
          })
        )
      )
    )
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'ENSURE_CACHE') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        ASSETS_TO_CACHE.map(async (url) => {
          const hit = await cache.match(url);
          if (hit) return;
          try {
            const res = await fetch(new Request(url, { cache: 'reload' }));
            if (res && res.ok) await cache.put(url, res);
          } catch (e) {}
        })
      );
    })());
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) return caches.delete(cacheName);
        })
      );
    }).then(() => self.clients.claim())
  );
});

async function getCachedFallback(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  const noSearch = await caches.match(request, { ignoreSearch: true });
  if (noSearch) return noSearch;
  if (request.mode === 'navigate') {
    return (
      (await caches.match('./index.html')) ||
      (await caches.match('./')) ||
      (await caches.match('./offline.html'))
    );
  }
  return undefined;
}

function fetchWithTimeout(request, timeoutMs = NETWORK_TIMEOUT_MS) {
  if (typeof AbortController === 'undefined') return fetch(request);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  return fetch(request, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

// Solo asset della stessa origine: online scarica sempre aggiornato (con timeout rapido),
// offline o su rete lenta/assente serve immediatamente dalla cache locale.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http') || url.origin !== self.location.origin || url.pathname === '/sw.js') {
    return;
  }

  event.respondWith((async () => {
    const isOffline = self.navigator && self.navigator.onLine === false;
    if (isOffline) {
      const cached = await getCachedFallback(event.request);
      if (cached) return cached;
    }

    try {
      const networkResponse = await fetchWithTimeout(event.request);
      if (networkResponse && networkResponse.status === 200) {
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseClone);
        }).catch(() => {});
      }
      return networkResponse;
    } catch (err) {
      const cached = await getCachedFallback(event.request);
      if (cached) return cached;
      return Response.error();
    }
  })());
});
