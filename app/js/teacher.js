// "Profesor" local: explica cada jugada con reglas a partir de las líneas de
// Stockfish (mates, material colgado, ataques dobles, principios de apertura).
// No usa ningún LLM: todo se calcula en el dispositivo.
import { Chess, PIECE_NAMES, PIECE_ARTICLE, tryMove, uciLineToSan, materialSwing, materialWord, forkTargets, formatEval } from './util.js';
import { san as fmtSan, line as fmtLine } from './notation.js';
import { themeName } from './themes.js';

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
    parts.push(`Había mate en ${evB.mate}: ${fmtLine(ctx.fenBefore, bestSans.slice(0, evB.mate * 2 - 1))}.`);
  } else if (evA?.mate < 0 && !(evB?.mate < 0)) {
    tags.push('allowedMate');
    const ref = uciLineToSan(ctx.fenAfter, ctx.refLine || [], Math.abs(evA.mate) * 2 - 1);
    parts.push(`Esta jugada permite mate en ${Math.abs(evA.mate)}: ${fmtLine(ctx.fenAfter, ref)}.`);
    if (bestSan) parts.push(`Había que jugar ${fmtSan(bestSan)}.`);
  } else if (evA?.mate > 0 && ctx.cls !== 'grave') {
    parts.push(ctx.cls === 'brillante' ? `¡Brillante! Un sacrificio que fuerza mate en ${evA.mate}.` : `¡Fuerza mate en ${evA.mate}!`);
  }

  if (!parts.length && BAD.has(ctx.cls)) {
    const swingPlayed = materialSwing(ctx.fenBefore, [ctx.uci, ...(ctx.refLine || [])], ctx.mover, 9);
    const swingBest = materialSwing(ctx.fenBefore, ctx.bestLine || [], ctx.mover, 9);
    if (prevBad) { tags.push('missedPunish'); parts.push('El rival acababa de fallar y no se aprovechó.'); }

    if (swingPlayed <= -1 && swingBest > swingPlayed) {
      // se pierde material: ¿cómo?
      const replyUci = ctx.refLine?.[0];
      const c = new Chess(ctx.fenAfter);
      const victimSq = replyUci ? replyUci.slice(2, 4) : null;
      const victim = victimSq ? c.get(victimSq) : null;
      const reply = replyUci ? tryMove(c, replyUci) : null;
      const fork = reply ? forkTargets(c.fen(), reply.to) : [];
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
    } else if (swingBest >= swingPlayed + 1 && bestSan) {
      // se dejó escapar material
      const c = new Chess(ctx.fenBefore);
      const m = tryMove(c, best);
      const fork = m ? forkTargets(c.fen(), m.to) : [];
      if (fork.length >= 2) {
        tags.push('missedFork');
        parts.push(`${fmtSan(bestSan)} era un ataque doble sobre ${listTargets(fork)} que ganaba ${materialWord(swingBest - swingPlayed)}.`);
      } else {
        tags.push('missedWin');
        parts.push(`Había ${fmtLine(ctx.fenBefore, bestSans.slice(0, 3))}, que ganaba ${materialWord(swingBest - swingPlayed)}.`);
      }
    } else if (bestSan) {
      tags.push('positional');
      parts.push(`Era mejor ${fmtSan(bestSan)} (${formatEval(whitePov(evB, ctx.mover))} en vez de ${formatEval(whitePov(evA, ctx.mover))}).`);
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
    .map(([t, n]) => ({ text: TIP_INFO[t].text(n), theme: TIP_INFO[t].theme, themeName: themeName(TIP_INFO[t].theme) }));
  return tips;
}
