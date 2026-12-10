// Mayhem: ajedrez con modificadores (estilo «roguelike»). Aquí van las reglas puras,
// sin pantalla, para que cada modificador nuevo se pueda probar aparte.
//
// Modificador 1, los dados. En tu turno puedes tirar dos dados (es opcional). Cada
// dado tiene una calavera en lugar del 1.
//   - un 6            → haces 2 jugadas seguidas
//   - dos 6           → haces 3 jugadas seguidas
//   - una calavera    → pierdes el turno y el rival hace 2 jugadas
//   - dos calaveras   → pierdes el turno y el rival hace 3 jugadas
//   - un 6 y una calavera → una de tus piezas hace una jugada al azar
//   - cualquier otra tirada → pierdes el turno
// Reglas para que el ajedrez siga siendo legal:
//   - En jaque no se tiran los dados: primero hay que salir del jaque.
//   - Si una jugada da jaque, la racha de jugadas se corta: el rival responde.
//   - Las jugadas extra del rival (por calaveras) son seguras: no se tiran dados en ellas.
import { Chess } from './util.js';

export const SKULL = 1;
export const FACES = [SKULL, 2, 3, 4, 5, 6];

/** Tira dos dados. `rnd` se puede cambiar para las pruebas. */
export function rollDice(rnd = Math.random) {
  return [FACES[Math.floor(rnd() * 6)], FACES[Math.floor(rnd() * 6)]];
}

/**
 * Qué pasa con una tirada. Devuelve
 * { kind, moves, rivalMoves, title, text }:
 *   moves: jugadas que haces tú ahora (0 = pierdes el turno)
 *   rivalMoves: jugadas que tendrá el rival en su próximo turno (1 = normal)
 *   kind: 'triple' | 'double' | 'skull2' | 'skull' | 'chaos' | 'lost'
 */
export function outcome([a, b]) {
  const sixes = (a === 6) + (b === 6);
  const skulls = (a === SKULL) + (b === SKULL);
  if (sixes === 2) return { kind: 'triple', moves: 3, rivalMoves: 1, title: '¡Doble seis!', text: 'Haces **3 jugadas** seguidas.' };
  if (skulls === 2) return { kind: 'skull2', moves: 0, rivalMoves: 3, title: '¡Dos calaveras!', text: 'Pierdes el turno y el rival hace **3 jugadas**.' };
  if (sixes && skulls) return { kind: 'chaos', moves: 0, rivalMoves: 1, title: '¡Caos!', text: 'Un 6 y una calavera: una de tus piezas hace **una jugada al azar**.' };
  if (sixes) return { kind: 'double', moves: 2, rivalMoves: 1, title: '¡Seis!', text: 'Haces **2 jugadas** seguidas.' };
  if (skulls) return { kind: 'skull', moves: 0, rivalMoves: 2, title: '¡Calavera!', text: 'Pierdes el turno y el rival hace **2 jugadas**.' };
  return { kind: 'lost', moves: 0, rivalMoves: 1, title: 'Sin suerte', text: 'Ni seis ni calavera: **pierdes el turno**.' };
}

/** Probabilidad de cada resultado (para enseñarla en la pantalla). */
export function odds() {
  const n = {};
  for (const a of FACES) for (const b of FACES) { const k = outcome([a, b]).kind; n[k] = (n[k] || 0) + 1; }
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / 36]));
}

/** La misma posición, pero le toca al otro bando (sin captura al paso). */
export function passTurn(fen) {
  const p = fen.split(' ');
  p[1] = p[1] === 'w' ? 'b' : 'w';
  p[3] = '-';
  if (p[1] === 'w') p[5] = String(+p[5] + 1);
  return p.join(' ');
}

/** ¿Se puede ceder el turno sin dejar una posición imposible? (el que mueve no puede estar en jaque) */
export function canPass(fen) {
  return !new Chess(fen).inCheck();
}

/** Jugada legal al azar del bando que mueve (UCI) o null. */
export function randomMove(fen, rnd = Math.random) {
  const legal = new Chess(fen).moves({ verbose: true });
  if (!legal.length) return null;
  const m = legal[Math.floor(rnd() * legal.length)];
  return m.from + m.to + (m.promotion || '');
}
