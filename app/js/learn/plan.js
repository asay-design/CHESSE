// Plan personalizado: mira los errores de tus últimas partidas analizadas y
// recomienda las lecciones del curso que los trabajan.
import { listGames } from '../store.js';
import { TAG_LESSON } from '../teacher.js';
import { findLesson } from './course.js';

const WHY = {
  hanging: 'dejaste piezas sin defensa',
  missedPunish: 'no castigaste errores del rival',
  missedWin: 'se te escapó material',
  forkAgainst: 'te hicieron ataques dobles',
  missedFork: 'no viste ataques dobles',
  missedMate: 'se te escaparon mates',
  allowedMate: 'permitiste mates',
  earlyQueen: 'sacaste la dama muy pronto',
  kingMoved: 'moviste el rey en la apertura',
  samePiece: 'moviste la misma pieza dos veces en la apertura',
  fPawn: 'debilitaste tu rey con el peón f',
  positional: 'hiciste jugadas imprecisas sin táctica',
};

/** { games, items: [{ lesson, title, n, why }] } */
export async function personalPlan(maxGames = 10) {
  const games = (await listGames()).filter((g) => g.userColor && g.analysis?.moves).slice(0, maxGames);
  const by = {};
  for (const g of games) {
    for (const m of g.analysis.moves) {
      if (m.color !== g.userColor) continue;
      for (const t of m.tags || []) {
        const lesson = TAG_LESSON[t];
        if (!lesson || !findLesson(lesson)) continue;
        const e = (by[lesson] ||= { lesson, n: 0, tags: {} });
        e.n++;
        e.tags[t] = (e.tags[t] || 0) + 1;
      }
    }
  }
  const items = Object.values(by).sort((a, b) => b.n - a.n).slice(0, 3).map((e) => {
    const [tag, n] = Object.entries(e.tags).sort((a, b) => b[1] - a[1])[0];
    return { lesson: e.lesson, title: findLesson(e.lesson).title, n: e.n, why: `${WHY[tag] || 'errores de este tipo'} (${n} ${n === 1 ? 'vez' : 'veces'})` };
  });
  return { games: games.length, items };
}
