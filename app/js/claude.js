// Partida contra Claude: cliente del puente de serve.py (`python3 serve.py --claude`).
// Solo funciona en tu ordenador: en la web pública /api/claude no existe y la opción
// ni aparece. Claude manda órdenes (mensajes, flechas, marcas, su jugada) y la app
// las valida todas antes de usarlas: casillas, colores de una lista fija y jugadas
// legales. El texto se pinta escapado (rich()). No hay claves ni llamadas a ninguna API.
import { Chess, uciLineToSan, evalToCp } from './util.js';
import { analysisEngine } from './engine.js';
import { weaknesses, rivalPlan } from './rival.js';
import { positionReport } from './evalterms.js';
import { candidatePlans, verifyPlans } from './plans.js';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const SQ = /^[a-h][1-8]$/;
export const ARROW_COLORS = { good: 'var(--good)', bad: 'var(--coral)', plan: 'var(--sage)', info: 'var(--sky)' };
const MARKS = new Set(['good', 'bad', 'hint']);

/** ¿Hay puente con Claude? null si no (web pública, o serve.py sin --claude). */
export async function claudeAvailable() {
  if (!LOCAL.test(location.hostname)) return null;
  try {
    const r = await fetch('/api/claude/status', { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok) return null;
    const j = await r.json();
    return j.enabled ? j : null;
  } catch { return null; }
}

/** Limpia una orden de Claude. Devuelve la orden segura o null si no vale. */
export function sanitize(c) {
  if (!c || typeof c !== 'object' || typeof c.type !== 'string') return null;
  const id = typeof c.id === 'string' ? c.id.slice(0, 32) : null;
  const text = typeof c.text === 'string' ? c.text.slice(0, 2000) : '';
  switch (c.type) {
    case 'say': return text ? { type: 'say', id, text } : null;
    case 'clear': case 'insight': return { type: c.type, id };
    case 'arrows': {
      const list = Array.isArray(c.arrows) ? c.arrows.slice(0, 12) : [];
      return { type: 'arrows', id, arrows: list.filter((a) => a && SQ.test(a.from) && SQ.test(a.to) && a.from !== a.to && ARROW_COLORS[a.color])
        .map((a) => ({ from: a.from, to: a.to, color: ARROW_COLORS[a.color] })) };
    }
    case 'marks': {
      const out = {};
      for (const [sq, k] of Object.entries(c.marks && typeof c.marks === 'object' ? c.marks : {}).slice(0, 16)) if (SQ.test(sq) && MARKS.has(k)) out[sq] = k;
      return { type: 'marks', id, marks: out };
    }
    case 'move': {
      const mv = typeof c.move === 'string' ? c.move.trim() : '';
      if (!/^([a-h][1-8][a-h][1-8][qrbn]?|[KQRBNa-hxO0=+#1-8-]{2,8})$/.test(mv)) return null;
      return { type: 'move', id, move: mv, text };
    }
    default: return null;
  }
}

export class ClaudeLink {
  /** onCommand(cmd) recibe órdenes ya limpias; onStatus({claudeListening}) el estado. */
  constructor({ onCommand, onStatus, guard }) {
    this.onCommand = onCommand;
    this.onStatus = onStatus;
    this.guard = guard || (() => true); // false cuando la pantalla de la partida ya no está
    this.alive = false;
  }

  start() {
    if (this.alive) return;
    // una sola conexión a la vez: si había otra partida abierta, deja de escuchar
    if (ClaudeLink.active && ClaudeLink.active !== this) ClaudeLink.active.stop();
    ClaudeLink.active = this;
    this.alive = true;
    this._loop();
  }

  stop() { this.alive = false; this.ctrl?.abort(); }

  async _loop() {
    let fails = 0;
    while (this.alive) {
      if (!this.guard()) { this.stop(); return; }
      try {
        this.ctrl = new AbortController();
        const r = await fetch('/api/claude/commands', { cache: 'no-store', credentials: 'same-origin', signal: this.ctrl.signal });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        fails = 0;
        if (!this.guard()) { this.stop(); return; }
        this.onStatus?.(j);
        for (const raw of j.commands || []) {
          const c = sanitize(raw);
          if (!c) { if (raw?.id) this.reply(raw.id, false, null, 'orden no válida'); continue; }
          try { await this.onCommand(c); } catch (e) { console.error(e); if (c.id) this.reply(c.id, false, null, String(e.message || e)); }
        }
      } catch (e) {
        if (!this.alive) return;
        fails++;
        this.onStatus?.({ claudeListening: false, offline: true });
        await new Promise((res) => setTimeout(res, Math.min(10000, 1000 * fails)));
      }
    }
  }

  async send(ev) {
    try {
      const r = await fetch('/api/claude/event', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ev) });
      if (r.ok) this.onStatus?.(await r.json());
      return r.ok;
    } catch { return false; }
  }

  reply(id, ok, data = null, error = null) {
    return this.send({ type: 'reply', id, ok, ...(data != null ? { data } : {}), ...(error ? { error } : {}) });
  }
}

/** Estado de la partida para Claude. */
export function gameState(chess, g) {
  const hist = chess.history({ verbose: true });
  const turn = chess.turn();
  return {
    fen: chess.fen(),
    userColor: g.userColor,
    claudeColor: g.userColor === 'w' ? 'b' : 'w',
    turn,
    toMove: turn === g.userColor ? 'usuario' : 'claude',
    moves: hist.map((m) => m.san),
    moveNumber: +chess.fen().split(' ')[5],
    lastMove: hist.length ? { san: hist.at(-1).san, uci: hist.at(-1).from + hist.at(-1).to + (hist.at(-1).promotion || ''), by: hist.at(-1).color === g.userColor ? 'usuario' : 'claude' } : null,
    legal: turn !== g.userColor ? chess.moves() : undefined,
    inCheck: chess.inCheck(),
    result: g.result || null,
  };
}

/** Análisis de la app para que Claude razone con datos y no invente: motor, planes y debilidades. */
export async function insightFor(fen, userColor) {
  const c = new Chess(fen);
  const turn = c.turn();
  const claude = userColor === 'w' ? 'b' : 'w';
  const out = { fen, turn, toMove: turn === userColor ? 'usuario' : 'claude' };
  const eng = await analysisEngine();
  const r = await eng.analyse(fen, { depth: 14, multipv: 3 });
  const sign = turn === 'w' ? 1 : -1;
  out.engine = (r?.lines || []).map((l) => ({
    evalWhite: l.mate != null ? `mate ${sign * l.mate > 0 ? 'blancas' : 'negras'} en ${Math.abs(l.mate)}` : (sign * evalToCp(l)) / 100,
    line: uciLineToSan(fen, l.pv, 8).join(' '),
    first: l.pv[0],
  }));
  const P = (me) => positionReport(fen, me).lines.map((x) => (x.good ? '+ ' : '- ') + x.text);
  out.report = { usuario: P(userColor), claude: P(claude) };
  out.weaknesses = { usuario: weaknesses(fen, userColor).map((w) => w.text), claude: weaknesses(fen, claude).map((w) => w.text) };
  const rp = await rivalPlan(fen, userColor).catch(() => null); // lo que quiere el bando de Claude
  if (rp) out.claudeIdea = { text: rp.text.replace(/\*\*/g, ''), move: rp.move, prophylaxisForUser: rp.prophylaxis?.text.replace(/\*\*/g, '') };
  const V = await verifyPlans(fen, candidatePlans(fen), { depth: 12, checkOthers: 2 }).catch(() => null);
  if (V) out.plansForSideToMove = V.plans.slice(0, 5).map((p) => ({ plan: p.name, idea: p.idea, firstMove: p.san, works: p.ok, lossPct: Math.round(p.loss), why: p.why || undefined }));
  return out;
}
