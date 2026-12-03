// "Profesor" local: explica cada jugada con reglas a partir de las líneas de
// Stockfish (mates, material colgado, ataques dobles, principios de apertura).
// No usa ningún LLM: todo se calcula en el dispositivo.
import { Chess, PIECE_NAMES, PIECE_ARTICLE, VALUES, tryMove, uciLineToSan, materialSwing, materialWord, forkTargets, attackedBy, formatEval } from './util.js';
import { san as fmtSan, line as fmtLine } from './notation.js';
import { themeName } from './themes.js';
import { narrate, narrateAgainst, motifName } from './combo.js';
import { explainDiff, settle } from './evalterms.js';

// motivo principal de una combinación → etiqueta del profesor (para el resumen y la lección)
const AGAINST = { fork: 'forkAgainst', pin: 'pinAgainst', skewer: 'pinAgainst', discoveredAttack: 'discAgainst', discoveredCheck: 'discAgainst', doubleCheck: 'discAgainst',
  deflection: 'deflAgainst', attraction: 'deflAgainst', capturingDefender: 'defenderAgainst', intermezzo: 'intermezzoAgainst', trappedPiece: 'trappedAgainst' };
const MISSED = { fork: 'missedFork', pin: 'missedPin', skewer: 'missedPin', discoveredAttack: 'missedDisc', discoveredCheck: 'missedDisc', doubleCheck: 'missedDisc',
  deflection: 'missedDefl', attraction: 'missedDefl', capturingDefender: 'missedDefender', intermezzo: 'missedIntermezzo', sacrifice: 'missedCombo', quietMove: 'missedCombo', trappedPiece: 'missedWin' };
const TACTICAL = new Set(Object.keys(MISSED).concat(['backRankMate', 'smotheredMate', 'hangingPiece', 'xRayAttack']));

/** Línea con números («14…Cd3 15.Dd2 Cxb2») de los pasos de una narración. */
const stepLine = (N, max = 6) => N.steps.slice(0, max).map((s, i) => (i === 0 || s.label.includes('.') && !s.label.includes('…') ? s.label : s.label.replace(/^\d+…/, ''))).join(' ');

const BAD = new Set(['imprecision', 'error', 'grave']);

function pieceDesc(p, sq) { return `${PIECE_ARTICLE[p.type]} ${PIECE_NAMES[p.type]} de ${sq}`; }

function listTargets(targets) {
  const names = targets.map((t) => (t.type === 'k' ? 'el rey' : `${PIECE_ARTICLE[t.type]} ${PIECE_NAMES[t.type]}`));
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names.at(-1) : names[0];
}

/**
 * ctx: { fenBefore, fenAfter, uci, sanPlayed, mover, cls, loss, evBefore, evAfter (POV del que mueve),
 *        bestLine (uci[]), refLine (uci[] respuesta del rival), prevCls, ply, piece, moveFrom,
 *        moverHistory (jugadas previas del mismo bando, verbose), opening }
 * Devuelve { text, tags }
 */
export function explainMove(ctx) {
  const tags = [];
  const parts = [];
  const best = ctx.bestLine?.[0];
  const bestSans = best ? uciLineToSan(ctx.fenBefore, ctx.bestLine, 6) : [];
  const bestSan = bestSans[0];
  const after = new Chess(ctx.fenAfter);

  if (after.isCheckmate()) return { text: '¡Jaque mate!', tags };

  if (ctx.cls === 'teorica') {
    return { text: ctx.opening ? `Jugada de teoría: ${ctx.opening.name} (${ctx.opening.eco}).` : 'Jugada de teoría.', tags };
  }

  const prevBad = ctx.prevCls === 'error' || ctx.prevCls === 'grave';

  // --- mates ---
  const evB = ctx.evBefore, evA = ctx.evAfter;
  if (evB?.mate > 0 && !(evA?.mate > 0)) {
    tags.push('missedMate');
    const N = narrate(ctx.fenBefore, ctx.bestLine || [], { maxPlies: evB.mate * 2 - 1 });
    const name = N?.main && N.main !== 'mate' ? ` (${motifName(N.main).toLowerCase()})` : '';
    parts.push(`Había mate en ${evB.mate}${name}: ${fmtLine(ctx.fenBefore, bestSans.slice(0, evB.mate * 2 - 1))}.`);
  } else if (evA?.mate < 0 && !(evB?.mate < 0)) {
    tags.push('allowedMate');
    const ref = uciLineToSan(ctx.fenAfter, ctx.refLine || [], Math.abs(evA.mate) * 2 - 1);
    const N = narrateAgainst(ctx.fenAfter, ctx.refLine || [], { maxPlies: Math.abs(evA.mate) * 2 - 1 });
    const name = N?.main && N.main !== 'mate' ? ` (${motifName(N.main).toLowerCase()})` : '';
    parts.push(`Esta jugada permite mate en ${Math.abs(evA.mate)}${name}: ${fmtLine(ctx.fenAfter, ref)}.`);
    if (bestSan) parts.push(`Había que jugar ${fmtSan(bestSan)}.`);
  } else if (evA?.mate > 0 && ctx.cls !== 'grave') {
    parts.push(ctx.cls === 'brillante' ? `¡Brillante! Un sacrificio que fuerza mate en ${evA.mate}.` : `¡Fuerza mate en ${evA.mate}!`);
  }

  if (!parts.length && BAD.has(ctx.cls)) {
    const swingPlayed = materialSwing(ctx.fenBefore, [ctx.uci, ...(ctx.refLine || [])], ctx.mover, 9);
    const swingBest = materialSwing(ctx.fenBefore, ctx.bestLine || [], ctx.mover, 9);
    if (prevBad) { tags.push('missedPunish'); parts.push('El rival acababa de fallar y no se aprovechó.'); }

    let told = false;
    if (swingPlayed <= -1 && swingBest > swingPlayed) {
      // se pierde material: la refutación entera, con sus motivos
      const N = narrateAgainst(ctx.fenAfter, ctx.refLine || [], { maxPlies: 9 });
      if (N?.main && TACTICAL.has(N.main) && N.main !== 'hangingPiece' && N.main !== 'quietMove') {
        told = true;
        tags.push(AGAINST[N.main] || 'hanging');
        parts.push(`El rival lo castiga: ${N.summary}${N.steps.length > 2 ? ` La línea: ${stepLine(N)}.` : ''}`);
        if (bestSan) parts.push(`Era mejor ${fmtSan(bestSan)}.`);
      }
    }
    if (told) {
      // ya explicado
    } else if (swingPlayed <= -1 && swingBest > swingPlayed) {
      // se pierde material: ¿cómo?
      const replyUci = ctx.refLine?.[0];
      const c = new Chess(ctx.fenAfter);
      const victimSq = replyUci ? replyUci.slice(2, 4) : null;
      const victim = victimSq ? c.get(victimSq) : null;
      const reply = replyUci ? tryMove(c, replyUci) : null;
      const fork = reply ? forkTargets(c.fen(), reply.to).filter((t) => t.type !== 'p') : [];
      if (reply && fork.length >= 2) {
        tags.push('forkAgainst');
        parts.push(`La respuesta ${fmtSan(reply.san)} es un ataque doble sobre ${listTargets(fork)}: se pierde ${materialWord(swingPlayed - Math.min(0, swingBest))}.`);
      } else if (reply && victim && reply.captured) {
        tags.push('hanging');
        const own = victimSq === ctx.uci.slice(2, 4);
        parts.push(own
          ? `${cap(PIECE_ARTICLE[victim.type] + ' ' + PIECE_NAMES[victim.type])} que se acaba de mover a ${victimSq} queda sin defensa suficiente: tras ${fmtSan(reply.san)} se pierde ${materialWord(swingPlayed - Math.min(0, swingBest))}.`
          : `Tras esta jugada, ${pieceDesc(victim, victimSq)} queda sin protección suficiente: ${fmtSan(reply.san)} gana ${materialWord(swingPlayed - Math.min(0, swingBest))}.`);
      } else if (reply) {
        tags.push('hanging');
        const ref = uciLineToSan(ctx.fenAfter, ctx.refLine, 5);
        parts.push(`Tras ${fmtLine(ctx.fenAfter, ref)} se pierde ${materialWord(swingPlayed - Math.min(0, swingBest))}.`);
      }
      if (bestSan) parts.push(`Era mejor ${fmtSan(bestSan)}.`);
    } else if (swingBest >= swingPlayed + 1 && bestSan && (() => {
      // se dejó escapar una combinación: la explicamos entera
      const N = narrate(ctx.fenBefore, ctx.bestLine || [], { maxPlies: 9 });
      if (!N?.main || !TACTICAL.has(N.main) || N.main === 'hangingPiece') return false;
      tags.push(MISSED[N.main] || 'missedWin');
      parts.push(`Se te escapó una combinación: ${N.summary}${N.steps.length > 2 ? ` La combinación: ${stepLine(N)}.` : ''}`);
      return true;
    })()) {
      // ya explicado
    } else if (swingBest >= swingPlayed + 1 && bestSan) {
      // se dejó escapar material
      const c = new Chess(ctx.fenBefore);
      const m = tryMove(c, best);
      const fork = m ? forkTargets(c.fen(), m.to).filter((t) => t.type !== 'p') : [];
      if (fork.length >= 2) {
        tags.push('missedFork');
        parts.push(`${fmtSan(bestSan)} era un ataque doble sobre ${listTargets(fork)} que ganaba ${materialWord(swingBest - swingPlayed)}.`);
      } else {
        tags.push('missedWin');
        parts.push(`Había ${fmtLine(ctx.fenBefore, bestSans.slice(0, 3))}, que ganaba ${materialWord(swingBest - swingPlayed)}.`);
      }
    } else if (bestSan) {
      tags.push('positional');
      const why = whyMove(ctx.fenBefore, ctx.bestLine);
      parts.push(`Era mejor ${fmtSan(bestSan)}${why ? ', que ' + why : ''} (${formatEval(whitePov(evB, ctx.mover))} en vez de ${formatEval(whitePov(evA, ctx.mover))}).`);
      // en qué se nota en la posición: la evaluación desglosada tras las dos líneas
      try {
        const d = explainDiff(settle(ctx.fenBefore, ctx.bestLine, 4), settle(ctx.fenBefore, [ctx.uci, ...(ctx.refLine || [])], 4), ctx.mover);
        if (d.length) parts.push(`Con la mejor, ${d.slice(0, 2).map((x) => x.text).join(' y ')}.`);
      } catch (e) { console.warn(e); }
      if (bestSans.length >= 3) parts.push(`La idea: ${fmtLine(ctx.fenBefore, bestSans.slice(0, 4))}.`);
    }
    const tip = openingTip(ctx);
    if (tip) { tags.push(tip.tag); parts.push('Consejo: ' + tip.text); }
  }

  if (!parts.length) {
    switch (ctx.cls) {
      case 'brillante': parts.push('¡Brillante! Se entrega material y la posición lo justifica.'); break;
      case 'unica': parts.push('¡Gran jugada! Era la única buena: las demás empeoraban mucho.'); break;
      case 'mejor': parts.push(prevBad ? '¡Bien visto! Castigas el error del rival con la mejor jugada.' : 'La mejor jugada.'); if (prevBad) tags.push('punish'); break;
      case 'excelente': parts.push('Excelente, casi tan buena como la mejor' + (bestSan ? ` (${fmtSan(bestSan)}).` : '.')); break;
      case 'buena': parts.push('Buena jugada.' + (bestSan ? ` La mejor era ${fmtSan(bestSan)}.` : '')); break;
      default: parts.push(bestSan ? `La mejor era ${fmtSan(bestSan)}.` : '');
    }
  }
  return { text: parts.join(' '), tags };
}

function cap(s) { return s[0].toUpperCase() + s.slice(1); }

function whitePov(ev, mover) {
  if (!ev) return ev;
  const s = mover === 'w' ? 1 : -1;
  return ev.mate != null ? { mate: ev.mate * s } : { cp: ev.cp * s };
}

function openingTip(ctx) {
  if (ctx.ply > 24) return null;
  const p = ctx.piece;
  if (p === 'q' && ctx.ply < 14) return { tag: 'earlyQueen', text: 'sacar la dama tan pronto suele costar tiempos: el rival la ataca mientras desarrolla sus piezas.' };
  if (p === 'k' && !/^O-O/.test(ctx.sanPlayed)) return { tag: 'kingMoved', text: 'mover el rey en la apertura pierde el derecho a enrocar y lo deja expuesto.' };
  if (p === 'p' && (ctx.moveFrom === 'f2' || ctx.moveFrom === 'f7')) return { tag: 'fPawn', text: 'mover el peón f al principio debilita la diagonal que lleva a tu rey.' };
  if (p !== 'p' && ctx.moverHistory?.some((m) => m.to === ctx.moveFrom && m.piece === p)) {
    return { tag: 'samePiece', text: 'mover la misma pieza dos veces en la apertura retrasa el desarrollo del resto.' };
  }
  return null;
}

// ---------- resumen de la partida ----------
const TIP_INFO = {
  hanging: { theme: 'hangingPiece', text: (n) => `Perdiste material por piezas mal defendidas ${n} ${n === 1 ? 'vez' : 'veces'}. Antes de jugar, pregúntate: ¿qué ataca el rival después de mi jugada?` },
  forkAgainst: { theme: 'fork', text: (n) => `Te hicieron ${n} ${n === 1 ? 'ataque doble' : 'ataques dobles'}. Vigila las casillas desde las que un caballo o la dama atacan dos piezas a la vez.` },
  missedMate: { theme: 'mateIn2', text: (n) => `Se te escaparon ${n} ${n === 1 ? 'mate' : 'mates'}. Busca siempre jaques, capturas y amenazas, en ese orden.` },
  allowedMate: { theme: 'backRankMate', text: (n) => `Permitiste ${n} ${n === 1 ? 'mate' : 'mates'}. Antes de cada jugada, revisa qué jaques tiene el rival.` },
  missedWin: { theme: 'advantage', text: (n) => `No aprovechaste ${n} ${n === 1 ? 'ocasión' : 'ocasiones'} de ganar material. Comprueba las jugadas forzantes en cada turno.` },
  missedFork: { theme: 'fork', text: (n) => `Tuviste ${n} ${n === 1 ? 'ataque doble' : 'ataques dobles'} sin jugar.` },
  missedPunish: { theme: 'hangingPiece', text: (n) => `${n === 1 ? 'Una vez' : n + ' veces'} el rival falló y no lo castigaste. Cuando el rival juega, pregúntate qué ha dejado sin defender.` },
  earlyQueen: { theme: 'opening', text: () => 'Desarrolla caballos y alfiles antes de sacar la dama.' },
  kingMoved: { theme: 'opening', text: () => 'Enroca pronto y evita mover el rey en la apertura.' },
  samePiece: { theme: 'opening', text: () => 'En la apertura, desarrolla una pieza distinta en cada jugada.' },
  fPawn: { theme: 'attackingF2F7', text: () => 'Cuidado con mover el peón f: abre camino hacia tu rey.' },
  pinAgainst: { theme: 'pin', text: (n) => `Te ganaron material con clavadas o enfiladas ${n} ${n === 1 ? 'vez' : 'veces'}. Cuidado con dejar piezas en la misma línea que tu rey o tu dama.` },
  discAgainst: { theme: 'discoveredAttack', text: (n) => `Sufriste ${n} ${n === 1 ? 'ataque' : 'ataques'} a la descubierta. Mira qué pieza rival está detrás de otra que puede moverse.` },
  deflAgainst: { theme: 'deflection', text: (n) => `${n === 1 ? 'Una vez' : n + ' veces'} te desviaron o atrajeron una pieza clave. Antes de capturar o salir del jaque, piensa qué dejas de defender.` },
  defenderAgainst: { theme: 'capturingDefender', text: (n) => `Te eliminaron un defensor ${n} ${n === 1 ? 'vez' : 'veces'}. Si una pieza sostiene a otra, no la dejes sola.` },
  intermezzoAgainst: { theme: 'intermezzo', text: (n) => `Te sorprendieron con ${n} ${n === 1 ? 'jugada intermedia' : 'jugadas intermedias'}. En los cambios, busca jaques y amenazas antes de recapturar.` },
  trappedAgainst: { theme: 'trappedPiece', text: (n) => `Te atraparon ${n} ${n === 1 ? 'pieza' : 'piezas'}. Antes de llevar una pieza lejos, comprueba que tiene casillas de retirada.` },
  missedPin: { theme: 'pin', text: (n) => `No viste ${n} ${n === 1 ? 'clavada o enfilada' : 'clavadas o enfiladas'} que ganaban material.` },
  missedDisc: { theme: 'discoveredAttack', text: (n) => `Se te escaparon ${n} ${n === 1 ? 'descubierta' : 'descubiertas'}. Busca piezas tuyas que tapan a una torre, un alfil o la dama.` },
  missedDefl: { theme: 'deflection', text: (n) => `Se te escaparon ${n} ${n === 1 ? 'desviación' : 'desviaciones'}. Pregúntate qué defiende cada pieza rival y cómo obligarla a irse.` },
  missedDefender: { theme: 'capturingDefender', text: (n) => `${n === 1 ? 'Una vez' : n + ' veces'} podías eliminar al defensor y ganar lo que defendía.` },
  missedIntermezzo: { theme: 'intermezzo', text: (n) => `Tuviste ${n} ${n === 1 ? 'jugada intermedia' : 'jugadas intermedias'} sin jugar.` },
  missedCombo: { theme: 'sacrifice', text: (n) => `Se te escaparon ${n} ${n === 1 ? 'combinación' : 'combinaciones'} con sacrificio o jugada tranquila. Calcula también las jugadas que parecen perder material.` },
  positional: { theme: 'quietMove', text: (n) => `${n} ${n === 1 ? 'jugada' : 'jugadas'} sin táctica pero imprecisas: piensa en mejorar tu peor pieza y en los planes del medio juego.` },
};

export function summarize(moves, side) {
  const counts = {};
  for (const m of moves) {
    if (side && m.color !== side) continue;
    for (const t of m.tags || []) counts[t] = (counts[t] || 0) + 1;
  }
  const tips = Object.entries(counts)
    .filter(([t]) => TIP_INFO[t])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t, n]) => ({ text: TIP_INFO[t].text(n), theme: TIP_INFO[t].theme, themeName: themeName(TIP_INFO[t].theme), lesson: TAG_LESSON[t] }));
  return tips;
}

// ---------- por qué es buena una jugada ----------
const CENTER = new Set(['d4', 'e4', 'd5', 'e5']);
const BIG_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5', 'c6', 'd6', 'e6', 'f6']);

function pieceName(t) { return `${PIECE_ARTICLE[t.type]} ${PIECE_NAMES[t.type]}`; }

/**
 * Describe en pocas palabras el propósito de la primera jugada de `line`
 * (amenazas, desarrollo, centro, columnas, rey activo, peón pasado…).
 */
export function whyMove(fen, line) {
  const c = new Chess(fen);
  const mover = c.turn();
  const opp = mover === 'w' ? 'b' : 'w';
  // piezas propias atacadas y mal defendidas antes de mover
  const hangingBefore = [];
  for (const p of c.board().flat()) {
    if (!p || p.color !== mover || p.type === 'k') continue;
    const att = c.attackers(p.square, opp);
    if (att.length && (c.attackers(p.square, mover).length === 0 || att.some((s) => VALUES[c.get(s).type] < VALUES[p.type]))) hangingBefore.push(p);
  }
  const m = tryMove(c, line[0]);
  if (!m) return '';
  if (/O-O/.test(m.san)) return 'pone el rey a salvo y conecta las torres';
  const reasons = [];
  if (c.isCheckmate()) return 'da jaque mate';
  // amenazas de la pieza movida
  const threats = attackedBy(c.fen(), m.to).filter((t) => t.type === 'k' || VALUES[t.type] > VALUES[m.piece] || c.attackers(t.square, opp).length === 0);
  const nonKing = threats.filter((t) => t.type !== 'k');
  if (c.inCheck() && nonKing.length) reasons.push(`da jaque y ataca ${pieceName(nonKing[0])}`);
  else if (nonKing.length >= 2) reasons.push(`ataca a la vez ${pieceName(nonKing[0])} y ${pieceName(nonKing[1])}`);
  else if (nonKing.length === 1 && !m.captured) reasons.push(`amenaza ${pieceName(nonKing[0])} de ${nonKing[0].square}`);
  else if (c.inCheck()) reasons.push('da jaque y gana tiempo');
  // salva o defiende piezas
  const saved = hangingBefore.find((p) => p.square === m.from);
  if (saved) reasons.push(`pone a salvo ${pieceName(saved)}`);
  else {
    const defended = hangingBefore.find((p) => p.square !== m.from && c.get(p.square) && c.attackers(p.square, mover).length > 0);
    if (defended) reasons.push(`defiende ${pieceName(defended)} de ${defended.square}`);
  }
  if (!reasons.length) {
    const minor = m.piece === 'n' || m.piece === 'b';
    const backRank = m.from[1] === (mover === 'w' ? '1' : '8');
    if (m.piece === 'p' && CENTER.has(m.to)) reasons.push('ocupa el centro');
    else if (minor && backRank && c.history().length < 30) reasons.push('desarrolla una pieza');
    else if (m.piece === 'n' && BIG_CENTER.has(m.to)) reasons.push('centraliza el caballo');
    else if (m.piece === 'r') {
      const file = m.to[0];
      const pawns = c.board().flat().filter((p) => p && p.type === 'p' && p.square[0] === file);
      if (!pawns.length) reasons.push('lleva la torre a una columna abierta');
      else if (!pawns.some((p) => p.color === mover)) reasons.push('lleva la torre a una columna semiabierta');
      else if (m.to[1] === (mover === 'w' ? '7' : '2')) reasons.push('mete la torre en la séptima fila');
    } else if (m.piece === 'k' && c.board().flat().filter((p) => p && p.type !== 'p' && p.type !== 'k').length <= 4) reasons.push('activa el rey: en el final es una pieza más');
    else if (m.piece === 'p') {
      const f = 'abcdefgh'.indexOf(m.to[0]);
      const r = +m.to[1];
      const ahead = (sq) => (mover === 'w' ? +sq[1] > r : +sq[1] < r);
      const blockers = c.board().flat().filter((p) => p && p.type === 'p' && p.color === opp && Math.abs('abcdefgh'.indexOf(p.square[0]) - f) <= 1 && ahead(p.square));
      if (!blockers.length) reasons.push('avanza el peón pasado');
    }
  }
  return reasons.slice(0, 2).join(' y ');
}

/** Lección del curso que trabaja cada tipo de error del profesor. */
export const TAG_LESSON = {
  hanging: 'colgadas', missedPunish: 'colgadas', missedWin: 'colgadas',
  forkAgainst: 'horquilla', missedFork: 'horquilla',
  missedMate: 'mate-en-2', allowedMate: 'pasillo',
  earlyQueen: 'principios', kingMoved: 'principios', samePiece: 'principios', fPawn: 'principios',
  positional: 'actividad',
  pinAgainst: 'clavada', missedPin: 'clavada', discAgainst: 'descubierta', missedDisc: 'descubierta',
  deflAgainst: 'desviacion', missedDefl: 'desviacion', defenderAgainst: 'defensor', missedDefender: 'defensor',
  intermezzoAgainst: 'intermedia', missedIntermezzo: 'intermedia', trappedAgainst: 'colgadas', missedCombo: 'combinaciones',
};
