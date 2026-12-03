// Banco de pruebas del ojo táctico: compara los motivos que detecta el anotador
// (js/tactics.js) con los temas de los puzzles de Lichess.
//   const { bench } = await import('./js/dev/bench.js'); await bench({ n: 3000 })
// Devuelve, por tema, aciertos (tp), falsos positivos (fp), omisiones (fn),
// precisión y cobertura, y el total (micro): coincidencia = F1.
import { loadPuzzles } from '../puzzles.js';
import { puzzleThemes } from '../tactics.js';

export const BENCH_THEMES = ['fork', 'pin', 'skewer', 'discoveredAttack', 'discoveredCheck', 'doubleCheck', 'deflection', 'attraction',
  'capturingDefender', 'intermezzo', 'xRayAttack', 'sacrifice', 'trappedPiece', 'hangingPiece', 'quietMove', 'backRankMate',
  'smotheredMate', 'mate', 'promotion', 'advancedPawn'];

export async function bench({ n = 3000, seed = 1, themes = BENCH_THEMES, examples = 0 } = {}) {
  const db = await loadPuzzles();
  // muestra fija (pseudoaleatoria) para comparar cambios
  let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const list = [...db.list].sort(() => rnd() - 0.5).slice(0, n);
  const stats = Object.fromEntries(themes.map((t) => [t, { tp: 0, fp: 0, fn: 0, fpEx: [], fnEx: [] }]));
  const t0 = performance.now();
  let errors = 0;
  for (const p of list) {
    let got;
    try { got = puzzleThemes(p).themes; } catch (e) { errors++; continue; }
    const want = new Set(p.themes);
    for (const t of themes) {
      const s = stats[t], g = got.has(t), w = want.has(t);
      if (g && w) s.tp++;
      else if (g) { s.fp++; if (s.fpEx.length < examples) s.fpEx.push(p.id); }
      else if (w) { s.fn++; if (s.fnEx.length < examples) s.fnEx.push(p.id); }
    }
  }
  const rows = themes.map((t) => {
    const s = stats[t];
    const prec = s.tp / (s.tp + s.fp || 1), rec = s.tp / (s.tp + s.fn || 1);
    return { theme: t, tp: s.tp, fp: s.fp, fn: s.fn, prec: +prec.toFixed(2), rec: +rec.toFixed(2), f1: +(2 * prec * rec / (prec + rec || 1)).toFixed(2), fpEx: s.fpEx, fnEx: s.fnEx };
  });
  const tot = rows.reduce((a, r) => ({ tp: a.tp + r.tp, fp: a.fp + r.fp, fn: a.fn + r.fn }), { tp: 0, fp: 0, fn: 0 });
  const prec = tot.tp / (tot.tp + tot.fp), rec = tot.tp / (tot.tp + tot.fn);
  return { n: list.length, errors, ms: Math.round(performance.now() - t0), precision: +prec.toFixed(3), recall: +rec.toFixed(3), f1: +(2 * prec * rec / (prec + rec)).toFixed(3), rows };
}
