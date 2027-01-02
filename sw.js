const CACHE_NAME = 'ultimate-arcade-v1.85';

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css?v=1.85',
  './js/main.js?v=1.85',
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
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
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

// Strategia Network-First: scarica sempre la versione più recente quando online
// così HTML, CSS e moduli JS sono sempre sincronizzati; usa la cache solo se offline.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const h = url.hostname;
  const isFirebaseApi =
    h === 'firestore.googleapis.com' || h.endsWith('.firestore.googleapis.com') ||
    h === 'identitytoolkit.googleapis.com' || h.endsWith('.identitytoolkit.googleapis.com') ||
    h === 'securetoken.googleapis.com' || h.endsWith('.securetoken.googleapis.com');
  if (!url.protocol.startsWith('http') || url.pathname === '/sw.js' || isFirebaseApi) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match(event.request, { ignoreSearch: true }))
      )
  );
});
