// Narrador de combinaciones (fase 8): explica una línea entera con los motivos
// que encuentra el anotador (tactics.js). Sirve para la línea que se te escapó,
// para la refutación de tu error y para la solución de un puzzle.
import { annotate, other } from './tactics.js';
import { Chess, PIECE_NAMES, PIECE_ARTICLE, materialWord } from './util.js';
import { san as fmtSan } from './notation.js';
import { whyMove } from './teacher.js';

const MOTIF = {
  mate: 'Mate', backRankMate: 'Mate del pasillo', smotheredMate: 'Mate de la coz', doubleCheck: 'Jaque doble',
  discoveredCheck: 'Jaque a la descubierta', discoveredAttack: 'Ataque a la descubierta', fork: 'Ataque doble', pin: 'Clavada',
  skewer: 'Enfilada', deflection: 'Desviación', attraction: 'Atracción', capturingDefender: 'Eliminar al defensor',
  intermezzo: 'Jugada intermedia', sacrifice: 'Sacrificio', trappedPiece: 'Pieza atrapada', hangingPiece: 'Pieza colgada',
  xRayAttack: 'Rayos X', promotion: 'Coronación', quietMove: 'Jugada tranquila', overloading: 'Sobrecarga',
};
export const motifName = (t) => MOTIF[t] || t;
// qué motivo «manda» al resumir una jugada
const ORDER = ['backRankMate', 'smotheredMate', 'mate', 'doubleCheck', 'deflection', 'attraction', 'capturingDefender', 'intermezzo',
  'discoveredCheck', 'discoveredAttack', 'skewer', 'fork', 'pin', 'trappedPiece', 'xRayAttack', 'sacrifice', 'hangingPiece', 'promotion', 'quietMove'];

const pn = (t) => `${PIECE_ARTICLE[t]} ${PIECE_NAMES[t]}`;
const pns = (p, sq) => (p.type === 'k' ? 'el rey' : `${pn(p.type)}${sq || p.square ? ' de ' + (sq || p.square) : ''}`);
const al = (t) => t.replace(/^el /, 'al ').replace(/^la /, 'a la ');
const fem = (t) => /^la /.test(t);
const list = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a.at(-1) : a[0] || '');

/** «23.Txe8+» o «23…Txe8+» según el turno de la posición. */
export function moveLabel(fen, san) {
  const [, turn, , , , full] = fen.split(' ');
  return `${full || 1}${turn === 'w' ? '.' : '…'}${fmtSan(san)}`;
}

/** Frase corta de lo que hace una jugada tuya según sus motivos. */
function phrase(P) {
  const I = P.info;
  const bits = [];
  const has = (t) => P.tags.includes(t);
  if (has('mate')) bits.push(has('backRankMate') ? 'mate del pasillo: el rey no tiene salida por sus propios peones' : has('smotheredMate') ? 'mate de la coz: el rey está rodeado por sus propias piezas' : 'jaque mate');
  else if (has('doubleCheck')) bits.push('jaque doble: el rey tiene que moverse');
  else if (has('discoveredCheck')) bits.push('jaque a la descubierta: al apartarse, otra pieza da jaque');
  if (has('deflection')) bits.push(`desviación: obliga ${al(pns(I.deflection.piece, I.deflection.from))} a dejar de vigilar ${I.deflection.square}`);
  if (has('attraction')) bits.push(`atracción: lleva ${I.attraction.piece === 'k' ? 'al rey' : pn(I.attraction.piece)} rival a ${I.attraction.square}, donde queda expuesto`);
  if (has('capturingDefender')) bits.push(`eliminas ${pns(I.capturingDefender.piece, I.capturingDefender.square)}, que defendía ${I.capturingDefender.target}`);
  if (has('intermezzo')) bits.push(`jugada intermedia: antes de recuperar en ${I.intermezzo.square}, metes una amenaza más fuerte`);
  if (has('discoveredAttack') && !has('discoveredCheck')) {
    const c = new Chess(P.after);
    const sl = c.get(I.discoveredAttack.slider), tg = c.get(I.discoveredAttack.target);
    bits.push(`descubierta: al apartarse ${pn(P.m.piece)}, ${sl ? 'tu ' + PIECE_NAMES[sl.type] : 'tu pieza'} de ${I.discoveredAttack.slider} ataca ${tg ? pns({ ...tg, square: I.discoveredAttack.target }) : I.discoveredAttack.target}`);
  }
  if (has('skewer')) bits.push(`enfilada: ${pns(I.skewer.front)} tiene que apartarse y cae ${pns(I.skewer.back, I.skewer.square)}`);
  if (has('fork')) bits.push(`ataque doble a ${list(I.fork.targets.map((t) => pns(t)))}`);
  if (has('pin')) bits.push(I.pin.kind === 'attack' ? `clavada: ${pns(I.pin.pinned)} no puede moverse sin dejar en jaque a su rey` : `clavada: atacas ${pns(I.pin.pinned)}, que no puede escapar`);
  if (has('trappedPiece')) { const t = pns(I.trappedPiece.piece, I.trappedPiece.square); bits.push(`${t} queda ${fem(t) ? 'atrapada' : 'atrapado'}: todas sus casillas están vigiladas`); }
  if (has('xRayAttack')) bits.push(`rayos X: recuperas en ${I.xRayAttack.square} a través de su pieza`);
  if (has('sacrifice')) bits.push(`sacrificio: entregas ${pn(P.m.piece)} a propósito`);
  if (has('hangingPiece')) bits.push(`te comes ${pn(I.hangingPiece.piece)}, que estaba sin defensa`);
  if (has('promotion')) bits.push('coronas');
  if (!bits.length) {
    if (has('check')) bits.push(P.m.captured ? `captura ${pn(P.m.captured)} con jaque` : 'jaque');
    else if (P.m.captured) bits.push(`captura ${pn(P.m.captured)}`);
    else {
      const w = whyMove(P.before, [P.uci]);
      bits.push(has('quietMove') ? `jugada tranquila${w ? ' que ' + w : ''}` : w || 'prepara la siguiente');
    }
  }
  return bits.slice(0, 2).join('; ').replace(/\ba el /g, 'al ');
}

// la misma frase dicha del rival («entregas» → «entrega»…)
const THIRD = [[/a través de su pieza/g, 'a través de \u0000'], [/tu pieza/g, 'su pieza'], [/\u0000/g, 'tu pieza'], [/\bentregas\b/g, 'entrega'], [/\bte comes\b/g, 'se come'],
  [/\bcoronas\b/g, 'corona'], [/\beliminas\b/g, 'elimina'], [/\bmetes\b/g, 'mete'], [/\brecuperas\b/g, 'recupera'], [/\batacas\b/g, 'ataca'],
  [/ rival a /g, ' a ']];
const third = (t) => THIRD.reduce((a, [re, r]) => a.replace(re, r), t);

function oppPhrase(P, prevMine) {
  const c = new Chess(P.before);
  const legal = c.moves().length;
  if (prevMine && prevMine.m.to === P.m.to && P.m.captured) return legal === 1 ? 'única: recaptura' : 'recaptura';
  if (legal === 1) return 'única jugada';
  if (c.inCheck()) return 'sale del jaque';
  return '';
}

/**
 * Explica una línea. fen: posición; pv: jugadas UCI. opts:
 *  pov: bando que hace la combinación (por defecto el que mueve)
 *  maxPlies: cuántas jugadas mirar
 * Devuelve { motifs:[nombres], main (tema principal), keyLabel, steps:[{label, mine, text}],
 *            result, summary (una frase con **negritas**), mate, gain } o null.
 */
export function narrate(fen, pv, { pov = null, maxPlies = 10, them = false, full = false } = {}) {
  if (!pv?.length) return null;
  let A;
  try { A = annotate(fen, pv, { pov, maxPlies }); } catch (e) { console.warn(e); return null; }
  if (!A.plies.length) return null;
  const steps = A.plies.map((P, i) => ({
    label: moveLabel(P.before, P.san), mine: P.mine,
    text: P.mine ? (them ? third(phrase(P)) : phrase(P)) : oppPhrase(P, A.plies[i - 1]),
  }));
  // hasta donde se decide: mate, o la jugada que deja el material ganado (más la respuesta)
  let cut = A.plies.length;
  if (!A.mate && A.win >= 0 && !full) cut = Math.min(A.plies.length, A.win + 1);
  const shown = steps.slice(0, cut);
  const mine = A.plies.filter((P) => P.mine);
  const main = ORDER.find((t) => A.themes.has(t)) || null;
  const K0 = A.plies[A.key];
  const keyMotif = ORDER.find((t) => !/[Mm]ate$/.test(t) && K0?.tags.includes(t)) || null;
  // sin motivo en la jugada clave: la jugada que tiene el motivo principal
  const K = keyMotif || !main ? K0 : A.plies.find((P) => P.mine && P.tags.includes(main)) || K0;
  const gain = A.mate ? null : matAt(A, cut);
  const result = A.mate ? (them ? `el rival da mate en ${A.mateIn}` : `jaque mate en ${A.mateIn}`)
    : gain >= 1 ? (them ? `el rival gana ${materialWord(gain)}` : `ganas ${materialWord(gain)}`) : '';
  const keyLabel = K ? moveLabel(K.before, K.san) : '';
  // la frase de la jugada clave, sin repetir el nombre del motivo
  const keyText = K ? (them ? third(phrase(K)) : phrase(K)) : '';
  const strip = (t, m) => t.replace(new RegExp('^' + motifName(m).toLowerCase() + ':\\s*'), '');
  let summary = '';
  if (A.mate) {
    const mateName = A.themes.has('backRankMate') ? 'Mate del pasillo' : A.themes.has('smotheredMate') ? 'Mate de la coz' : 'Mate';
    const who = them ? 'El rival tiene ' : '';
    summary = `${who}**${who ? mateName.toLowerCase() : mateName} en ${A.mateIn}**` + (keyMotif && A.mateIn > 1 ? `. La clave es **${keyLabel}** (${motifName(keyMotif).toLowerCase()}): ${strip(keyText, keyMotif)}.` : '.');
  } else if (keyMotif || main) {
    const m = keyMotif || main;
    summary = `**${motifName(m)}** con **${keyLabel}**${K?.tags.includes(m) ? ': ' + strip(keyText, m) : ''}${result ? ` → ${result}` : ''}.`;
  } else if (mine.length && result) summary = `Con **${keyLabel}** ${result}.`;
  return { motifs: ORDER.filter((t) => A.themes.has(t)).map(motifName), main: keyMotif || main, keyLabel, steps: shown, result, summary, mate: A.mate, gain, pov: A.pov };
}

function matAt(A, cut) {
  // material ganado por quien combina al final del tramo mostrado (si la respuesta recaptura, se cuenta)
  const c = new Chess(A.fen);
  let start = null, end = 0;
  const val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const mat = (ch) => ch.board().flat().reduce((t, p) => t + (p ? (p.color === A.pov ? 1 : -1) * val[p.type] : 0), 0);
  start = mat(c);
  const last = Math.min(A.plies.length, cut + 1);
  for (let i = 0; i < last; i++) c.move(A.plies[i].m);
  end = mat(c);
  return end - start;
}

/** Texto de varios renglones (para paneles): resumen y cada paso. */
export function narrateText(N, { steps = true } = {}) {
  if (!N) return '';
  const lines = [N.summary];
  if (steps) for (const s of N.steps) lines.push(`${s.mine ? '• ' : '   '}**${s.label}**${s.text ? ' — ' + s.text : ''}`);
  return lines.filter(Boolean).join('\n');
}

/** Para una línea del rival (la refutación de tu error): el que combina es él. */
export function narrateAgainst(fenAfter, pv, opts = {}) {
  const c = new Chess(fenAfter);
  return narrate(fenAfter, pv, { ...opts, pov: c.turn(), them: true });
}

export { other };
