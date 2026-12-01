// Service worker: permite usar CHESSE sin conexión.
// Código (html/js/css): primero red y, si falla, caché (así ves los cambios al instante).
// Datos pesados (motor, puzzles, piezas): primero caché.
const VERSION = 'chesse-v1';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/board.js', 'js/engine.js', 'js/bot.js', 'js/store.js', 'js/analysis.js',
  'js/teacher.js', 'js/puzzles.js', 'js/glicko2.js', 'js/openings.js', 'js/themes.js', 'js/notation.js',
  'js/views/play.js', 'js/views/analysis.js', 'js/views/puzzles.js', 'js/views/games.js', 'js/views/settings.js',
  'vendor/chessjs/chess.js', 'vendor/stockfish/stockfish-19-lite-single.js', 'vendor/stockfish/stockfish-19-lite-single.wasm',
  'data/puzzles.txt', 'data/openings.json',
  'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
  ...['K', 'Q', 'R', 'B', 'N', 'P'].flatMap((p) => [`assets/pieces/w${p}.svg`, `assets/pieces/b${p}.svg`]),
];
const HEAVY = /\.(wasm|txt|json|svg|png)$|stockfish/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
  if (HEAVY.test(url.pathname) && !url.pathname.endsWith('manifest.webmanifest')) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetchAndCache(req)));
  } else {
    e.respondWith(fetchAndCache(req).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))));
  }
});

async function fetchAndCache(req) {
  const res = await fetch(req);
  if (res.ok) {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(req, copy));
  }
  return res;
}
