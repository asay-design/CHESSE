// Análisis post-partida: evalúa cada posición con Stockfish, clasifica las
// jugadas, calcula la precisión y pide al profesor local una explicación.
import { Chess, VALUES, winPct, evalToCp, tryMove, nonPawnMaterial } from './util.js';
import { explainMove, summarize } from './teacher.js';
import { identifyOpening } from './openings.js';

export const CLASSES = {
  brillante: { label: 'Brillante', sym: '!!' },
  unica: { label: 'Gran jugada', sym: '!' },
  mejor: { label: 'Mejor', icon: 'star' },
  excelente: { label: 'Excelente', icon: 'check' },
  buena: { label: 'Buena', icon: 'thumb' },
  teorica: { label: 'Teoría', icon: 'book' },
  imprecision: { label: 'Imprecisión', sym: '?!' },
  error: { label: 'Error', sym: '?' },
  grave: { label: 'Error grave', sym: '??' },
};

/** Reconstruye posiciones y jugadas (verbose) de una partida. */
export function replay(game) {
  const c = new Chess(game.startFen || undefined);
  const fens = [c.fen()];
  const moves = [];
  for (const u of game.moves) {
    const m = tryMove(c, u);
    if (!m) break;
    moves.push(m);
    fens.push(c.fen());
  }
  return { fens, moves };
}

function terminalEval(fen) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { mate: 0, matedSide: true, cp: null, pv: [] };
  if (c.isGameOver()) return { cp: 0, mate: null, pv: [] };
  return null;
}

/** Evaluación desde el punto de vista del bando que mueve en `fen`. */
function moverCp(ev) {
  if (ev.mate === 0) return -10000;
  return evalToCp(ev);
}

/**
 * Analiza una partida. onProgress(done, total). Devuelve el objeto de análisis.
 */
export async function analyseGame(engine, game, { depth = 14, onProgress, token } = {}) {
  const { fens, moves } = replay(game);
  const evals = [];
  for (let i = 0; i < fens.length; i++) {
    if (token?.cancelled) return null;
    const term = terminalEval(fens[i]);
    if (term) { evals.push({ ...term, second: null }); onProgress?.(i + 1, fens.length); continue; }
    const res = await engine.analyse(fens[i], { depth, multipv: 2, token });
    if (!res || res.cancelled) return null;
    const [l1, l2] = res.lines;
    evals.push({
      cp: l1?.cp ?? 0, mate: l1?.mate ?? null, pv: l1?.pv || (res.bestmove ? [res.bestmove] : []),
      second: l2 ? { cp: l2.cp, mate: l2.mate } : null,
    });
    onProgress?.(i + 1, fens.length);
  }
  return classify(game, fens, moves, evals);
}

export async function classify(game, fens, moves, evals) {
  const opening = await identifyOpening(moves.map((m) => m.san));
  const out = [];
  const hist = { w: [], b: [] };
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const mover = m.color;
    const before = evals[i];
    const afterRaw = evals[i + 1];
    // POV del que mueve
    const evBefore = { cp: before.cp, mate: before.mate === 0 ? null : before.mate };
    const evAfter = afterRaw.mate === 0
      ? { mate: 1, cp: null } // ha dado mate
      : { cp: afterRaw.cp == null ? null : -afterRaw.cp, mate: afterRaw.mate == null ? null : -afterRaw.mate };
    const wpBefore = winPct(moverCp(before));
    const wpAfter = afterRaw.mate === 0 ? 100 : winPct(-moverCp(afterRaw));
    const uci = m.from + m.to + (m.promotion || '');
    const isBest = before.pv?.[0] === uci;
    const loss = isBest ? 0 : Math.max(0, wpBefore - wpAfter);
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

    let cls;
    if (opening && i < opening.bookPlies) cls = 'teorica';
    else if (loss >= 20) cls = 'grave';
    else if (loss >= 12) cls = 'error';
    else if (loss >= 6) cls = 'imprecision';
    else if (isBest || loss < 1) {
      cls = 'mejor';
      const second = before.second;
      const legalCount = new Chess(fens[i]).moves().length;
      const recapture = i > 0 && moves[i - 1].captured && moves[i - 1].to === m.to;
      if (second && legalCount > 1 && !recapture) {
        const gap = wpBefore - winPct(evalToCp(second));
        const sacrifice = isSacrifice(fens[i + 1], m, mover);
        if (sacrifice && wpAfter >= 45 && (wpBefore < 97 || evAfter.mate > 0) && !m.promotion) cls = 'brillante';
        else if (gap >= 15 && wpAfter > 30) cls = 'unica';
      }
    } else if (loss < 2.5) cls = 'excelente';
    else cls = 'buena';

    const c = new Chess(fens[i + 1]);
    const phase = nonPawnPieces(c) <= 6 ? 'final' : (i < 20 ? 'apertura' : 'medio');

    const { text, tags } = explainMove({
      fenBefore: fens[i], fenAfter: fens[i + 1], uci, sanPlayed: m.san, mover, cls, loss,
      evBefore, evAfter, bestLine: before.pv, refLine: afterRaw.pv,
      prevCls: out[i - 1]?.cls, ply: i, piece: m.piece, moveFrom: m.from,
      moverHistory: hist[mover], opening,
    });
    hist[mover].push(m);
    out.push({ san: m.san, uci, color: mover, cls, loss: +loss.toFixed(1), acc: +acc.toFixed(1), best: before.pv?.[0] || null, comment: text, tags, phase });
  }

  const accuracy = {};
  const counts = {};
  const phaseAcc = {};
  for (const side of ['w', 'b']) {
    const accs = out.filter((m) => m.color === side).map((m) => m.acc);
    accuracy[side] = accs.length ? +((mean(accs) + harmonic(accs)) / 2).toFixed(1) : null;
    counts[side] = {};
    for (const k of Object.keys(CLASSES)) counts[side][k] = out.filter((m) => m.color === side && m.cls === k).length;
    phaseAcc[side] = {};
    for (const ph of ['apertura', 'medio', 'final']) {
      const a = out.filter((m) => m.color === side && m.phase === ph).map((m) => m.acc);
      phaseAcc[side][ph] = a.length ? +mean(a).toFixed(0) : null;
    }
  }
  const evalsWhite = evals.map((e, i) => {
    const turn = fens[i].split(' ')[1];
    const s = turn === 'w' ? 1 : -1;
    if (e.mate === 0) return { mate: 0, cp: -10000 * s };
    return { cp: e.cp == null ? null : e.cp * s, mate: e.mate == null ? null : e.mate * s };
  });
  const tips = { w: summarize(out, 'w'), b: summarize(out, 'b') };
  const keyMoments = out
    .map((m, i) => ({ i, loss: m.loss, cls: m.cls, color: m.color }))
    .filter((m) => m.cls === 'error' || m.cls === 'grave')
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 6)
    .sort((a, b) => a.i - b.i);
  return {
    version: 1, depth: null, date: Date.now(),
    opening: opening ? { eco: opening.eco, name: opening.name } : null,
    evals: evalsWhite, bestLines: evals.map((e) => (e.pv || []).slice(0, 8)),
    moves: out, accuracy, counts, phaseAcc, tips, keyMoments,
  };
}

/** ¿La pieza recién movida queda en presa (atacada por algo menor o sin defensa)? */
function isSacrifice(fenAfter, m, mover) {
  const c = new Chess(fenAfter);
  const p = c.get(m.to);
  if (!p || VALUES[p.type] < 3) return false;
  if (m.captured && VALUES[m.captured] >= VALUES[p.type]) return false;
  const opp = mover === 'w' ? 'b' : 'w';
  const att = c.attackers(m.to, opp);
  if (!att.length) return false;
  const minAtt = Math.min(...att.map((s) => (c.get(s).type === 'k' ? 100 : VALUES[c.get(s).type])));
  const defended = c.attackers(m.to, mover).length > 0;
  return minAtt < VALUES[p.type] || !defended;
}

function nonPawnPieces(c) {
  let n = 0;
  for (const row of c.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') n++;
  return n;
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const harmonic = (a) => a.length / a.reduce((x, y) => x + 1 / Math.max(1, y), 0);

export { nonPawnMaterial };
