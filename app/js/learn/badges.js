// Medallas: se calculan a partir de los datos reales (curso, puzzles,
// partidas, escalera, repertorio) y se guardan con la fecha en que se ganan.
import { getLearn, saveLearn, goalStreak } from './progress.js';
import { UNITS } from './course.js';
import { getState as puzzleState } from '../puzzles.js';
import { listGames, store } from '../store.js';
import { getLadder, BOTS } from '../ladder.js';
import { REPERTOIRE } from './content/aperturas.js';

export const BADGES = [
  { id: 'primera-leccion', icon: 'cap', name: 'Primer paso', desc: 'Aprueba tu primera lección.', test: (c) => c.lessonsPassed >= 1 },
  ...UNITS.map((u) => ({ id: 'unidad-' + u.id, icon: u.icon, name: u.title, desc: `Supera la unidad "${u.title}".`, test: (c) => !!c.learn.units[u.id]?.passed })),
  { id: 'estrellas-10', icon: 'star', name: 'Perfeccionista', desc: '10 lecciones con 3 estrellas.', test: (c) => c.threeStars >= 10 },
  { id: 'racha-3', icon: 'flame', name: 'Constancia', desc: 'Cumple el objetivo diario 3 días seguidos.', test: (c) => c.streak >= 3 },
  { id: 'racha-7', icon: 'flame', name: 'Una semana entera', desc: 'Cumple el objetivo diario 7 días seguidos.', test: (c) => c.streak >= 7 },
  { id: 'puzzles-50', icon: 'puzzle', name: 'Cazador de tácticas', desc: 'Resuelve 50 puzzles.', test: (c) => c.puzzlesSolved >= 50 },
  { id: 'rating-1200', icon: 'zap', name: 'Ojo táctico', desc: 'Llega a 1200 de rating de puzzles.', test: (c) => c.puzzleRating >= 1200 && c.puzzleRd < 110 },
  { id: 'primer-mate', icon: 'target', name: 'Jaque mate', desc: 'Gana una partida dando jaque mate.', test: (c) => c.mateWins >= 1 },
  { id: 'escalera-3', icon: 'trophy', name: 'Escalador', desc: 'Vence a 3 rivales de la escalera.', test: (c) => c.botsBeaten >= 3 },
  { id: 'queso', icon: 'trophy', name: 'Rey del queso', desc: 'Vence al Gran Maestro Queso.', test: (c) => !!c.ladder.beaten.queso },
  { id: 'repertorio', icon: 'book', name: 'Repertorio completo', desc: 'Aprende todas las líneas de la Escocesa y la Caro-Kann.', test: (c) => c.linesLearned >= c.linesTotal },
  { id: 'precision-80', icon: 'check', name: 'Precisión', desc: 'Juega una partida analizada (de 15 jugadas o más) con un 80 % de precisión.', test: (c) => c.bestAccuracy >= 80 },
  { id: 'coordenadas-20', icon: 'target', name: 'Visión del tablero', desc: 'Acierta 20 casillas en el minijuego de coordenadas.', test: (c) => (c.learn.coordsBest || 0) >= 20 },
];

/** Datos para medallas y panel de progreso. */
export async function progressContext() {
  const learn = await getLearn();
  const [pz, games, ladder, reps] = await Promise.all([puzzleState(), listGames(), getLadder(), store.get('openings:state')]);
  const lessons = Object.values(learn.lessons);
  const mine = games.filter((g) => g.userColor);
  const won = (g) => (g.result === '1-0' && g.userColor === 'w') || (g.result === '0-1' && g.userColor === 'b');
  // solo partidas de verdad (al menos 15 jugadas por bando) cuentan para la precisión
  const accs = mine.filter((g) => g.moves.length >= 30 && g.analysis?.accuracy?.[g.userColor] != null).map((g) => g.analysis.accuracy[g.userColor]);
  const linesTotal = Object.values(REPERTOIRE).reduce((a, r) => a + r.lines.length, 0);
  return {
    learn, ladder, games: mine,
    lessonsPassed: lessons.filter((l) => l.passedAt).length,
    threeStars: lessons.filter((l) => l.stars >= 3).length,
    streak: goalStreak(learn),
    puzzlesSolved: learn.puzzlesSolved || 0,
    puzzleRating: Math.round(pz.rating), puzzleRd: pz.rd, puzzleHistory: pz.history,
    mateWins: mine.filter((g) => won(g) && g.termination === 'jaque mate').length,
    record: { w: mine.filter(won).length, d: mine.filter((g) => g.result === '1/2-1/2').length, l: mine.filter((g) => !won(g) && g.result !== '1/2-1/2' && g.result !== '*').length },
    botsBeaten: BOTS.filter((b) => ladder.beaten[b.id]).length,
    linesLearned: Object.values(reps?.lines || {}).filter((v) => v.learned).length, linesTotal,
    accuracies: accs, bestAccuracy: accs.length ? Math.max(...accs) : 0,
  };
}

/** Comprueba medallas nuevas; devuelve las recién ganadas. */
// Las comprobaciones van en fila: si dos pantallas comprueban a la vez, la
// segunda ya ve la medalla guardada por la primera y no la avisa otra vez.
let queue = Promise.resolve();
const shown = new Set();
export function checkBadges(ctx) {
  const run = queue.then(() => checkNow(ctx));
  queue = run.catch(() => []);
  return run;
}

async function checkNow(ctx) {
  ctx = ctx || await progressContext();
  const fresh = [];
  for (const b of BADGES) {
    if (!ctx.learn.badges[b.id] && b.test(ctx)) { ctx.learn.badges[b.id] = Date.now(); fresh.push(b); }
  }
  if (fresh.length) await saveLearn();
  return fresh;
}

/** Aviso flotante por cada medalla nueva. */
export function toastBadges(list) {
  list.filter((b) => !shown.has(b.id) && shown.add(b.id)).forEach((b, i) => setTimeout(() => {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = `Nueva medalla: ${b.name}`;
    document.body.append(t);
    setTimeout(() => t.classList.add('out'), 3500);
    setTimeout(() => t.remove(), 3900);
  }, i * 1200));
}
