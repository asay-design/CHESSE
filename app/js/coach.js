// Profesor durante la partida: avisa antes de un error grave, da pistas en
// tres niveles y enseña qué amenaza el rival. Usa el motor de análisis
// (nativo en el ordenador si está, WASM si no).
import { Chess, tryMove, winPct, evalToCp, materialSwing, forkTargets, uciLineToSan, PIECE_NAMES, PIECE_ARTICLE } from './util.js';
import { analysisEngine, helperEngine } from './engine.js';
import { explainMove, whyMove } from './teacher.js';
import { san as fmtSan, line as fmtLine } from './notation.js';
import { load, other, hangingPieces, backRankWeak, see } from './tactics.js';
import { narrate } from './combo.js';
import { rivalPlan } from './rival.js';

const DEPTH = 12; // posiciones tranquilas
const DEEP = 16; // con táctica en el aire (o si la jugada parece dudosa)
const CAP = 2500; // tope de tiempo (ms) para la búsqueda profunda

/** ¿Hay táctica en el aire? (jaque, piezas que se pueden ganar, primera fila débil) */
export function isTactical(fen) {
  const c = load(fen);
  if (c.inCheck()) return true;
  const me = c.turn(), opp = other(me);
  if (hangingPieces(fen, me).length || hangingPieces(fen, opp).length) return true;
  if (backRankWeak(fen, me) || backRankWeak(fen, opp)) return true;
  return c.moves({ verbose: true }).some((m) => m.captured && see(fen, m.to, me) > 0);
}

export class Coach {
  constructor() {
    this.cache = new Map(); // fen -> Promise<result>
    this.tokens = [];
  }

  async engine(helper = false) { return helper ? helperEngine() : analysisEngine(); }

  /** Profundidad según la posición: más lejos si hay táctica. */
  depthFor(fen) {
    this.tactical ||= new Map();
    if (!this.tactical.has(fen)) { let t = false; try { t = isTactical(fen); } catch { /* posición rara */ } this.tactical.set(fen, t); }
    if (this.tactical.size > 80) this.tactical.delete(this.tactical.keys().next().value);
    return this.tactical.get(fen) ? DEEP : DEPTH;
  }

  /** Analiza (con caché) una posición; puntuación desde el bando que mueve. helper: usa el segundo motor. */
  analyse(fen, opts = {}) {
    const depth = opts.depth || DEPTH;
    const key = fen + '|' + depth;
    if (!this.cache.has(key)) {
      const p = this.engine(!!opts.helper).then((e) => {
        const tok = e.token();
        this.tokens.push([e, tok]);
        return e.analyse(fen, { depth, movetime: depth > DEPTH ? CAP : undefined, token: tok });
      });
      this.cache.set(key, p);
      if (this.cache.size > 40) this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(key);
  }

  /** Empieza a analizar la posición mientras el alumno piensa. */
  prepare(fen) { this.analyse(fen, { depth: this.depthFor(fen) }); }

  stop() {
    for (const [e, t] of this.tokens) e.cancel(t);
    this.tokens = [];
    this.cache.clear();
  }

  /**
   * Revisa una jugada del alumno. Devuelve null si está bien o
   * { severity, text, refutation:{from,to}, best } si es un error claro.
   */
  async review(fenBefore, uci) {
    const c = new Chess(fenBefore);
    const mover = c.turn();
    const m = tryMove(c, uci);
    if (!m || c.isGameOver()) return null;
    // las dos posiciones a la vez (dos motores); más profundo si hay táctica
    let d = this.depthFor(fenBefore);
    const run = (depth) => Promise.all([this.analyse(fenBefore, { depth }), this.analyse(c.fen(), { depth, helper: true })]);
    let [before, after] = await run(d);
    const lossOf = (bf, af) => winPct(evalToCp(bf.lines[0])) - winPct(-evalToCp(af.lines[0]));
    if (!before?.lines[0] || !after?.lines[0]) return null;
    // jugada dudosa vista a poca profundidad: se confirma mirando más lejos
    if (d < DEEP && lossOf(before, after) >= 8) {
      d = DEEP;
      const [b2, a2] = await run(d);
      if (b2?.lines[0] && a2?.lines[0]) { before = b2; after = a2; }
    }
    const b = before.lines[0];
    const a = after.lines[0];
    if (b.pv[0] === uci) return null;
    const loss = lossOf(before, after);
    if (loss < 12) return null;
    const evBefore = { cp: b.cp, mate: b.mate };
    const evAfter = { cp: a.cp == null ? null : -a.cp, mate: a.mate == null ? null : -a.mate };
    const { text } = explainMove({
      fenBefore, fenAfter: c.fen(), uci, sanPlayed: m.san, mover, cls: loss >= 20 ? 'grave' : 'error', loss,
      evBefore, evAfter, bestLine: b.pv, refLine: a.pv, prevCls: null, ply: 99, piece: m.piece, moveFrom: m.from, moverHistory: [],
    });
    // sin revelar la solución: quitamos las frases que dicen la mejor jugada
    const clean = text.split(/(?<=\.)\s+/).filter((s) => !/^(Era mejor|Había que jugar|La idea:|Había \d|Se te escapó|La combinación:|Con la mejor)/.test(s)).join(' ');
    const reply = a.pv[0];
    const replySan = reply ? uciLineToSan(c.fen(), [reply])[0] : null;
    return {
      severity: loss >= 20 ? 'grave' : 'error',
      text: clean || (replySan ? `El rival tiene una buena respuesta: ${fmtSan(replySan)}.` : 'Esta jugada empeora mucho tu posición.'),
      refutation: reply ? { from: reply.slice(0, 2), to: reply.slice(2, 4) } : null,
      best: b.pv[0],
    };
  }

  /** Pista de nivel 1 (texto), 2 (pieza) o 3 (jugada). */
  async hint(fen, level) {
    const res = await this.analyse(fen);
    const l = res?.lines[0];
    if (!l?.pv?.length) return null;
    const best = l.pv[0];
    const c = new Chess(fen);
    const mover = c.turn();
    const m = tryMove(c, best);
    if (!m) return null;
    if (level >= 3) return { text: `La mejor jugada es ${fmtSan(m.san)}.`, arrow: { from: m.from, to: m.to } };
    if (level === 2) return { text: `Mueve ${PIECE_ARTICLE[m.piece]} ${PIECE_NAMES[m.piece]} de ${m.from}.`, mark: m.from };
    // nivel 1: tipo de idea
    if (l.mate != null && l.mate > 0) return { text: l.mate === 1 ? '¡Hay jaque mate en una jugada!' : `¡Hay un mate forzado en ${l.mate}! Empieza por las jugadas forzantes.` };
    const swing = materialSwing(fen, l.pv, mover, 6);
    if (m.captured && swing > 0) return { text: 'Hay una captura que gana material. Mira qué piezas rivales están mal defendidas.' };
    if (forkTargets(c.fen(), m.to).length >= 2) return { text: 'Busca un ataque doble: una jugada que ataque dos cosas a la vez.' };
    if (c.inCheck() && swing > 0) return { text: 'Un jaque te permite ganar material.' };
    if (swing > 0) return { text: 'Hay una forma de ganar material. Busca jugadas forzantes: jaques, capturas y amenazas.' };
    const threat = await this.threat(fen);
    if (threat?.capture) return { text: `Cuidado: el rival amenaza ${threat.text.replace(/^El rival amenaza /, '')}` };
    const why = whyMove(fen, l.pv);
    if (why) return { text: `No hay táctica inmediata. Idea: una jugada que ${why.replace(/ de [a-h][1-8]/g, '')}.` };
    if (m.piece === 'n' || m.piece === 'b') return { text: 'Mejora una pieza menor: llévala a una casilla más activa.' };
    return { text: 'No hay táctica inmediata: mejora tu peor pieza o controla el centro.' };
  }

  /** ¿Qué haría el rival si le tocara mover? */
  async threat(fen) {
    const c = new Chess(fen);
    if (c.inCheck()) return null;
    const parts = fen.split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    let fen2;
    try { fen2 = new Chess(parts.join(' ')).fen(); } catch { return null; }
    const res = await this.analyse(fen2, { depth: DEPTH, helper: true });
    const l = res?.lines[0];
    if (!l?.pv?.length) return null;
    const c2 = new Chess(fen2);
    const m = tryMove(c2, l.pv[0]);
    if (!m) return null;
    const mine = parts[1] === 'w' ? 'b' : 'w';
    const swing = -materialSwing(fen2, l.pv, mine === 'w' ? 'b' : 'w', 6);
    let text;
    const N = narrate(fen2, l.pv, { maxPlies: 7, them: true });
    if (l.mate != null && l.mate > 0) text = `El rival amenaza mate: ${fmtLine(fen2, uciLineToSan(fen2, l.pv, l.mate * 2 - 1))}.`;
    else if (N?.main && N.main !== 'quietMove' && N.gain > 0) text = `El rival amenaza: ${N.summary}`;
    else if (m.captured && swing < 0) text = `El rival amenaza ${fmtSan(m.san)}, capturando tu ${PIECE_NAMES[m.captured]}.`;
    else if (swing < 0) text = `El rival amenaza ${fmtSan(m.san)} y ganaría material.`;
    else {
      // sin amenaza táctica: su plan de posición y cómo impedirlo
      const P = await rivalPlan(fen, mine).catch(() => null);
      text = P ? `No hay una amenaza táctica. ${P.text}${P.prophylaxis ? ' ' + P.prophylaxis.text : ''}` : `No hay una amenaza seria. La idea del rival sería ${fmtSan(m.san)}.`;
    }
    return { text, arrow: { from: m.from, to: m.to }, capture: swing < 0 || (l.mate != null && l.mate > 0) };
  }
}
