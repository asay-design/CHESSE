// Historial de posiciones y "líneas paralelas" sobre un tablero.
//
// - Ir hacia atrás y adelante por las posiciones ya vistas: flechas ← → (↑ inicio,
//   ↓ actual), rueda del ratón sobre el tablero o los botones de `nav`.
// - Cuando el ejercicio ha terminado (`free = true`), mover una pieza en cualquier
//   posición abre una línea paralela: el tablero se aclara, el motor responde (se
//   puede desactivar) y el profesor explica cada jugada tuya. Un botón te devuelve
//   a la línea principal.
//
// Uso: el tablero delega en el explorador mientras `controls` sea true:
//   movable: () => (ex.controls ? ex.movable() : ...), onMove: (f, t, p) => (ex.controls ? ex.onMove(f, t, p) : ...)
import { Chess, h, tryMove, uciLineToSan, materialSwing, materialWord, evalToCp, winPct, formatEval, soundForMove } from './util.js';
import { san as fmtSan } from './notation.js';
import { analysisEngine } from './engine.js';
import { whyMove } from './teacher.js';
import { narrateAgainst } from './combo.js';
import { icon } from './icons.js';

const rich = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');

/** ¿Se puede analizar la posición? (dos reyes y una posición legal) */
function playable(fen) {
  const b = fen.split(' ')[0];
  if ((b.match(/K/g) || []).length !== 1 || (b.match(/k/g) || []).length !== 1) return false;
  try { new Chess(fen); return true; } catch { return false; }
}

/** Evaluación desde las blancas, en texto (+1.2, -M3…). */
function whiteEval(fen, line) {
  if (!line) return '';
  const black = fen.split(' ')[1] === 'b';
  const ev = { ...line };
  if (black) { if (ev.mate != null) ev.mate = -ev.mate; else ev.cp = -ev.cp; }
  return formatEval(ev);
}

/**
 * Explica la jugada `m` (de `before` a `after`) comparándola con la mejor del motor.
 * Devuelve { text, arrows, reply (uci de la mejor respuesta o null), evalText }.
 */
export async function explainAlternative(before, m, after) {
  const eng = await analysisEngine();
  const a = await eng.analyse(before, { depth: 13 });
  const b = playable(after) && !new Chess(after).isGameOver() ? await eng.analyse(after, { depth: 13 }) : null;
  const uci = m.from + m.to + (m.promotion || '');
  const la = a?.lines?.[0], lb = b?.lines?.[0];
  const reply = lb?.pv?.[0] || null;
  const evalText = lb ? whiteEval(after, lb) : '';
  const check = new Chess(after);
  if (check.isCheckmate()) return { text: `✔ **${fmtSan(m.san)}** es jaque mate.`, arrows: [], reply: null, evalText: '' };
  if (check.isStalemate()) return { text: `**${fmtSan(m.san)}** ahoga al rey: son tablas.`, arrows: [], reply: null, evalText: '' };
  if (!la?.pv?.length) return { text: `Has jugado **${fmtSan(m.san)}**.`, arrows: [], reply, evalText };
  const best = la.pv[0];
  const bestSan = uciLineToSan(before, [best], 1)[0];
  const why = (u) => whyMove(before, [u]);
  if (best === uci) {
    const w = why(uci);
    return { text: `✔ **${fmtSan(m.san)}** es la mejor jugada${w ? ': ' + w : ''}.`, arrows: [], reply, evalText };
  }
  const loss = lb ? winPct(evalToCp(la)) - winPct(-evalToCp(lb)) : 0;
  const bestArrow = { from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' };
  const wBest = why(best);
  const better = `La mejor era **${fmtSan(bestSan)}**${wBest ? ' (' + wBest + ')' : ''}.`;
  if (loss < 4) return { text: `**${fmtSan(m.san)}** también es buena: casi igual que la mejor. ${better}`, arrows: [bestArrow], reply, evalText };
  // por qué falla: qué responde el rival
  const replySan = reply ? uciLineToSan(after, [reply], 1)[0] : null;
  const refArrow = reply ? { from: reply.slice(0, 2), to: reply.slice(2, 4), color: 'var(--coral)' } : null;
  let fail;
  const N = lb?.pv?.length ? narrateAgainst(after, lb.pv, { maxPlies: 9 }) : null;
  if (N?.main && N.main !== 'quietMove' && (N.mate || N.gain > 0)) fail = `**${fmtSan(m.san)}** falla: ${N.summary}`;
  else if (lb.mate != null && lb.mate > 0) fail = `Si juegas ${fmtSan(m.san)}, el rival da mate empezando por **${fmtSan(replySan)}**.`;
  else {
    const gain = materialSwing(after, lb.pv, m.color === 'w' ? 'b' : 'w', 8);
    if (gain > 0) fail = `Si juegas ${fmtSan(m.san)}, el rival responde **${fmtSan(replySan)}** y gana ${materialWord(gain)}.`;
    else if (loss >= 20) fail = `**${fmtSan(m.san)}** es un error: tras **${fmtSan(replySan)}** tu posición empeora mucho.`;
    else fail = `**${fmtSan(m.san)}** es peor: tras **${fmtSan(replySan)}** el rival está más cómodo.`;
  }
  return { text: `${fail} ${better}`, arrows: [refArrow, bestArrow].filter(Boolean), reply, evalText };
}

export class Explorer {
  /**
   * board: tablero (Board) · wrap: su contenedor (para las clases visuales)
   * opts.autoReply: el motor responde en las líneas paralelas (por defecto sí)
   * opts.color: tu bando; también se puede cambiar después (ex.color = 'b')
   */
  constructor(board, wrap, { autoReply = true, color = null } = {}) {
    this.color = color; // tu bando (el motor juega el otro); null = el de tu primera jugada
    this.board = board;
    this.wrap = wrap;
    this.main = [];
    this.branch = null;
    this.view = null; // índice en la lista actual (null = la última)
    this.free = false; // el ejercicio terminó: se pueden abrir líneas paralelas
    this.enabled = true;
    this.autoReply = autoReply;
    this.thinking = false;
    this.seq = 0;
    this.stash = null;
    this.nav = h('div', { class: 'nav ex-nav' });
    this.box = h('div', { class: 'ex-box', hidden: true });
    this._key = (e) => this._onKey(e);
    window.addEventListener('keydown', this._key);
    let acc = 0;
    wrap.addEventListener('wheel', (e) => {
      if (e.ctrlKey || !this.enabled || this._list().length < 2) return;
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      if (Math.sign(d) !== Math.sign(acc)) acc = 0;
      acc += d;
      if (Math.abs(acc) < 50) return; // un paso por "clic" de la rueda
      const step = Math.sign(acc);
      acc = 0;
      this.goTo(this._cur() + step);
    }, { passive: false });
    this._render();
  }

  destroy() { window.removeEventListener('keydown', this._key); this.seq++; }

  /** true mientras el explorador maneja el tablero (viendo atrás, en una línea paralela o con el ejercicio acabado). */
  get controls() { return this.view != null || !!this.branch || this.free; }

  _list() { return this.branch || this.main; }
  _cur() { return this.view ?? this._list().length - 1; }

  /** Vacía el historial (nuevo ejercicio). */
  reset() { this.toLive(); this.main = []; this.free = false; this._render(); }

  /** Añade una posición a la línea principal. html: explicación de la jugada que llevó a ella. */
  push(fen, last = null, html = '') {
    if (!fen) return;
    const prev = this.main.at(-1);
    if (prev && prev.fen === fen) { if (html) prev.html = html; return; }
    this.main.push({ fen, last, html });
    this._render();
  }

  setFree(v) { this.free = v; this._render(); }

  movable() {
    if (this.thinking || !this.free) return null;
    const e = this._list()[this._cur()];
    if (!e || !playable(e.fen)) return null;
    return e.fen.split(' ')[1]; // el motor solo responde a las jugadas de tu bando
  }

  /** Vuelve a la posición actual de la línea principal (deja la línea paralela). */
  toLive() {
    this.seq++;
    this.thinking = false;
    const was = this.view != null || this.branch;
    this.view = null;
    this.branch = null;
    this.wrap.classList.remove('viewing', 'exploring');
    if (was && this.stash) {
      const e = this.main.at(-1);
      if (e) this.board.setPosition(e.fen, { lastMove: e.last });
      this.board.setArrows(this.stash.arrows);
      this.board.setMarks(this.stash.marks);
    }
    this.stash = null;
    this._render();
  }

  _save() {
    if (!this.stash) this.stash = { arrows: this.board.arrows, marks: this.board.marks };
  }

  goTo(k) {
    if (!this.enabled) return;
    const list = this._list();
    k = Math.max(0, Math.min(list.length - 1, k));
    const prev = this._cur();
    if (!this.branch && k === list.length - 1) { if (this.view != null) this.toLive(); return; }
    if (k === prev && this.view != null) return;
    this._save();
    this.seq++;
    this.thinking = false;
    this.view = k === list.length - 1 ? null : k;
    const e = list[k];
    this.board.setArrows(e.arrows || []);
    this.board.setMarks({});
    this.board.setPosition(e.fen, { lastMove: e.last, animate: k === prev + 1 ? e.last : null });
    if (k === prev + 1 && e.last) soundForMove(e.last, new Chess(e.fen, { skipValidation: true }));
    this.wrap.classList.toggle('viewing', !this.branch);
    this._render();
  }

  async onMove(from, to, promotion) {
    if (!this.free || this.thinking) return;
    const list = this._list();
    const k = this._cur();
    const base = list[k];
    const c = new Chess(base.fen);
    const m = tryMove(c, { from, to, promotion });
    if (!m) return;
    this._save();
    if (!this.branch) {
      // línea paralela desde la posición que estás viendo; el motor juega el otro bando
      this.branch = [{ ...base, html: '', arrows: [] }];
      this.userColor = this.color || m.color;
    } else this.branch = this.branch.slice(0, k + 1);
    const entry = { fen: c.fen(), last: m, html: '<p class="muted">El profesor está mirando tu jugada…</p>', arrows: [] };
    this.branch.push(entry);
    this.view = null;
    this.wrap.classList.remove('viewing');
    this.wrap.classList.add('exploring');
    this.board.setArrows([]);
    this.board.setMarks({});
    this.board.setPosition(entry.fen, { lastMove: m });
    soundForMove(m, c);
    const seq = ++this.seq;
    this.thinking = true;
    this._render();
    let ex = null;
    try { ex = await explainAlternative(base.fen, m, entry.fen); } catch { ex = null; }
    if (seq !== this.seq) return;
    this.thinking = false;
    entry.html = ex ? rich(ex.text) + (ex.evalText ? `<p class="muted small">Evaluación: ${ex.evalText}</p>` : '') : '';
    entry.arrows = ex?.arrows || [];
    this.board.setArrows(entry.arrows);
    this._render();
    if (this.autoReply && ex?.reply && m.color === this.userColor) {
      this.thinking = true;
      this._render();
      await new Promise((r) => setTimeout(r, 500));
      if (seq !== this.seq) return;
      this.thinking = false;
      const c2 = new Chess(entry.fen);
      const r = tryMove(c2, ex.reply);
      if (!r) { this._render(); return; }
      this.branch.push({ fen: c2.fen(), last: r, html: rich(`El rival responde **${fmtSan(r.san)}**.`), arrows: [] });
      this.board.setPosition(c2.fen(), { lastMove: r, animate: r });
      soundForMove(r, c2);
      this._render();
    }
  }

  _onKey(e) {
    if (!this.wrap.isConnected) { this.destroy(); return; }
    if (!this.enabled || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = this._list().length - 1, cur = this._cur();
    if (e.key === 'ArrowLeft') this.goTo(cur - 1);
    else if (e.key === 'ArrowRight') this.goTo(cur + 1);
    else if (e.key === 'ArrowUp' || e.key === 'Home') this.goTo(0);
    else if (e.key === 'ArrowDown' || e.key === 'End') this.goTo(n);
    else if (e.key === 'Escape' && this.branch) this.toLive();
    else return;
    e.preventDefault();
  }

  _render() {
    const list = this._list(), n = list.length - 1, cur = this._cur();
    const off = !this.enabled || n < 1;
    this.nav.hidden = !this.enabled;
    this.nav.replaceChildren(
      h('button', { onclick: () => this.goTo(0), disabled: off || cur === 0, title: 'Inicio (↑)' }, icon('first')),
      h('button', { onclick: () => this.goTo(cur - 1), disabled: off || cur === 0, title: 'Anterior (←)' }, icon('prev')),
      h('button', { onclick: () => this.goTo(cur + 1), disabled: off || cur === n, title: 'Siguiente (→)' }, icon('next')),
      h('button', { onclick: () => this.goTo(n), disabled: off || cur === n, title: 'Última (↓)' }, icon('last')),
    );
    const box = this.box;
    if (this.branch) {
      const moves = this.branch.slice(1).map((e, i) => h('span', { class: 'mv' + (i + 1 === cur ? ' cur' : ''), onclick: () => this.goTo(i + 1) }, fmtSan(e.last.san)));
      const e = list[cur];
      box.hidden = false;
      box.className = 'ex-box branch';
      box.replaceChildren(
        h('div', { class: 'coach-title' }, icon('flask'), 'Línea paralela'),
        h('div', { class: 'ex-moves' }, ...moves),
        h('div', { html: this.thinking && cur === n ? '<p class="muted">Pensando…</p>' : (e.html || '') }),
        h('div', { class: 'actions' },
          h('button', { class: 'primary', onclick: () => this.toLive() }, icon('undo'), 'Volver al principio'),
          h('button', { class: 'toggle' + (this.autoReply ? ' on' : ''), title: 'Si lo desactivas, mueves tú los dos bandos', onclick: () => { this.autoReply = !this.autoReply; this._render(); } }, icon('bot'), this.autoReply ? 'Responde el motor' : 'Mueves los dos')));
    } else if (this.view != null) {
      box.hidden = false;
      box.className = 'ex-box';
      box.replaceChildren(h('div', { html: list[cur].html || '' }),
        h('p', { class: 'muted small' }, 'Estás viendo una posición anterior: → o ⏭ para volver.' + (this.free ? ' Si mueves una pieza, pruebas otra línea desde aquí.' : '')));
    } else if (this.free && n >= 0 && playable(list[n].fen)) {
      box.hidden = false;
      box.className = 'ex-box hint';
      box.replaceChildren(h('p', { class: 'muted small' }, icon('flask'), ' Mueve una pieza para probar otras jugadas (también desde una posición anterior): el motor responde y el profesor te explica por qué.'));
    } else box.hidden = true;
  }
}
