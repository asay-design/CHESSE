// Datos y progreso de puzzles: carga, selección por rating/tema, Glicko-2,
// repaso espaciado (Leitner) y estadísticas por tema.
import { store } from './store.js';
import { glickoUpdate } from './glicko2.js';
import { addPuzzle } from './learn/progress.js';

let DB = null; // { themes:[], list:[{id,fen,moves,rating,themes:[]}] }

function parsePuzzles(text) {
  const lines = text.split('\n');
  const themes = lines[0].split('|')[1].split(',');
  const list = [];
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (!l) continue;
    const [id, fen, moves, rating, t, ch] = l.split('|');
    const p = { id, fen, moves: moves.split(' '), rating: +rating, themes: t ? t.split(',').map((x) => themes[+x]) : [] };
    if (ch) p.chapters = ch.split(',');
    list.push(p);
  }
  return { themes, list };
}

export async function loadPuzzles() {
  if (DB) return DB;
  const [main, op] = await Promise.all([
    fetch('data/puzzles.txt').then((r) => r.text()),
    fetch('data/puzzles-aperturas.txt').then((r) => (r.ok ? r.text() : null)).catch(() => null),
  ]);
  const { themes, list } = parsePuzzles(main);
  // puzzles de partidas de tu repertorio, por capítulo (no entran en los puzzles normales)
  const openings = op ? parsePuzzles(op).list : [];
  DB = { themes, list, openings, byId: new Map([...openings, ...list].map((p) => [p.id, p])) };
  return DB;
}

/** Puzzles de un capítulo del repertorio (o de varios), ordenados por rating. */
export async function openingPuzzles(chapterIds) {
  const db = await loadPuzzles();
  const want = new Set(chapterIds);
  return db.openings.filter((p) => p.chapters.some((c) => want.has(c)));
}

// ---------- estado del usuario ----------
const KEY = 'puz:state';
const DEFAULT = () => ({
  rating: 1500, rd: 350, vol: 0.06,
  history: [], // [{id, ok, r, date}] (últimos 300)
  seen: [], // ids recientes para no repetir
  themes: {}, // {theme: {ok, n}}
  srs: {}, // {key: {box, due, puzzle?}}
  rushBest: 0,
  streak: 0, lastDay: null,
});

let state = null;
export async function getState() {
  if (!state) state = { ...DEFAULT(), ...((await store.get(KEY)) || {}) };
  return state;
}
async function save() { await store.set(KEY, state); }

const SRS_DAYS = [1, 3, 7, 16, 35];
const DAY = 86400000;

/** Registra un intento. rated=false para repaso/contrarreloj. */
export async function recordAttempt(puzzle, ok, { rated = true, srsKey = null } = {}) {
  const s = await getState();
  const before = Math.round(s.rating);
  if (rated) {
    const r = glickoUpdate(s, puzzle.rating, 80, ok ? 1 : 0);
    Object.assign(s, r);
    for (const t of puzzle.themes) {
      const st = (s.themes[t] ||= { ok: 0, n: 0 });
      st.n++; if (ok) st.ok++;
    }
  }
  s.history.push({ id: puzzle.id, ok, r: Math.round(s.rating), date: Date.now(), rated });
  if (s.history.length > 300) s.history.splice(0, s.history.length - 300);
  s.seen.push(puzzle.id);
  if (s.seen.length > 4000) s.seen.splice(0, s.seen.length - 4000);

  // racha diaria
  const today = new Date().toDateString();
  if (s.lastDay !== today) {
    const yesterday = new Date(Date.now() - DAY).toDateString();
    s.streak = s.lastDay === yesterday ? s.streak + 1 : 1;
    s.lastDay = today;
  }

  // repaso espaciado
  const key = srsKey || puzzle.id;
  const item = s.srs[key];
  if (!ok) {
    s.srs[key] = { box: 0, due: Date.now() + DAY, puzzle: puzzle.custom ? puzzle : undefined, added: item?.added || Date.now() };
  } else if (item) {
    item.box++;
    if (item.box >= SRS_DAYS.length) delete s.srs[key];
    else item.due = Date.now() + SRS_DAYS[item.box] * DAY;
  }
  await save();
  addPuzzle(ok);
  return { before, after: Math.round(s.rating) };
}

/** Añade un puzzle propio (por ejemplo, un error de tu partida) al repaso. */
export async function addCustomToReview(p) {
  const s = await getState();
  if (s.srs[p.id]) return;
  s.srs[p.id] = { box: 0, due: Date.now(), puzzle: { ...p, custom: true }, added: Date.now() };
  await save();
}

export async function dueReviews() {
  const s = await getState();
  const now = Date.now();
  return Object.entries(s.srs).filter(([, v]) => v.due <= now).map(([k, v]) => ({ key: k, ...v }));
}

export async function reviewCount() {
  const s = await getState();
  return { due: (await dueReviews()).length, total: Object.keys(s.srs).length };
}

export async function resolveReview(item) {
  if (item.puzzle) return item.puzzle;
  const db = await loadPuzzles();
  return db.byId.get(item.key) || null;
}

/** Elige un puzzle cerca del rating objetivo, opcionalmente filtrado por tema. */
export async function pickPuzzle({ target, theme = null, exclude = null, pool: from = null } = {}) {
  const db = await loadPuzzles();
  const s = await getState();
  const seen = new Set(s.seen);
  if (exclude) for (const e of exclude) seen.add(e);
  const pool = from || (theme ? themeIndex(db, theme) : db.list);
  if (!pool.length) return null;
  for (const win of [60, 120, 250, 500, 3000]) {
    const lo = lowerBound(pool, target - win);
    const hi = lowerBound(pool, target + win);
    const cands = [];
    for (let i = lo; i < hi; i++) if (!seen.has(pool[i].id)) cands.push(pool[i]);
    if (cands.length) return cands[Math.floor(Math.random() * cands.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

const themeCache = new Map();
function themeIndex(db, theme) {
  if (!themeCache.has(theme)) themeCache.set(theme, db.list.filter((p) => p.themes.includes(theme)));
  return themeCache.get(theme);
}

export async function themeCounts() {
  const db = await loadPuzzles();
  const counts = {};
  for (const p of db.list) for (const t of p.themes) counts[t] = (counts[t] || 0) + 1;
  return counts;
}

function lowerBound(arr, rating) {
  let lo = 0, hi = arr.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid].rating < rating) lo = mid + 1; else hi = mid; }
  return lo;
}

export async function setRushBest(score) {
  const s = await getState();
  if (score > s.rushBest) { s.rushBest = score; await save(); return true; }
  return false;
}
