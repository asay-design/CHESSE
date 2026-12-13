// Service worker: permite usar CHESSE sin conexión.
// Código (html/js/css): primero red y, si falla, caché (así ves los cambios al instante).
// Datos pesados (motor, puzzles, piezas): primero caché.
const VERSION = 'chesse-v31';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/board.js', 'js/engine.js', 'js/bot.js', 'js/book.js', 'js/insights.js', 'js/material.js', 'js/explore.js', 'js/optree.js', 'js/tactics.js', 'js/combo.js', 'js/sync.js', 'js/online.js', 'js/theme.js', 'js/store.js', 'js/analysis.js',
  'js/teacher.js', 'js/puzzles.js', 'js/glicko2.js', 'js/openings.js', 'js/themes.js', 'js/notation.js',
  'js/icons.js', 'js/coach.js', 'js/ladder.js', 'js/learn/progress.js', 'js/learn/player.js', 'js/learn/course.js',
  'js/learn/content/fundamentos.js', 'js/learn/content/tactica.js', 'js/learn/content/aperturas.js', 'js/learn/content/finales.js', 'js/learn/content/intermedio.js', 'js/learn/content/avanzado.js', 'js/learn/content/lineas.js', 'js/learn/content/cursos-aperturas.js', 'js/learn/content/ramas.js', 'js/learn/content/gambitos.js', 'js/learn/badges.js', 'js/learn/plan.js', 'js/views/progress.js', 'js/views/coords.js', 'js/views/visual.js', 'js/views/openings.js', 'js/views/tree.js', 'js/views/calc.js', 'js/probe.js', 'js/views/planpick.js', 'js/plans.js', 'js/claude.js', 'js/mayhem.js', 'js/views/mayhem.js', 'js/rival.js', 'js/evalterms.js', 'js/views/learn.js', 'js/views/play.js', 'js/views/analysis.js', 'js/views/puzzles.js', 'js/views/games.js', 'js/views/settings.js',
  'vendor/chessjs/chess.js', 'vendor/stockfish/stockfish-19-lite-single.js', 'vendor/stockfish/stockfish-19-lite-single.wasm',
  'vendor/stockfish/stockfish-19-lite.js', 'vendor/stockfish/stockfish-19-lite.wasm',
  'data/puzzles.txt', 'data/puzzles-aperturas.txt', 'data/openings.json', 'data/popularidad.json',
  'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable.png',
  ...['K', 'Q', 'R', 'B', 'N', 'P'].flatMap((p) => [`assets/pieces/w${p}.svg`, `assets/pieces/b${p}.svg`, `assets/pieces/staunty/w${p}.svg`, `assets/pieces/staunty/b${p}.svg`]),
];
const HEAVY = /\.(wasm|txt|json|svg|png)$|stockfish/;

self.addEventListener('install', (e) => {
  // cache: 'reload' evita copias viejas de la caché HTTP al actualizar
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) return; // motor nativo de serve.py
  if (HEAVY.test(url.pathname) && !url.pathname.endsWith('manifest.webmanifest')) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetchAndCache(req)).then(isolate));
  } else {
    e.respondWith(fetchAndCache(req).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))).then(isolate));
  }
});

// Añade COOP/COEP a todas las respuestas: así la página queda "aislada" aunque
// el servidor (p. ej. GitHub Pages) no envíe esas cabeceras, y Stockfish puede
// usar varios hilos (SharedArrayBuffer).
function isolate(res) {
  if (!res || res.status === 0 || res.type === 'opaque') return res;
  const headers = new Headers(res.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function fetchAndCache(req) {
  // 'no-cache' = revalida siempre con el servidor (GitHub Pages pide guardar 10 min)
  let res;
  try { res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }); } catch (e) { throw e; }
  if (res.ok) {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(req, copy));
  }
  return res;
}
