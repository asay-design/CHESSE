// Planes verificados (fase 10): se proponen planes típicos según la posición
// (ruptura de peones, caballo a una casilla fuerte, torre a la columna abierta,
// avalancha contra el enroque, ataque de minorías, mejorar la peor pieza…) y
// solo se enseñan los que el motor confirma (su primera jugada está entre las
// mejores). Los que no funcionan se pueden explicar («¿por qué no?»).
import { Chess, tryMove, uciLineToSan, evalToCp, winPct, materialSwing, materialWord } from './util.js';
import { line as fmtLine } from './notation.js';
import { analysisEngine } from './engine.js';
import { load, other, pieces, attacksFrom, kingSq, see, V } from './tactics.js';
import { evalTerms, holes, explainDiff, settle, pieceName } from './evalterms.js';
import { structures } from './insights.js';
import { narrateAgainst, moveLabel, motifName } from './combo.js';

const FILES = 'abcdefgh';
const fOf = (sq) => FILES.indexOf(sq[0]);
const uciOf = (m) => m.from + m.to + (m.promotion || '');

/** Planes candidatos para el bando que mueve. [{ id, name, idea, moves:[uci] }] */
export function candidatePlans(pos) {
  const c = new Chess(load(pos).fen());
  const me = c.turn(), them = other(me);
  const legal = c.moves({ verbose: true });
  const E = evalTerms(c);
  const out = [];
  const add = (id, name, idea, moves) => { if (moves.length) out.push({ id, name, idea, moves: [...new Set(moves.map(uciOf))] }); };
  // ruptura: un peón tuyo ataca un peón suyo
  const breaks = legal.filter((m) => m.piece === 'p' && !m.captured && attacksAfter(c, m).some((s) => { const q = c.get(s); return q && q.type === 'p' && q.color === them; }));
  for (const m of breaks.slice(0, 2)) add('break-' + m.to, `Ruptura con ${m.san}`, 'atacar su cadena de peones para abrir líneas', [m]);
  // caballo a una casilla fuerte (en una o dos jugadas)
  const strong = E.detail[me].outpostSquares;
  for (const n of pieces(c, me).filter((p) => p.type === 'n')) {
    const first = legal.filter((m) => m.from === n.square);
    const direct = first.filter((m) => strong.includes(m.to));
    const twoStep = first.filter((m) => !direct.includes(m) && strong.some((s) => knightHop(m.to, s)) && see(afterFen(c, m), m.to, them) <= 0);
    const moves = direct.length ? direct : twoStep;
    if (moves.length) {
      const target = direct.length ? direct[0].to : strong.find((s) => knightHop(moves[0].to, s));
      add('outpost-' + target, `Caballo a ${target}`, `llevar el caballo a ${target}, una casilla fuerte: apoyada por un peón y sin peones rivales que lo echen`, moves);
    }
  }
  // torre a una columna abierta o semiabierta
  const myPawnFiles = new Set(pieces(c, me).filter((p) => p.type === 'p').map((p) => p.square[0]));
  const rookMoves = legal.filter((m) => m.piece === 'r' && !myPawnFiles.has(m.to[0]) && m.from[0] !== m.to[0]);
  if (rookMoves.length) add('rook-' + rookMoves[0].to[0], `Torre a la columna ${rookMoves[0].to[0]}`, `ocupar la columna ${rookMoves[0].to[0]}, sin peones tuyos que la tapen`, rookMoves.filter((m) => m.to[0] === rookMoves[0].to[0]));
  // avalancha contra su enroque
  const ek = kingSq(c, them), mk = kingSq(c, me);
  if (ek && (fOf(ek) <= 2 || fOf(ek) >= 5) && (!mk || Math.abs(fOf(mk) - fOf(ek)) >= 3 || E.detail[them].king.shield <= 2)) {
    const storm = legal.filter((m) => m.piece === 'p' && !m.captured && Math.abs(fOf(m.to) - fOf(ek)) <= 2 && see(afterFen(c, m), m.to, them) <= 0);
    add('storm', 'Avalancha contra su enroque', 'lanzar los peones contra su rey para abrir columnas', storm);
  }
  // ataque de minorías (y otros planes de estructura)
  for (const s of structures(c.fen(), me)) {
    if (s.key === 'minority') add('minority', 'Ataque de minorías', 'avanzar el peón b para crear una debilidad en su flanco de dama', legal.filter((m) => m.piece === 'p' && m.from[0] === 'b'));
    if (s.key === 'passed-me') add('passed', 'Empujar el peón pasado', s.text.split(':')[0], legal.filter((m) => m.piece === 'p' && E.detail[me].pawns.passed.includes(m.from)));
    if (s.key === 'iqp-them') add('blockade', 'Bloquear su peón aislado', 'poner una pieza delante de su peón aislado y atacarlo', legal.filter((m) => (m.piece === 'n' || m.piece === 'b') && isInFrontOfIsolated(c, m.to, them)));
  }
  // enroque
  const castle = legal.filter((m) => /O-O/.test(m.san));
  add('castle', 'Enrocar', 'poner el rey a salvo y conectar las torres', castle);
  // ocupar el centro
  add('center', 'Ocupar el centro', 'poner peones en el centro y ganar espacio', legal.filter((m) => m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to) && !m.captured && see(afterFen(c, m), m.to, them) <= 0));
  // desarrollar
  if (E.detail[me].undeveloped.length) add('develop', 'Desarrollar las piezas', 'sacar las piezas que aún están en su casilla inicial', legal.filter((m) => E.detail[me].undeveloped.some((p) => p.square === m.from)));
  // mejorar la peor pieza
  const worst = E.detail[me].worst;
  if (worst && worst.n <= 3) {
    const gains = legal.filter((m) => m.from === worst.piece.square).map((m) => ({ m, n: mobilityAt(c, m) })).filter((x) => x.n > worst.n + 1 && see(afterFen(c, x.m), x.m.to, them) <= 0).sort((a, b) => b.n - a.n);
    add('worst', `Mejorar ${pieceName(worst.piece)}`, `activar tu peor pieza (ahora tiene ${worst.n} ${worst.n === 1 ? 'casilla' : 'casillas'})`, gains.map((x) => x.m));
  }
  // simplificar con ventaja de material
  const mat = pieces(c, me).reduce((s, p) => s + (V[p.type] || 0), 0) - pieces(c, them).reduce((s, p) => s + (V[p.type] || 0), 0) - 0; // incluye reyes por igual
  if (mat >= 2) add('trade', 'Cambiar piezas', 'con material de más, cada cambio acerca un final ganado', legal.filter((m) => m.captured && m.piece !== 'p' && V[m.captured] === V[m.piece] && see(c.fen(), m.to, me) >= 0));
  return out;
}

function attacksAfter(c, m) { const x = new Chess(c.fen()); x.move(m); return attacksFrom(x, m.to); }
function afterFen(c, m) { const x = new Chess(c.fen()); x.move(m); return x.fen(); }
function knightHop(a, b) { const df = Math.abs(fOf(a) - fOf(b)), dr = Math.abs(+a[1] - +b[1]); return (df === 1 && dr === 2) || (df === 2 && dr === 1); }
function mobilityAt(c, m) {
  const x = new Chess(c.fen()); x.move(m);
  const me = m.color;
  return attacksFrom(x, m.to).filter((s) => { const q = x.get(s); return !q || q.color !== me; }).length;
}
function isInFrontOfIsolated(c, sq, them) {
  const dir = them === 'w' ? 1 : -1;
  const behind = sq[0] + (+sq[1] - dir);
  const p = c.get(behind);
  return p && p.type === 'p' && p.color === them;
}

/** «quedaba» → «queda»…: las frases de explainDiff dichas en presente. */
export const present = (t) => t.replace(/quedaba(n?)\b/g, 'queda$1').replace(/conseguías/g, 'consigues').replace(/ganabas/g, 'ganas').replace(/evitabas/g, 'evitas')
  .replace(/desarrollabas/g, 'desarrollas').replace(/conservabas/g, 'conservas').replace(/quitabas/g, 'quitas').replace(/perdía/g, 'pierde').replace(/se queda con/g, 'se queda con').replace(/llegaba/g, 'llega').replace(/ocupaba/g, 'ocupa');

/**
 * Verifica los planes con el motor (MultiPV). Devuelve
 * { best:{move, san, w}, plans:[{…plan, move, san, loss, ok, line, why}] }.
 * ok: la primera jugada del plan está a menos de `tol` puntos de probabilidad de la mejor.
 */
export async function verifyPlans(pos, plans = candidatePlans(pos), { depth = 13, multipv = 5, tol = 5, checkOthers = 3 } = {}) {
  const fen = load(pos).fen();
  const me = fen.split(' ')[1];
  const eng = await analysisEngine();
  const r = await eng.analyse(fen, { depth, multipv });
  const lines = r?.lines || [];
  if (!lines.length) return { best: null, plans: [] };
  const wBest = winPct(evalToCp(lines[0]));
  const byMove = new Map(lines.map((l) => [l.pv[0], l]));
  const out = [];
  let extra = 0;
  for (const p of plans) {
    const inTop = p.moves.map((u) => byMove.get(u)).filter(Boolean).sort((a, b) => evalToCp(b) - evalToCp(a))[0];
    let line = inTop?.pv, w = inTop ? winPct(evalToCp(inTop)) : null, move = inTop ? inTop.pv[0] : p.moves[0];
    if (!inTop && extra < checkOthers) {
      // fuera de las mejores: se mira su primera jugada para poder explicar por qué no
      extra++;
      const a = new Chess(fen); a.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
      const ra = await eng.analyse(a.fen(), { depth: depth - 2 });
      const la = ra?.lines?.[0];
      if (la) { w = winPct(-evalToCp(la)); line = [move, ...la.pv]; }
    }
    if (w == null) continue;
    const loss = Math.max(0, wBest - w);
    const san = uciLineToSan(fen, [move])[0];
    const q = { ...p, move, san, label: moveLabel(fen, san), loss, ok: loss <= tol, line };
    if (q.ok && line) {
      const why = explainDiff(settle(fen, line, 4), fen, me, { min: 0.1, ref: 'ahora' })[0];
      q.why = why ? present(why.text) : '';
    }
    out.push(q);
  }
  out.sort((a, b) => a.loss - b.loss);
  const bestSan = uciLineToSan(fen, [lines[0].pv[0]])[0];
  return { best: { move: lines[0].pv[0], san: bestSan, label: moveLabel(fen, bestSan), w: wBest, line: lines[0].pv }, plans: out };
}

/** Por qué no funciona un plan (su primera jugada), con la línea del motor. */
export function whyNotPlan(fen, q) {
  if (!q.line || q.line.length < 2) return `${q.label} no funciona aquí: el motor la valora bastante peor.`;
  const me = fen.split(' ')[1];
  const a = new Chess(fen);
  a.move({ from: q.move.slice(0, 2), to: q.move.slice(2, 4), promotion: q.move[4] });
  const net = materialSwing(fen, q.line, me, 8);
  const N = narrateAgainst(a.fen(), q.line.slice(1), { maxPlies: 7 });
  const tail = fmtLine(a.fen(), uciLineToSan(a.fen(), q.line.slice(1), 4));
  if (net <= -1) return `Con **${q.label}** pierdes ${materialWord(net)}${N?.main && N.main !== 'quietMove' ? ` (${motifName(N.main).toLowerCase()} con **${N.keyLabel}**)` : ''}: ${tail}.`;
  return `**${q.label}** no es el momento: tras ${tail} el rival queda más cómodo (pierdes unos ${Math.round(q.loss)} puntos de probabilidad de ganar).`;
}

export { holes };
