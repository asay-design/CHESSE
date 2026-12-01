import { Chess } from '../vendor/chessjs/chess.js';

export { Chess };

export const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_NAMES = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
export const PIECE_ARTICLE = { p: 'el', n: 'el', b: 'el', r: 'la', q: 'la', k: 'el' };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Probabilidad de victoria (0-100) a partir de centipeones (fórmula de Lichess). */
export function winPct(cp) {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Convierte una evaluación {cp, mate} a centipeones "equivalentes". */
export function evalToCp(ev) {
  if (!ev) return 0;
  if (ev.mate != null) {
    if (ev.mate === 0) return ev.matedSide ? -10000 : 0;
    return ev.mate > 0 ? 10000 - ev.mate * 10 : -10000 - ev.mate * 10;
  }
  return ev.cp;
}

export function formatEval(ev) {
  if (!ev) return '';
  if (ev.mate != null) return (ev.mate > 0 ? '+M' : '-M') + Math.abs(ev.mate);
  const v = ev.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

export function uciToMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined };
}

export function tryMove(chess, mv) {
  try { return chess.move(typeof mv === 'string' ? uciToMove(mv) : mv); } catch { return null; }
}

export function moveToUci(m) { return m.from + m.to + (m.promotion || ''); }

/** Convierte una línea UCI a SAN desde una FEN. */
export function uciLineToSan(fen, uciMoves, max = 99) {
  const c = new Chess(fen);
  const out = [];
  for (const u of uciMoves.slice(0, max)) {
    const m = tryMove(c, u);
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/** Formatea una línea SAN con números de jugada a partir de la FEN. */
export function formatLine(fen, sans) {
  const parts = fen.split(' ');
  let turn = parts[1];
  let num = +parts[5] || 1;
  const out = [];
  sans.forEach((s, i) => {
    if (turn === 'w') out.push(num + '. ' + s);
    else out.push(i === 0 ? num + '... ' + s : s);
    if (turn === 'b') num++;
    turn = turn === 'w' ? 'b' : 'w';
  });
  return out.join(' ');
}

/** Material (blancas - negras) en una posición. */
export function materialBalance(chess) {
  let s = 0;
  for (const row of chess.board()) for (const p of row) if (p) s += (p.color === 'w' ? 1 : -1) * VALUES[p.type];
  return s;
}

export function nonPawnMaterial(chess) {
  let s = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') s += VALUES[p.type];
  return s;
}

/**
 * Juega una línea y devuelve el cambio de material para `color` cuando
 * se resuelven los cambios (no se para a mitad de una secuencia de capturas).
 */
export function materialSwing(fen, uciMoves, color, maxPlies = 8) {
  const c = new Chess(fen);
  const start = materialBalance(c);
  let settled = start;
  const moves = uciMoves.slice(0, maxPlies);
  for (let i = 0; i < moves.length; i++) {
    const m = tryMove(c, moves[i]);
    if (!m) break;
    const next = moves[i + 1];
    const nextIsCapture = next && (() => {
      const p = c.get(next.slice(2, 4));
      return !!p;
    })();
    if (!nextIsCapture && !c.inCheck()) settled = materialBalance(c);
  }
  const sign = color === 'w' ? 1 : -1;
  return (settled - start) * sign;
}

export function materialWord(n) {
  n = Math.abs(n);
  if (n >= 9) return 'mucho material (una dama o equivalente)';
  if (n >= 5) return 'una torre o equivalente';
  if (n === 2) return 'la calidad';
  if (n >= 3) return 'una pieza';
  if (n === 1) return 'un peón';
  return 'material';
}

/** Casillas atacadas por la pieza en `sq`, como si le tocara mover a su bando. */
export function attackedBy(fen, sq) {
  const c = new Chess(fen);
  const piece = c.get(sq);
  if (!piece) return [];
  const parts = fen.split(' ');
  parts[1] = piece.color;
  parts[3] = '-';
  let c2;
  try { c2 = new Chess(parts.join(' '), { skipValidation: true }); } catch { return []; }
  // capturas pseudo-legales incluyendo al rey
  const targets = [];
  const enemy = piece.color === 'w' ? 'b' : 'w';
  for (const row of c2.board()) for (const p of row) {
    if (p && p.color === enemy && c2.isAttacked(p.square, piece.color)) {
      if (c2.attackers(p.square, piece.color).includes(sq)) targets.push(p);
    }
  }
  return targets;
}

/** Detecta un ataque doble tras una jugada: devuelve las piezas atacadas valiosas o []. */
export function forkTargets(fenAfter, sq) {
  const c = new Chess(fenAfter);
  const piece = c.get(sq);
  if (!piece) return [];
  const targets = attackedBy(fenAfter, sq);
  const enemy = piece.color === 'w' ? 'b' : 'w';
  const valuable = targets.filter((t) => {
    if (t.type === 'k') return true;
    if (VALUES[t.type] > VALUES[piece.type]) return true;
    return c.attackers(t.square, enemy).length === 0; // sin defensa
  });
  return valuable.length >= 2 ? valuable : [];
}

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function fmtClock(ms) {
  if (ms == null) return '';
  ms = Math.max(0, ms);
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (ms < 10000) return `${m}:${String(sec).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtDate(ts) {
  return new Date(ts).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
}

export function download(name, text, type = 'text/plain') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- sonido (WebAudio, sin ficheros) ----------
let actx = null;
export function playSound(kind) {
  if (localStorage.getItem('chesse:sound') === 'off') return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator();
    const g = actx.createGain();
    const cfg = { move: [420, 0.06], capture: [260, 0.09], check: [620, 0.12], end: [330, 0.3], good: [700, 0.12], bad: [180, 0.2] }[kind] || [400, 0.06];
    o.frequency.value = cfg[0];
    o.type = kind === 'capture' ? 'square' : 'sine';
    g.gain.setValueAtTime(0.12, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + cfg[1]);
    o.connect(g).connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + cfg[1]);
  } catch { /* sin audio */ }
}

export function soundForMove(m, chess) {
  if (chess.isGameOver()) return playSound('end');
  if (chess.inCheck()) return playSound('check');
  playSound(m.captured ? 'capture' : 'move');
}

/** Filas de la lista de jugadas respetando el número y el turno de la posición inicial. */
export function moveRows(startFen, n) {
  const parts = (startFen || '8/8/8/8/8/8/8/8 w - - 0 1').split(' ');
  let num = +parts[5] || 1;
  let turn = parts[1] || 'w';
  const rows = [];
  let row = null;
  for (let i = 0; i < n; i++) {
    if (turn === 'w' || !row) { row = { num, w: null, b: null }; rows.push(row); }
    if (turn === 'w') row.w = i; else { row.b = i; num++; }
    turn = turn === 'w' ? 'b' : 'w';
  }
  return rows;
}

/** "6." o "6…" para la jugada i (0 = primera) desde la posición inicial. */
export function plyLabel(startFen, i) {
  const parts = (startFen || '8/8/8/8/8/8/8/8 w - - 0 1').split(' ');
  const off = parts[1] === 'b' ? 1 : 0;
  const k = i + off;
  return `${(+parts[5] || 1) + Math.floor(k / 2)}${k % 2 === 0 ? '.' : '…'}`;
}
