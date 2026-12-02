// Piezas comidas y ventaja de material (como en chess.com / lichess).
import { h } from './util.js';
import { pieceSrc } from './theme.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const ORDER = ['p', 'n', 'b', 'r', 'q'];

/** Piezas que ha comido cada color, a partir del historial detallado de chess.js. */
export function capturedBy(verbose) {
  const out = { w: [], b: [] };
  for (const m of verbose) if (m.captured) out[m.color].push(m.captured);
  for (const c of 'wb') out[c].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return out;
}

/** Material de las blancas menos el de las negras (peón 1, pieza menor 3, torre 5, dama 9). */
export function materialDiff(fen) {
  let d = 0;
  for (const ch of fen.split(' ')[0]) {
    const t = ch.toLowerCase();
    if (VAL[t]) d += ch === t ? -VAL[t] : VAL[t];
  }
  return d;
}

/** Fila con las piezas que ha comido `color` y su ventaja (+N) si la tiene. */
export function capturesEl(chess, color) {
  const caps = capturedBy(chess.history({ verbose: true }))[color];
  const foe = color === 'w' ? 'b' : 'w';
  const diff = materialDiff(chess.fen()) * (color === 'w' ? 1 : -1);
  const row = h('span', { class: 'caps' });
  let group = null, last = null;
  for (const t of caps) {
    if (t !== last) { group = h('span', { class: 'cap-group' }); row.append(group); last = t; }
    group.append(h('img', { src: pieceSrc(foe + t.toUpperCase()), alt: t, draggable: 'false' }));
  }
  if (diff > 0) row.append(h('span', { class: 'adv' }, '+' + diff));
  return row;
}
