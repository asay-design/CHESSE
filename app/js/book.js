// Libro de aperturas a partir de tu repertorio: el bot sigue las líneas de la
// Escocesa o la Caro-Kann mientras puede y te avisa si te sales de la teoría.
import { REPERTOIRE } from './learn/content/aperturas.js';

export function repForColor(color) { return Object.values(REPERTOIRE).find((r) => r.color === color) || null; }

/**
 * Estado del libro tras las jugadas `moves` (UCI desde la posición inicial).
 * lines: líneas que siguen coincidiendo · next: siguiente jugada de cada una
 * (agrupadas por UCI) · ended: líneas que acaban justo aquí.
 * onlyLine: id de una línea (o de un capítulo) para que el bot juegue solo esa.
 */
export function bookState(repId, moves, onlyLine = null) {
  const rep = REPERTOIRE[repId];
  if (!rep) return { rep: null, lines: [], next: [], ended: [] };
  const n = moves.length;
  const lines = rep.lines.filter((l) => (!onlyLine || l.id === onlyLine || l.chapter === onlyLine) && l.plies.length >= n && moves.every((u, i) => l.plies[i].uci === u));
  const byUci = new Map();
  for (const l of lines) {
    if (l.plies.length <= n) continue;
    const p = l.plies[n];
    if (!byUci.has(p.uci)) byUci.set(p.uci, { uci: p.uci, san: p.san, comment: p.comment, color: p.color, lines: [] });
    byUci.get(p.uci).lines.push(l);
  }
  return { rep, lines, next: [...byUci.values()], ended: lines.filter((l) => l.plies.length === n) };
}

/** Elige la jugada del rival dentro del libro. Prefiere las líneas que ya has aprendido. */
export function pickBookMove(next, learned = {}) {
  if (!next.length) return null;
  const w = next.map((o) => o.lines.reduce((s, l) => s + (learned[l.id]?.learned ? 3 : (l.level || 1) === 1 ? 1.5 : 1), 0));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < next.length; i++) { r -= w[i]; if (r <= 0) return next[i]; }
  return next[0];
}

/**
 * Línea del repertorio que más se parece a una partida: la que coincide en más
 * jugadas. Devuelve { rep, line, depth, deviation } o null si no entra en el repertorio.
 * deviation: { ply, by: 'tú'|'rival', played, expected } cuando la partida se sale antes del final.
 * ambiguous: la partida se salió antes de que las líneas se separen (no llegó a ninguna variante).
 */
export function matchGame(moves, userColor) {
  let best = null;
  for (const rep of Object.values(REPERTOIRE)) {
    if (rep.color !== userColor) continue;
    for (const line of rep.lines) {
      let d = 0;
      while (d < line.plies.length && d < moves.length && line.plies[d].uci === moves[d]) d++;
      if (!best || d > best.depth || (d === best.depth && line.plies.length < best.line.plies.length)) best = { rep, line, depth: d, ties: best?.depth === d ? best.ties + 1 : 1 };
      else if (d === best.depth) best.ties++;
    }
  }
  if (!best || best.depth < 2) return null;
  const { line, depth } = best;
  best.ambiguous = best.ties > 1;
  if (depth < line.plies.length && depth < moves.length) {
    const p = line.plies[depth];
    best.deviation = { ply: depth, by: p.color === userColor ? 'tú' : 'rival', played: moves[depth], expected: p.san };
  }
  return best;
}
