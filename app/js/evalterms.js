// Evaluación desglosada (fase 10), al estilo de la evaluación clásica de
// Stockfish 11: movilidad, seguridad del rey, estructura de peones, puestos
// avanzados, torres, pareja de alfiles, espacio y desarrollo. No elige jugadas
// (eso lo hace Stockfish): sirve para EXPLICAR qué cambia en la posición.
// Cada término va en «peones» aproximados y con detalles para escribir frases.
import { Chess } from './util.js';
import { load, other, attacksFrom, pieces, kingSq } from './tactics.js';

const FILES = 'abcdefgh';
const fOf = (sq) => FILES.indexOf(sq[0]);
const rOf = (sq) => +sq[1];
const rel = (r, col) => (col === 'w' ? r : 9 - r); // fila vista desde el bando
export const TERM_NAMES = {
  mobility: 'actividad de las piezas', king: 'seguridad del rey', pawns: 'estructura de peones', outposts: 'puestos avanzados',
  rooks: 'torres en columnas abiertas', bishops: 'pareja de alfiles', space: 'espacio', development: 'desarrollo',
};
const MOB_W = { n: 0.06, b: 0.05, r: 0.03, q: 0.015 };
const PNAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const ART = { p: 'el', n: 'el', b: 'el', r: 'la', q: 'la', k: 'el' };
export const pieceName = (p) => `${ART[p.type]} ${PNAME[p.type]} de ${p.square}`;

/** Casillas atacadas por los peones de `col`. */
function pawnAttacks(c, col) {
  const s = new Set();
  for (const p of pieces(c, col)) if (p.type === 'p') for (const q of attacksFrom(c, p.square)) s.add(q);
  return s;
}

function pawnInfo(c, col) {
  const mine = pieces(c, col).filter((p) => p.type === 'p');
  const theirs = pieces(c, other(col)).filter((p) => p.type === 'p');
  const ahead = (a, b) => (col === 'w' ? a > b : a < b);
  const out = { doubled: [], isolated: [], backward: [], passed: [], islands: 0 };
  const files = new Map();
  for (const p of mine) files.set(fOf(p.square), (files.get(fOf(p.square)) || 0) + 1);
  for (const [f, n] of files) if (n > 1) out.doubled.push(FILES[f]);
  let prev = -2;
  for (const f of [...files.keys()].sort((a, b) => a - b)) { if (f !== prev + 1) out.islands++; prev = f; }
  const theirAtt = pawnAttacks(c, other(col));
  for (const p of mine) {
    const f = fOf(p.square), r = rOf(p.square);
    const neigh = mine.filter((q) => Math.abs(fOf(q.square) - f) === 1);
    if (!neigh.length) out.isolated.push(p.square);
    else if (neigh.every((q) => ahead(rOf(q.square), r))) {
      // retrasado: sus vecinos están más adelantados y la casilla de delante la vigila un peón rival
      const front = FILES[f] + (col === 'w' ? r + 1 : r - 1);
      if (theirAtt.has(front)) out.backward.push(p.square);
    }
    if (!theirs.some((q) => Math.abs(fOf(q.square) - f) <= 1 && ahead(rOf(q.square), r))) out.passed.push(p.square);
  }
  return out;
}

/** Casillas débiles de `col` (en su mitad, columnas c-f): ningún peón suyo podrá vigilarlas ya. */
export function holes(pos, col) {
  const c = load(pos);
  const mine = pieces(c, col).filter((p) => p.type === 'p');
  const out = [];
  for (let f = 2; f <= 5; f++) for (const rr of [3, 4, 5]) {
    const r = col === 'w' ? rr : 9 - rr; // filas 3-5 desde su lado
    const sq = FILES[f] + r;
    const guard = mine.some((p) => Math.abs(fOf(p.square) - f) === 1 && (col === 'w' ? rOf(p.square) < r : rOf(p.square) > r));
    if (!guard) out.push(sq);
  }
  return out;
}

function kingSafety(c, col) {
  const k = kingSq(c, col);
  const d = { shield: 0, openFiles: [], attackers: 0, zone: [] };
  if (!k) return { score: 0, d };
  const opp = other(col);
  const enemyQ = pieces(c, opp).some((p) => p.type === 'q');
  const kf = fOf(k), kr = rOf(k);
  const fwd = col === 'w' ? 1 : -1;
  let score = 0;
  // escudo de peones: tres columnas alrededor del rey, una o dos filas por delante
  for (let f = Math.max(0, kf - 1); f <= Math.min(7, kf + 1); f++) {
    const near = [kr + fwd, kr + 2 * fwd].map((r) => c.get(FILES[f] + r)).some((p) => p && p.type === 'p' && p.color === col);
    if (near) d.shield++;
    const ownPawnOnFile = pieces(c, col).some((p) => p.type === 'p' && fOf(p.square) === f);
    if (!ownPawnOnFile) d.openFiles.push(FILES[f]);
  }
  const centralKing = kf >= 2 && kf <= 5 && rel(kr, col) <= 2;
  if (rel(kr, col) <= 2) score -= (3 - d.shield) * 0.25;
  score -= d.openFiles.length * 0.2;
  // piezas rivales que atacan la zona del rey
  const zone = new Set();
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 2; dr++) {
    const f = kf + df, r = kr + dr * fwd;
    if (f >= 0 && f < 8 && r >= 1 && r <= 8) zone.add(FILES[f] + r);
  }
  const W = { n: 0.2, b: 0.2, r: 0.3, q: 0.5 };
  for (const p of pieces(c, opp)) {
    if (!W[p.type]) continue;
    if (attacksFrom(c, p.square).some((s) => zone.has(s))) { d.attackers++; score -= W[p.type]; }
  }
  if (!enemyQ) score *= 0.4; // sin dama rival el rey corre mucho menos peligro
  d.central = centralKing;
  return { score, d };
}

/**
 * Términos de la posición para cada bando: { w:{mobility,king,…}, b:{…}, detail:{w,b} }.
 * Puntuaciones en peones aproximados: más es mejor para ese bando.
 */
export function evalTerms(pos) {
  const c = load(pos);
  const fen = c.fen();
  const full = +fen.split(' ')[5] || 1;
  const nonPawn = pieces(c).filter((p) => !['p', 'k'].includes(p.type)).length;
  const out = { w: {}, b: {}, detail: { w: {}, b: {} } };
  for (const col of ['w', 'b']) {
    const opp = other(col);
    const T = out[col], D = out.detail[col];
    const oppPawnAtt = pawnAttacks(c, opp);
    // movilidad: casillas seguras (no vigiladas por peones rivales, no ocupadas por los tuyos)
    let mob = 0;
    const mobs = [];
    for (const p of pieces(c, col)) {
      if (!MOB_W[p.type]) continue;
      const sq = attacksFrom(c, p.square).filter((s) => { const q = c.get(s); return (!q || q.color !== col) && !oppPawnAtt.has(s); });
      mob += sq.length * MOB_W[p.type];
      mobs.push({ piece: p, n: sq.length });
    }
    T.mobility = mob;
    D.worst = mobs.filter((m) => m.piece.type !== 'q').sort((a, b) => a.n - b.n)[0] || null;
    // rey
    const ks = kingSafety(c, col);
    T.king = ks.score;
    D.king = ks.d;
    // peones
    const pi = pawnInfo(c, col);
    T.pawns = -0.2 * pi.doubled.length - 0.15 * pi.isolated.length - 0.1 * pi.backward.length - 0.05 * Math.max(0, pi.islands - 1)
      + pi.passed.reduce((s, sq) => s + [0, 0, 0.1, 0.15, 0.25, 0.4, 0.7, 1][rel(rOf(sq), col) - 1], 0);
    D.pawns = pi;
    // puestos avanzados: caballo o alfil en la mitad rival, apoyado por un peón y sin peón rival que lo pueda echar
    const own = pawnAttacks(c, col);
    const theirHoles = new Set(holes(c, opp));
    T.outposts = 0;
    D.outposts = [];
    for (const p of pieces(c, col)) {
      if (p.type !== 'n' && p.type !== 'b') continue;
      const rr = rel(rOf(p.square), col);
      if (rr >= 4 && rr <= 6 && own.has(p.square) && theirHoles.has(p.square)) { T.outposts += p.type === 'n' ? 0.35 : 0.2; D.outposts.push(p); }
    }
    D.outpostSquares = [...theirHoles].filter((s) => own.has(s) && !c.get(s));
    // torres
    T.rooks = 0;
    D.rooks = [];
    const myPawnFiles = new Set(pieces(c, col).filter((p) => p.type === 'p').map((p) => p.square[0]));
    const oppPawnFiles = new Set(pieces(c, opp).filter((p) => p.type === 'p').map((p) => p.square[0]));
    for (const p of pieces(c, col)) {
      if (p.type !== 'r') continue;
      const f = p.square[0];
      if (!myPawnFiles.has(f)) { const open = !oppPawnFiles.has(f); T.rooks += open ? 0.25 : 0.12; D.rooks.push({ piece: p, file: f, open }); }
      if (rel(rOf(p.square), col) === 7) { T.rooks += 0.3; D.rooks.push({ piece: p, seventh: true }); }
    }
    // alfiles
    T.bishops = pieces(c, col).filter((p) => p.type === 'b').length >= 2 ? 0.4 : 0;
    // espacio: casillas centrales de tu lado tras tus peones, no vigiladas por peones rivales (solo con muchas piezas)
    let space = 0;
    if (nonPawn >= 8) {
      for (let f = 2; f <= 5; f++) for (let rr = 2; rr <= 4; rr++) {
        const sq = FILES[f] + (col === 'w' ? rr : 9 - rr);
        if (oppPawnAtt.has(sq)) continue;
        const behind = pieces(c, col).some((p) => p.type === 'p' && p.square[0] === FILES[f] && rel(rOf(p.square), col) > rr);
        if (behind) space++;
      }
    }
    T.space = space * 0.04;
    // desarrollo (solo en la apertura)
    T.development = 0;
    D.undeveloped = [];
    if (full <= 15) {
      const home = col === 'w' ? { b1: 'n', g1: 'n', c1: 'b', f1: 'b' } : { b8: 'n', g8: 'n', c8: 'b', f8: 'b' };
      for (const [sq, t] of Object.entries(home)) { const p = c.get(sq); if (p && p.type === t && p.color === col) { T.development -= 0.15; D.undeveloped.push({ ...p, square: sq }); } }
    }
  }
  return out;
}

/** Ventaja de `me` en cada término: { term: mía - suya }. */
export function termBalance(E, me) {
  const o = other(me), out = {};
  for (const k of Object.keys(TERM_NAMES)) out[k] = (E[me][k] || 0) - (E[o][k] || 0);
  return out;
}

/** Posición tras una línea, sin pararse a mitad de un intercambio. */
export function settle(fen, pv, maxPlies = 4) {
  const c = new Chess(fen);
  let last = c.fen();
  for (let i = 0; i < Math.min(pv.length, maxPlies + 2); i++) {
    const u = pv[i];
    let m;
    try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; }
    if (!m) break;
    const next = pv[i + 1];
    const nextCaptures = next && c.get(next.slice(2, 4));
    if (i + 1 >= maxPlies && !nextCaptures && !c.inCheck()) { last = c.fen(); break; }
    last = c.fen();
  }
  return last;
}

/**
 * ¿En qué era mejor la línea A que la línea B, en posición, para `me`?
 * Devuelve frases ordenadas por importancia: [{ term, delta, text }].
 */
export function explainDiff(fenA, fenB, me, { min = 0.12, ref = 'tras tu jugada' } = {}) {
  const A = evalTerms(fenA), B = evalTerms(fenB);
  const o = other(me);
  const items = [];
  for (const k of Object.keys(TERM_NAMES)) {
    const dMe = (A[me][k] || 0) - (B[me][k] || 0); // cuánto mejora lo tuyo
    const dOpp = (B[o][k] || 0) - (A[o][k] || 0); // cuánto empeora lo suyo
    const delta = dMe + dOpp;
    if (delta < min) continue;
    const mine = dMe >= dOpp;
    items.push({ term: k, delta, text: termText(k, mine, A, B, me, ref) });
  }
  return items.sort((a, b) => b.delta - a.delta);
}

function termText(k, mine, A, B, me, ref) {
  const o = other(me);
  const DA = A.detail, DB = B.detail;
  switch (k) {
    case 'mobility': {
      if (!mine) return 'las piezas rivales quedaban con menos casillas';
      const w = DB[me].worst;
      return w && w.n <= 2 ? `tus piezas quedaban más activas (${ref}, ${pieceName(w.piece)} tiene ${w.n === 0 ? 'cero casillas' : w.n === 1 ? 'una sola casilla' : w.n + ' casillas'})` : 'tus piezas quedaban más activas';
    }
    case 'king': return mine ? 'tu rey quedaba más seguro' : `el rey rival quedaba más expuesto${DA[o].king.openFiles.length ? ` (columna ${DA[o].king.openFiles[0]} abierta delante)` : ''}`;
    case 'pawns': {
      if (mine) {
        const bad = (DB[me].pawns.isolated.length > DA[me].pawns.isolated.length && 'un peón aislado') || (DB[me].pawns.doubled.length > DA[me].pawns.doubled.length && 'peones doblados') || (DB[me].pawns.backward.length > DA[me].pawns.backward.length && 'un peón retrasado');
        const pass = DA[me].pawns.passed.length > DB[me].pawns.passed.length;
        return pass ? 'conseguías un peón pasado' : bad ? `evitabas ${bad}` : 'tu estructura de peones quedaba más sana';
      }
      const P = DA[o].pawns;
      const w = P.isolated[0] ? `un peón aislado en ${P.isolated[0]}` : P.doubled[0] ? `peones doblados en la columna ${P.doubled[0]}` : P.backward[0] ? `un peón retrasado en ${P.backward[0]}` : 'debilidades';
      return `al rival le quedaba ${w}`;
    }
    case 'outposts': {
      const p = DA[me].outposts[0];
      return mine && p ? `${pieceName(p)} quedaba en un puesto avanzado: apoyado por un peón y sin peones rivales que lo echen` : 'quitabas al rival su puesto avanzado';
    }
    case 'rooks': {
      const r = DA[me].rooks[0];
      return mine && r ? (r.seventh ? 'tu torre llegaba a la séptima fila' : `tu torre ocupaba la columna ${r.open ? 'abierta' : 'semiabierta'} ${r.file}`) : 'quitabas al rival la columna abierta';
    }
    case 'bishops': return mine ? 'conservabas la pareja de alfiles' : 'el rival perdía la pareja de alfiles';
    case 'space': return mine ? 'ganabas espacio en el centro' : 'le quitabas espacio al rival';
    case 'development': return mine ? 'desarrollabas más piezas' : 'el rival se quedaba con piezas sin desarrollar';
    default: return TERM_NAMES[k];
  }
}

/** Resumen de la posición: quién está mejor en cada término (para el panel «Leer la posición»). */
export function positionReport(pos, me) {
  const E = evalTerms(pos);
  const bal = termBalance(E, me);
  const o = other(me);
  const lines = [];
  const D = E.detail;
  const k = D[me].king, ko = D[o].king;
  if (bal.king <= -0.3) lines.push({ good: false, text: `Tu rey está más expuesto${k.openFiles.length ? ` (columna ${k.openFiles.join(', ')} sin peones tuyos)` : ''}${k.attackers ? `: ${k.attackers} ${k.attackers === 1 ? 'pieza rival apunta' : 'piezas rivales apuntan'} a las casillas de tu rey` : ''}.` });
  else if (bal.king >= 0.3) lines.push({ good: true, text: `Su rey está más expuesto${ko.openFiles.length ? ` (columna ${ko.openFiles.join(', ')} sin peones suyos)` : ''}: busca abrir líneas hacia él.` });
  if (bal.mobility >= 0.25) lines.push({ good: true, text: 'Tus piezas son más activas: tienen más casillas.' });
  else if (bal.mobility <= -0.25) lines.push({ good: false, text: `Sus piezas son más activas.${D[me].worst && D[me].worst.n <= 2 ? ` Tu peor pieza es ${pieceName(D[me].worst.piece)}: mejórala.` : ''}` });
  if (bal.pawns >= 0.15) lines.push({ good: true, text: 'Tu estructura de peones es mejor.' });
  else if (bal.pawns <= -0.15) lines.push({ good: false, text: 'Su estructura de peones es mejor.' });
  if (D[me].pawns.passed.length) lines.push({ good: true, text: `Tienes ${D[me].pawns.passed.length === 1 ? 'un peón pasado' : 'peones pasados'} (${D[me].pawns.passed.join(', ')}).` });
  if (D[o].pawns.passed.length) lines.push({ good: false, text: `El rival tiene ${D[o].pawns.passed.length === 1 ? 'un peón pasado' : 'peones pasados'} (${D[o].pawns.passed.join(', ')}).` });
  if (D[me].outposts.length) lines.push({ good: true, text: `${cap(pieceName(D[me].outposts[0]))} está en un puesto avanzado.` });
  else if (D[me].outpostSquares.length) lines.push({ good: true, text: `Casilla fuerte para ti: ${D[me].outpostSquares[0]} (ningún peón rival puede echarte de ahí).` });
  if (bal.rooks >= 0.2) lines.push({ good: true, text: 'Tus torres están mejor colocadas (columnas abiertas o séptima).' });
  if (bal.bishops > 0) lines.push({ good: true, text: 'Tienes la pareja de alfiles: abre la posición.' });
  else if (bal.bishops < 0) lines.push({ good: false, text: 'El rival tiene la pareja de alfiles: mantén la posición cerrada.' });
  if (bal.space >= 0.2) lines.push({ good: true, text: 'Tienes más espacio.' });
  else if (bal.space <= -0.2) lines.push({ good: false, text: 'El rival tiene más espacio: busca rupturas de peón para liberarte.' });
  if (bal.development <= -0.3) lines.push({ good: false, text: `Vas atrasado en desarrollo (${D[me].undeveloped.map((p) => PNAME[p.type] + ' de ' + p.square).join(', ')}).` });
  else if (bal.development >= 0.3) lines.push({ good: true, text: 'Vas por delante en desarrollo: abre el juego antes de que el rival se ponga al día.' });
  return { E, bal, lines };
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
