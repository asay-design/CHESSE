// Registro del curso: unidades en orden. Cada unidad:
// { id, title, desc, icon, lessons:[{id,title,desc,steps,test}], examSize, examPass,
//   examPuzzles?: {themes, max, count} }  (lecciones: puzzles?, practiceTheme?)
import { PIEZAS, REGLAS } from './content/fundamentos.js';
import { TACTICA, MATES } from './content/tactica.js';
import { APERTURAS, APERTURAS2 } from './content/aperturas.js';
import { TACTICA2, ESTRATEGIA, FINALES2 } from './content/intermedio.js';
import { FINALES } from './content/finales.js';
import { TACTICA3, ESTRATEGIA2, FINALES3 } from './content/avanzado.js';
import { CURSO_ESCOCESA, CURSO_CARO, CURSO_DAMA, CURSO_ALIEN } from './content/cursos-aperturas.js';
import { Chess, tryMove } from '../util.js';
import { loadPuzzles } from '../puzzles.js';

export const UNITS = [PIEZAS, REGLAS, TACTICA, MATES, APERTURAS, FINALES, TACTICA2, ESTRATEGIA, APERTURAS2, FINALES2, TACTICA3, ESTRATEGIA2, FINALES3, CURSO_ESCOCESA, CURSO_CARO, CURSO_DAMA, CURSO_ALIEN];
PIEZAS.band = 'Nivel inicial · hasta 800';

// ---------------------------------------------------------------- solo se pregunta lo explicado
// Una pregunta de repertorio («¿qué juegas aquí?») solo vale si esa posición y
// esa jugada ya se han enseñado: en la propia lección o en una anterior de la
// misma unidad (dentro de una unidad las lecciones se abren en orden).
export const posKey = (fen, uci) => fen.split(' ').slice(0, 4).join(' ') + '|' + uci;
export function taughtKeys(steps) {
  const out = new Set();
  for (const s of steps) if (s.type === 'move' && s.repertoire && s.fen && s.moves?.[0]) out.add(posKey(s.fen, s.moves[0]));
  return out;
}
const MIN_REP_QUESTIONS = 4;
for (const u of UNITS) {
  const known = new Set();
  for (const l of u.lessons) {
    const own = taughtKeys(l.steps);
    for (const k of own) known.add(k);
    const ok = (q) => !(q.type === 'move' && q.repertoire) || [q.moves[0], ...(q.alts || [])].some((m) => known.has(posKey(q.fen, m)));
    const dropped = l.test.filter((q) => !ok(q)).length;
    l.test = l.test.filter(ok);
    // si el filtro deja pocas preguntas de repertorio, se completan con posiciones de esta lección
    const have = new Set(l.test.filter((q) => q.type === 'move' && q.repertoire).map((q) => posKey(q.fen, q.moves[0])));
    if (dropped && have.size < MIN_REP_QUESTIONS) {
      for (const s of l.steps) {
        if (have.size >= MIN_REP_QUESTIONS * 2) break;
        if (s.type !== 'move' || !s.repertoire || have.has(posKey(s.fen, s.moves[0]))) continue;
        if (+s.fen.split(' ')[5] < 3) continue; // las primeras jugadas no tienen gracia
        have.add(posKey(s.fen, s.moves[0]));
        l.test.push({ type: 'move', fen: s.fen, orientation: s.orientation, moves: [s.moves[0]], mateOk: false, repertoire: true, text: '¿Qué juegas aquí según tu repertorio?', explain: s.success, success: s.success });
      }
    }
  }
}
TACTICA2.band = 'Nivel intermedio · 800-1300';
TACTICA3.band = 'Nivel avanzado · 1300-1600';

/** Convierte un puzzle de Lichess en un paso 'move' (el primer movimiento es del rival). */
export function puzzleToStep(p) {
  const c = new Chess(p.fen);
  const m = tryMove(c, p.moves[0]);
  const side = c.turn() === 'w' ? 'blancas' : 'negras';
  return {
    type: 'move', fen: c.fen(), last: { from: m.from, to: m.to }, moves: p.moves.slice(1), puzzleId: p.id,
    text: `Puzzle real (${p.rating}). Juegan las **${side}**: encuentra la mejor jugada.`,
  };
}

/** Puzzles de la base por tema y nivel, convertidos en preguntas. */
export async function puzzleQuestions({ themes, min = 0, max = 1100, count = 2, maxMoves = 4 } = {}) {
  if (!count) return [];
  const db = await loadPuzzles();
  const pool = db.list.filter((p) => p.rating >= min && p.rating <= max && p.moves.length <= maxMoves && themes.some((t) => p.themes.includes(t)));
  return shuffle(pool).slice(0, count).map(puzzleToStep);
}

/** Sustituye los pasos { type:'puzzle', themes, min, max } por puzzles reales. */
export async function resolveSteps(list) {
  const out = [];
  for (const s of list) {
    if (s.type !== 'puzzle') { out.push(s); continue; }
    const [q] = await puzzleQuestions({ themes: s.themes, min: s.min || 0, max: s.max || 1400, count: 1, maxMoves: s.maxMoves || 6 });
    if (q) out.push({ ...q, text: (s.text ? s.text + '\n\n' : '') + q.text, hint: s.hint, _lesson: s._lesson });
  }
  return out;
}

export function allLessons() {
  return UNITS.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u })));
}

export function findLesson(id) { return allLessons().find((l) => l.id === id) || null; }
export function findUnit(id) { return UNITS.find((u) => u.id === id) || null; }

export function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Desbloqueos: unidad abierta si la anterior está superada; lección si la anterior está aprobada. */
export function computeStatus(state) {
  const out = { units: {}, lessons: {}, next: null, total: 0, done: 0 };
  let unitOpen = true;
  for (const u of UNITS) {
    const us = state.units[u.id] || {};
    let prevPassed = true;
    let passedCount = 0;
    const uOpen = unitOpen || !!u.alwaysOpen; // los cursos de apertura están siempre abiertos
    for (const l of u.lessons) {
      const ls = state.lessons[l.id] || {};
      const passed = !!ls.passedAt;
      const open = uOpen && prevPassed;
      out.lessons[l.id] = { open, passed, stars: ls.stars || 0, review: ls.review, testedOut: ls.testedOut };
      if (open && !passed && !out.next) out.next = { kind: 'lesson', id: l.id, title: l.title };
      if (passed) passedCount++;
      prevPassed = passed;
      out.total++;
      if (passed) out.done++;
    }
    const examOpen = uOpen && passedCount === u.lessons.length;
    out.units[u.id] = { open: uOpen, passed: !!us.passed, examOpen, examBest: us.examBest || 0, progress: passedCount / u.lessons.length, testedOut: us.testedOut };
    if (examOpen && !us.passed && !out.next) out.next = { kind: 'exam', id: u.id, title: `Examen: ${u.title}` };
    unitOpen = unitOpen && (!!us.passed || !!u.parallel);
  }
  return out;
}
