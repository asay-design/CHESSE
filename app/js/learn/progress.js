// Progreso del alumno: estrellas por lección, exámenes de unidad, repasos
// espaciados, XP y actividad diaria. Se guarda en IndexedDB ('learn:state').
import { store } from '../store.js';

const KEY = 'learn:state';
const DAY = 86400000;
export const REVIEW_DAYS = [3, 7, 30];

const DEFAULT = () => ({
  lessons: {},   // id -> { stars, best, passedAt, review: { stage, due } | null, testedOut }
  units: {},     // id -> { examBest, passed, testedOut }
  xp: 0,
  placementDone: false,
  daily: {},     // 'YYYY-MM-DD' -> { lessons, puzzles, games, xp }
  badges: {},    // id -> fecha
});

let state = null;
export async function getLearn() {
  if (!state) {
    state = { ...DEFAULT(), ...((await store.get(KEY)) || {}) };
    if (!state.migratedOpenings) {
      // versiones anteriores convalidaban la unidad de aperturas en la prueba de nivel
      const ids = ['principios', 'escocesa', 'escocesa-2', 'caro', 'caro-2'];
      for (const id of ids) if (state.lessons[id]?.testedOut) delete state.lessons[id];
      if (state.units.aperturas?.testedOut) delete state.units.aperturas;
      state.migratedOpenings = true;
      await store.set(KEY, state);
    }
  }
  return state;
}
export async function saveLearn() { await store.set(KEY, state); }

export function today(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Suma actividad del día (lecciones, puzzles, partidas) y XP. */
export async function addActivity(kind, xp = 0) {
  const s = await getLearn();
  const d = (s.daily[today()] ||= { lessons: 0, puzzles: 0, games: 0, xp: 0 });
  if (kind) d[kind] = (d[kind] || 0) + 1;
  d.xp += xp;
  s.xp += xp;
  await saveLearn();
}

export function starsFor(score, total) {
  const f = score / total;
  if (f >= 0.999) return 3;
  if (f >= 0.8) return 2;
  if (f >= 0.7) return 1;
  return 0;
}

export async function recordLesson(id, score, total) {
  const s = await getLearn();
  const stars = starsFor(score, total);
  const L = (s.lessons[id] ||= { stars: 0, best: 0, passedAt: null, review: null });
  const firstPass = stars > 0 && !L.passedAt;
  L.best = Math.max(L.best, score / total);
  L.stars = Math.max(L.stars, stars);
  if (stars > 0 && !L.passedAt) {
    L.passedAt = Date.now();
    L.review = { stage: 0, due: Date.now() + REVIEW_DAYS[0] * DAY };
  }
  await saveLearn();
  const xp = stars > 0 ? (firstPass ? 20 : 5) + stars * 5 : 2;
  await addActivity(stars > 0 ? 'lessons' : null, xp);
  return { stars, firstPass, xp };
}

export async function recordExam(unitId, score, total, passMark) {
  const s = await getLearn();
  const U = (s.units[unitId] ||= { examBest: 0, passed: false });
  const passed = score >= passMark;
  const first = passed && !U.passed;
  U.examBest = Math.max(U.examBest, score / total);
  if (passed) U.passed = true;
  await saveLearn();
  const xp = passed ? (first ? 60 : 10) : 3;
  await addActivity(null, xp);
  return { passed, first, xp };
}

/** Resultado de un repaso de una lección: ok=true sube de etapa. */
export async function recordReview(id, ok) {
  const s = await getLearn();
  const L = s.lessons[id];
  if (!L?.review) return;
  if (ok) {
    L.review.stage++;
    L.review = L.review.stage >= REVIEW_DAYS.length ? null : { stage: L.review.stage, due: Date.now() + REVIEW_DAYS[L.review.stage] * DAY };
  } else {
    L.review = { stage: L.review.stage, due: Date.now() + DAY, weak: true };
  }
  await saveLearn();
}

export async function dueLessonReviews() {
  const s = await getLearn();
  const now = Date.now();
  return Object.entries(s.lessons).filter(([, L]) => L.review && L.review.due <= now).map(([id]) => id);
}

/** Marca una unidad como superada en la prueba de nivel. */
export async function testOutUnit(unit) {
  const s = await getLearn();
  for (const l of unit.lessons) {
    const L = (s.lessons[l.id] ||= { stars: 0, best: 0, passedAt: null, review: null });
    if (!L.passedAt) { L.passedAt = Date.now(); L.stars = Math.max(L.stars, 1); L.testedOut = true; }
  }
  s.units[unit.id] = { ...(s.units[unit.id] || {}), passed: true, testedOut: true, examBest: s.units[unit.id]?.examBest || 0 };
  await saveLearn();
}

export async function setPlacementDone() { const s = await getLearn(); s.placementDone = true; await saveLearn(); }

export async function awardBadge(id) {
  const s = await getLearn();
  if (s.badges[id]) return false;
  s.badges[id] = Date.now();
  await saveLearn();
  return true;
}

// ---------- objetivo diario y racha ----------
export const DAILY_GOAL = { lessons: 1, puzzles: 5, games: 1 };

export function dayDone(d) {
  return !!d && Object.entries(DAILY_GOAL).every(([k, n]) => (d[k] || 0) >= n);
}

/** Días seguidos cumpliendo el objetivo (si hoy aún no, cuenta hasta ayer). */
export function goalStreak(s) {
  let n = 0;
  let t = Date.now();
  if (!dayDone(s.daily[today(t)])) t -= 86400000;
  while (dayDone(s.daily[today(t)])) { n++; t -= 86400000; }
  return n;
}

/** Puzzle resuelto o fallado (cuenta para el objetivo diario). */
export async function addPuzzle(ok) {
  const s = await getLearn();
  if (ok) s.puzzlesSolved = (s.puzzlesSolved || 0) + 1;
  await addActivity('puzzles', ok ? 3 : 1);
}

export async function recordCoords(score) {
  const s = await getLearn();
  const best = s.coordsBest || 0;
  if (score > best) s.coordsBest = score;
  await addActivity(null, Math.min(10, score));
  return score > best;
}
