// Bot de dificultad variable. Niveles bajos: Stockfish con MultiPV y elección
// "humana" ponderada por pérdida; niveles altos: UCI_LimitStrength/UCI_Elo.
import { Chess, evalToCp } from './util.js';

export const LEVELS = [
  { elo: 400, label: 'Principiante', depth: 3, multipv: 8, temp: 260, blunder: 0.14 },
  { elo: 600, label: 'Novato', depth: 4, multipv: 8, temp: 190, blunder: 0.08 },
  { elo: 800, label: 'Aficionado', depth: 5, multipv: 7, temp: 140, blunder: 0.05 },
  { elo: 1000, label: 'Club bajo', depth: 6, multipv: 6, temp: 100, blunder: 0.03 },
  { elo: 1200, label: 'Club', depth: 7, multipv: 5, temp: 70, blunder: 0.015 },
  { elo: 1400, label: 'Club fuerte', uciElo: 1400, movetime: 400 },
  { elo: 1600, label: 'Intermedio', uciElo: 1600, movetime: 500 },
  { elo: 1800, label: 'Avanzado', uciElo: 1800, movetime: 600 },
  { elo: 2000, label: 'Experto', uciElo: 2000, movetime: 700 },
  { elo: 2200, label: 'Candidato a maestro', uciElo: 2200, movetime: 800 },
  { elo: 2500, label: 'Gran maestro', uciElo: 2500, movetime: 1000 },
  { elo: 3000, label: 'Máximo', movetime: 1500 },
];

export function levelInfo(i) { return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, i))]; }

/** Elige la jugada del bot. Devuelve un UCI o null. */
/** Sesgo (en centipeones) de un estilo de juego hacia una jugada. */
export function styleBias(style, m, chess) {
  if (!style || style === 'libre') return 0;
  let b = 0;
  const check = /\+|#/.test(m.san);
  if (style === 'agresivo') { if (m.captured) b += 30; if (check) b += 45; if (m.piece === 'q') b += 10; }
  if (style === 'solido') {
    if (/O-O/.test(m.san)) b += 60;
    if ((m.piece === 'n' || m.piece === 'b') && (m.from[1] === '1' || m.from[1] === '8')) b += 25;
    if (m.piece === 'q' && chess.history().length < 16) b -= 40;
    if (m.piece === 'p' && 'fgh'.includes(m.from[0])) b -= 15;
  }
  if (style === 'peones') { if (m.piece === 'p') b += 35; if (m.promotion) b += 80; }
  return b;
}

export async function botMove(engine, fen, levelIndex, token, style = 'libre') {
  const L = levelInfo(levelIndex);
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0].lan || legal[0].from + legal[0].to + (legal[0].promotion || '');

  if (L.multipv) {
    if (Math.random() < L.blunder) {
      // "despiste": jugada aleatoria, pero prefiere no regalar la dama
      const safe = legal.filter((m) => m.piece !== 'q');
      const pool = safe.length ? safe : legal;
      const m = pool[Math.floor(Math.random() * pool.length)];
      return m.from + m.to + (m.promotion || '');
    }
    const res = await engine.analyse(fen, { depth: L.depth, multipv: L.multipv, token });
    if (!res || !res.lines.length) return res?.bestmove || null;
    const best = evalToCp(res.lines[0]);
    const weights = res.lines.map((l) => {
      const mv = new Chess(fen).move({ from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4), promotion: l.pv[0][4] });
      return Math.exp(-(best - evalToCp(l) - styleBias(style, mv, chess)) / L.temp);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < res.lines.length; i++) {
      r -= weights[i];
      if (r <= 0) return res.lines[i].pv[0];
    }
    return res.lines[0].pv[0];
  }

  const options = L.uciElo
    ? { UCI_LimitStrength: 'true', UCI_Elo: L.uciElo }
    : { UCI_LimitStrength: 'false' };
  const res = await engine.analyse(fen, { movetime: L.movetime, multipv: 1, options, token });
  return res?.bestmove || null;
}

