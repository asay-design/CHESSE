// El profesor más allá de la táctica: estructuras de peones y planes, tipo de
// final y técnica que toca, y comparación con tu repertorio. Todo con reglas
// sobre la posición (sin motor ni IA): cada consejo enlaza a su lección.
import { Chess } from './util.js';
import { matchGame } from './book.js';

const FILES = 'abcdefgh';
const VAL = { q: 9, r: 5, b: 3, n: 3 };

function scan(fen) {
  const c = new Chess(fen, { skipValidation: true });
  const P = { w: [], b: [] }, pieces = { w: [], b: [] }, king = {};
  for (const row of c.board()) for (const p of row) {
    if (!p) continue;
    const f = FILES.indexOf(p.square[0]), r = +p.square[1];
    if (p.type === 'p') P[p.color].push({ f, r, sq: p.square });
    else if (p.type === 'k') king[p.color] = { f, r, sq: p.square };
    else pieces[p.color].push({ type: p.type, f, r, sq: p.square, light: (f + r) % 2 === 0 }); // a1 es oscura
  }
  const np = (col) => pieces[col].reduce((s, x) => s + VAL[x.type], 0);
  return { P, pieces, king, np };
}

const opp = (c) => (c === 'w' ? 'b' : 'w');
const ahead = (col, a, b) => (col === 'w' ? a > b : a < b);

function passed(s, col, p) {
  return !s.P[opp(col)].some((q) => Math.abs(q.f - p.f) <= 1 && ahead(col, q.r, p.r));
}
function isolated(s, col, p) {
  return !s.P[col].some((q) => Math.abs(q.f - p.f) === 1);
}

// ------------------------------------------------------------------ estructuras
/**
 * Rasgos de la estructura de peones y del enroque, desde el punto de vista de `me`.
 * [{ key, title, text, lesson }]
 */
export function structures(fen, me) {
  const s = scan(fen);
  const them = opp(me);
  const out = [];
  const name = (col) => (col === me ? 'Tienes' : 'El rival tiene');

  // peón aislado en la columna d (estructura de la Panov / Dama)
  for (const col of [me, them]) {
    const d = s.P[col].find((p) => p.f === 3 && isolated(s, col, p));
    if (d && s.pieces[col].length >= 3) {
      out.push(col === me
        ? { key: 'iqp-me', title: 'Tienes un peón aislado', text: `Tu peón de ${d.sq} está aislado. Con muchas piezas te da espacio y casillas (e5, c5): ataca. Evita cambiar piezas: en el final será débil.`, lesson: 'curso-c-panov' }
        : { key: 'iqp-them', title: 'El rival tiene un peón aislado', text: `Su peón de ${d.sq} está aislado: bloquéalo poniendo una pieza delante (mejor un caballo), cambia piezas y atácalo.`, lesson: 'curso-c-panov' });
      break;
    }
  }

  // ataque de minorías: menos peones en el flanco de dama (a-c) que el rival, peones d bloqueados
  const qs = (col) => s.P[col].filter((p) => p.f <= 2).length;
  const dMe = s.P[me].find((p) => p.f === 3), dThem = s.P[them].find((p) => p.f === 3);
  if (dMe && dThem && Math.abs(dMe.r - dThem.r) === 1 && qs(me) === 2 && qs(them) === 3 && s.pieces[me].length >= 3) {
    out.push({ key: 'minority', title: 'Ataque de minorías', text: 'Tienes dos peones contra tres en el flanco de dama: avanza el peón b (b4-b5 o …b5-b4) para crear una debilidad en su estructura.', lesson: 'curso-c-cambio' });
  }

  // enroques opuestos con damas
  const hasQ = (col) => s.pieces[col].some((x) => x.type === 'q');
  if (s.king.w && s.king.b && hasQ('w') && hasQ('b')) {
    const side = (k) => (k.f >= 6 ? 'k' : k.f <= 2 ? 'q' : null);
    const a = side(s.king.w), b = side(s.king.b);
    if (a && b && a !== b) out.push({ key: 'opposite', title: 'Enroques opuestos', text: 'Cada rey está en un flanco: es una carrera. Lanza tus peones contra su enroque y abre líneas antes que él.', lesson: 'ataque-rey' });
  }

  // peones pasados
  for (const col of [me, them]) {
    const pp = s.P[col].filter((p) => passed(s, col, p)).sort((x, y) => (col === 'w' ? y.r - x.r : x.r - y.r))[0];
    if (pp && (col === 'w' ? pp.r >= 4 : pp.r <= 5)) {
      out.push(col === me
        ? { key: 'passed-me', title: 'Tienes un peón pasado', text: `Tu peón de ${pp.sq} es pasado: empújalo con el apoyo de tus piezas. «Los peones pasados deben avanzar».`, lesson: 'peones-estructura' }
        : { key: 'passed-them', title: 'El rival tiene un peón pasado', text: `Su peón de ${pp.sq} es pasado: bloquéalo con una pieza justo delante (un caballo es ideal) antes de que avance.`, lesson: 'peones-estructura' });
      break;
    }
  }

  // alfil malo: un solo alfil y 3+ peones propios del centro en casillas de su color
  const bishops = s.pieces[me].filter((x) => x.type === 'b');
  if (bishops.length === 1) {
    const bl = bishops[0].light;
    const same = s.P[me].filter((p) => p.f >= 2 && p.f <= 5 && ((p.f + p.r) % 2 === 0) === bl).length;
    if (same >= 3) out.push({ key: 'bad-bishop', title: 'Tu alfil es malo', text: 'Muchos de tus peones centrales están en casillas del color de tu alfil y le quitan diagonales. Cámbialo o cambia tus peones de color.', lesson: 'alfil-caballo' });
  }

  // peones doblados o aislados propios (solo si no hay nada más importante)
  if (!out.length) {
    const files = {};
    for (const p of s.P[me]) files[p.f] = (files[p.f] || 0) + 1;
    const dbl = Object.keys(files).find((f) => files[f] > 1);
    if (dbl != null) out.push({ key: 'doubled', title: 'Peones doblados', text: `Tienes peones doblados en la columna ${FILES[dbl]}: no se defienden entre sí. Evita los cambios que los dejen expuestos.`, lesson: 'peones-estructura' });
  }
  return out;
}

// ------------------------------------------------------------------ finales
/**
 * Tipo de final y técnica, desde el punto de vista de `me`, o null si no es un final.
 * { key, title, text, lesson }
 */
export function endgame(fen, me) {
  const s = scan(fen);
  const them = opp(me);
  const npMe = s.np(me), npThem = s.np(them);
  const types = (col) => s.pieces[col].map((x) => x.type).sort().join('');
  const tMe = types(me), tThem = types(them);
  const pMe = s.P[me].length, pThem = s.P[them].length;
  const hasQ = tMe.includes('q') || tThem.includes('q');
  if (npMe + npThem > 16 || (hasQ && npMe + npThem > 18)) return null;

  // rey solo
  if (!s.pieces[them].length && !pThem && npMe >= 5) {
    if (tMe.includes('q')) return { key: 'mate-q', title: 'Mate con dama', text: 'El rey rival está solo. Encierra su rey en una caja cada vez más pequeña, acerca tu rey y da mate. ¡Cuidado con el ahogado!', lesson: 'final-dama' };
    if (tMe.includes('r')) return { key: 'mate-r', title: 'Mate con torre', text: 'El rey rival está solo. Córtalo con la torre, acerca tu rey y empújalo al borde con la oposición.', lesson: 'final-torre' };
  }
  if (!s.pieces[me].length && !pMe && npThem >= 5) return { key: 'mate-def', title: 'Te quedas con el rey solo', text: 'Mantén tu rey en el centro el mayor tiempo posible y busca el ahogado si el rival se descuida.', lesson: 'final-dama' };

  // alfil del color equivocado con peones de torre
  for (const col of [me, them]) {
    const o = opp(col);
    const ps = s.P[col];
    if (types(col) === 'b' && !s.pieces[o].length && !s.P[o].length && ps.length && ps.every((p) => p.f === ps[0].f) && (ps[0].f === 0 || ps[0].f === 7)) {
      const promo = FILES[ps[0].f] + (col === 'w' ? 8 : 1);
      const promoLight = (ps[0].f + (col === 'w' ? 8 : 1)) % 2 === 0;
      if (s.pieces[col][0].light !== promoLight) {
        return col === me
          ? { key: 'wrong-b', title: 'Alfil del color equivocado', text: `Tu alfil no controla ${promo}: si el rey rival llega a la esquina son tablas. Impide que llegue (córtalo con el rey y el alfil).`, lesson: 'finales-alfiles' }
          : { key: 'wrong-b-def', title: 'Alfil del color equivocado', text: `Su alfil no controla ${promo}: lleva tu rey a esa esquina y no salgas de ella. ¡Son tablas!`, lesson: 'finales-alfiles' };
      }
    }
  }

  // solo reyes y peones
  if (!npMe && !npThem) {
    if (pMe + pThem === 1) {
      return pMe
        ? { key: 'kp', title: 'Rey y peón contra rey', text: 'Lleva tu rey delante del peón, a una casilla clave, ganando la oposición. Si el rey rival ya está lejos, comprueba la regla del cuadrado y corre con el peón.', lesson: 'casillas-clave' }
        : { key: 'kp-def', title: 'Defiendes rey contra rey y peón', text: 'Pon tu rey delante del peón y mantén la oposición: así se hacen tablas.', lesson: 'oposicion' };
    }
    const far = s.P[me].find((p) => passed(s, me, p) && s.P[them].every((q) => Math.abs(q.f - p.f) >= 3));
    if (far) return { key: 'outside', title: 'Peón pasado alejado', text: `Tu peón de ${far.sq} está lejos de los demás: empújalo para desviar al rey rival y, mientras, come peones con tu rey en el otro flanco.`, lesson: 'peon-alejado' };
    return { key: 'pawns', title: 'Final de peones', text: 'El rey es una pieza de ataque: llévalo al centro. Cuenta cada carrera (regla del cuadrado) y busca la oposición o el zugzwang.', lesson: 'finales-peones' };
  }

  // torre contra torre
  if (tMe === 'r' && tThem === 'r') {
    if (pMe + pThem <= 2 && pMe > pThem) return { key: 'rook-up', title: 'Final de torres con un peón de más', text: 'Corta al rey rival con tu torre. Si llegas a la posición de Lucena (tu rey delante del peón en séptima), construye el puente: torre a la cuarta fila.', lesson: 'lucena' };
    if (pMe + pThem <= 2 && pThem > pMe) return { key: 'rook-def', title: 'Defiendes un final de torres', text: 'Defensa de Philidor: tu rey delante del peón y tu torre en tu tercera fila. Cuando el peón avance, torre atrás y jaques desde lejos.', lesson: 'philidor' };
    return { key: 'rooks', title: 'Final de torres', text: 'Torre activa (mejor detrás de los peones pasados) y rey activo. Una torre pasiva que solo defiende suele perder.', lesson: 'lucena' };
  }

  // alfiles de distinto color
  if (tMe === 'b' && tThem === 'b' && s.pieces[me][0].light !== s.pieces[them][0].light) {
    return { key: 'ocb', title: 'Alfiles de distinto color', text: pMe >= pThem ? 'Son muy tablas: para ganar necesitas dos peones pasados bien separados.' : 'Buenas noticias: son muy tablas. Bloquea sus peones en casillas del color de tu alfil.', lesson: 'finales-alfiles' };
  }
  // alfil contra caballo
  if ((tMe === 'b' && tThem === 'n') || (tMe === 'n' && tThem === 'b')) {
    return { key: 'bn', title: 'Alfil contra caballo', text: tMe === 'b' ? 'Tu alfil prefiere peones en los dos flancos: abre el juego y crea un segundo frente.' : 'Tu caballo prefiere posiciones cerradas: fija sus peones en casillas del color de su alfil.', lesson: 'alfil-caballo' };
  }
  if (!hasQ && npMe <= 6 && npThem <= 6) return { key: 'minor', title: 'Final de piezas menores', text: 'Activa el rey y crea un peón pasado. A menudo decide un zugzwang.', lesson: 'zugzwang' };
  return null;
}

// ------------------------------------------------------------------ repertorio
/**
 * Comparación de una partida con tu repertorio.
 * { line, rep, depth, deviation?, complete } o null.
 */
export function repertoireCheck(game) {
  if (game.startFen || !game.userColor || !game.moves?.length) return null;
  const m = matchGame(game.moves, game.userColor);
  if (!m) return null;
  return { ...m, complete: !m.deviation && m.depth >= m.line.plies.length };
}

// ------------------------------------------------------------------ resumen de una partida
/** Estructuras (en el medio juego) y primer final de una partida, desde el lado `me`. */
export function gameInsights(fens, me) {
  const seen = new Map();
  let end = null;
  for (let i = 1; i < fens.length; i++) {
    if (!end) {
      const e = endgame(fens[i], me);
      if (e) { end = { ...e, ply: i }; continue; }
    } else continue;
    if (i % 4 || i < 14) continue;
    for (const st of structures(fens[i], me)) if (!seen.has(st.key)) seen.set(st.key, { ...st, ply: i });
  }
  return { structures: [...seen.values()].slice(0, 3), endgame: end };
}
