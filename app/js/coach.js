// Profesor durante la partida: avisa antes de un error grave, da pistas en
// tres niveles y enseña qué amenaza el rival. Usa el motor de análisis
// (nativo en el ordenador si está, WASM si no).
import { Chess, tryMove, winPct, evalToCp, materialSwing, forkTargets, uciLineToSan, PIECE_NAMES, PIECE_ARTICLE } from './util.js';
import { analysisEngine } from './engine.js';
import { explainMove, whyMove } from './teacher.js';
import { san as fmtSan, line as fmtLine } from './notation.js';

const DEPTH = 12;

export class Coach {
  constructor() {
    this.cache = new Map(); // fen -> Promise<result>
    this.tokens = [];
  }

  async engine() { return analysisEngine(); }

  /** Analiza (con caché) una posición; puntuación desde el bando que mueve. */
  analyse(fen, opts = {}) {
    const key = fen + '|' + (opts.depth || DEPTH);
    if (!this.cache.has(key)) {
      const p = this.engine().then((e) => {
        const tok = e.token();
        this.tokens.push([e, tok]);
        return e.analyse(fen, { depth: opts.depth || DEPTH, token: tok });
      });
      this.cache.set(key, p);
      if (this.cache.size > 40) this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(key);
  }

  /** Empieza a analizar la posición mientras el alumno piensa. */
  prepare(fen) { this.analyse(fen); }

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
    const [before, after] = await Promise.all([this.analyse(fenBefore), this.analyse(c.fen())]);
    const b = before?.lines[0];
    const a = after?.lines[0];
    if (!b || !a) return null;
    if (b.pv[0] === uci) return null;
    const wpB = winPct(evalToCp(b));
    const wpA = winPct(-evalToCp(a));
    const loss = wpB - wpA;
    if (loss < 12) return null;
    const evBefore = { cp: b.cp, mate: b.mate };
    const evAfter = { cp: a.cp == null ? null : -a.cp, mate: a.mate == null ? null : -a.mate };
    const { text } = explainMove({
      fenBefore, fenAfter: c.fen(), uci, sanPlayed: m.san, mover, cls: loss >= 20 ? 'grave' : 'error', loss,
      evBefore, evAfter, bestLine: b.pv, refLine: a.pv, prevCls: null, ply: 99, piece: m.piece, moveFrom: m.from, moverHistory: [],
    });
    // sin revelar la solución: quitamos las frases que dicen la mejor jugada
    const clean = text.split(/(?<=\.)\s+/).filter((s) => !/^(Era mejor|Había que jugar|La idea:|Había \d)/.test(s)).join(' ');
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
    const res = await this.analyse(fen2, { depth: 10 });
    const l = res?.lines[0];
    if (!l?.pv?.length) return null;
    const c2 = new Chess(fen2);
    const m = tryMove(c2, l.pv[0]);
    if (!m) return null;
    const mine = parts[1] === 'w' ? 'b' : 'w';
    const swing = -materialSwing(fen2, l.pv, mine === 'w' ? 'b' : 'w', 6);
    let text;
    if (l.mate != null && l.mate > 0) text = `El rival amenaza mate: ${fmtLine(fen2, uciLineToSan(fen2, l.pv, l.mate * 2 - 1))}.`;
    else if (m.captured && swing < 0) text = `El rival amenaza ${fmtSan(m.san)}, capturando tu ${PIECE_NAMES[m.captured]}.`;
    else if (swing < 0) text = `El rival amenaza ${fmtSan(m.san)} y ganaría material.`;
    else text = `No hay una amenaza seria. La idea del rival sería ${fmtSan(m.san)}.`;
    return { text, arrow: { from: m.from, to: m.to }, capture: swing < 0 || (l.mate != null && l.mate > 0) };
  }
}
