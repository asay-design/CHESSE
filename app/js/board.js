// Tablero interactivo: clic o arrastre, puntos de jugadas legales, flechas,
// resaltado de última jugada y jaque, elección de promoción y animación.
// Anotaciones al estilo chess.com: clic derecho en una casilla la resalta y
// arrastrar con clic derecho dibuja una flecha (Mayús = verde, Ctrl = azul,
// Alt = amarillo). Clic izquierdo borra los dibujos. En móvil, botón de
// "modo dibujo". Premove: mover tus piezas mientras piensa el rival.
import { pieceSrc } from './theme.js';
import { Chess, h } from './util.js';
import { svgIcon } from './icons.js';

const FILES = 'abcdefgh';

export const ANNOT_COLORS = {
  red: 'rgba(226, 112, 106, 0.85)',
  orange: 'rgba(231, 168, 62, 0.9)',
  green: 'rgba(140, 192, 122, 0.9)',
  blue: 'rgba(127, 169, 214, 0.9)',
  yellow: 'rgba(242, 220, 143, 0.95)',
};
const DRAW_CYCLE = ['default', 'green', 'blue', 'yellow'];

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');

export class Board {
  /**
   * opts:
   *  orientation: 'w' | 'b'
   *  movable(): color que puede mover ('w' | 'b' | 'both' | null)
   *  onMove(from, to, promotion): llamado con una jugada legal
   *  premovable(): color que puede hacer premove ahora (o null)
   *  onPremove(from, to, promotion) / onPremoveCancel()   (premoves encadenados: board.premoves)
   *  annotate: false para desactivar flechas y resaltados del usuario
   */
  constructor(container, opts = {}) {
    this.opts = opts;
    this.orientation = opts.orientation || 'w';
    this.chess = new Chess();
    this.selected = null;
    this.selPremove = false;
    this.premoves = [];
    this.lastMove = null;
    this.arrows = [];
    this.marks = {};
    this.userArrows = [];
    this.userMarks = {};
    this.preview = null;
    this.drawMode = false;
    this.drawColor = 'default';
    this.el = h('div', { class: 'board' });
    this.squaresEl = h('div', { class: 'squares' });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('viewBox', '0 0 8 8');
    this.svg.classList.add('arrows');
    this.el.append(this.squaresEl, this.svg);
    container.append(this.el);
    if (opts.annotate !== false) container.append(this._tools());
    this.el.addEventListener('pointerdown', (e) => this._down(e));
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.render();
  }

  setPosition(fen, { lastMove = null, animate = null } = {}) {
    const before = this.chess.fen().split(' ')[0];
    this.chess.load(fen, { skipValidation: true });
    // si cambian las piezas (una jugada, otro ejercicio…), se borran los dibujos
    if (fen.split(' ')[0] !== before) { this.userArrows = []; this.userMarks = {}; }
    this.lastMove = lastMove;
    this.selected = null;
    this.selPremove = false;
    this.render();
    if (animate) this._animate(animate.from, animate.to);
  }

  get fen() { return this.chess.fen(); }

  flip() { this.orientation = this.orientation === 'w' ? 'b' : 'w'; this.render(); }
  setOrientation(c) { this.orientation = c; this.render(); }

  /** arrows: [{from, to, color}] */
  setArrows(arrows) { this.arrows = arrows || []; this._drawArrows(); }
  /** marks: {e4: 'good' | 'bad' | 'hint'} */
  setMarks(marks) { this.marks = marks || {}; this.render(); }
  /** Primer premove pendiente {from, to, promotion} o null (asignar null los borra todos). */
  get premove() { return this.premoves[0] || null; }
  set premove(v) { this.premoves = v ? [v] : []; }
  /** Fija la cola de premoves (uno, una lista o null). */
  setPremove(pm) { this.premoves = pm ? (Array.isArray(pm) ? pm : [pm]) : []; this.render(); }

  /** Posición con los premoves aplicados: así se dibujan y se pueden encadenar. */
  _view() {
    if (!this.premoves.length) return this.chess;
    const v = new Chess(this.chess.fen(), { skipValidation: true });
    for (const pm of this.premoves) {
      const p = v.get(pm.from);
      if (!p) break;
      v.remove(pm.from);
      if (p.type === 'k' && Math.abs(FILES.indexOf(pm.to[0]) - FILES.indexOf(pm.from[0])) === 2) {
        const short = pm.to[0] === 'g';
        const rf = (short ? 'h' : 'a') + pm.from[1], rt = (short ? 'f' : 'd') + pm.from[1];
        const rook = v.get(rf);
        if (rook) { v.remove(rf); v.put(rook, rt); }
      }
      v.remove(pm.to);
      v.put(pm.promotion ? { type: pm.promotion, color: p.color } : p, pm.to);
    }
    return v;
  }
  clearDrawings() { this.userArrows = []; this.userMarks = {}; this.render(); }

  _sqAt(row, col) {
    const f = this.orientation === 'w' ? col : 7 - col;
    const r = this.orientation === 'w' ? 7 - row : row;
    return FILES[f] + (r + 1);
  }

  _xy(sq) {
    const f = FILES.indexOf(sq[0]);
    const r = +sq[1] - 1;
    return this.orientation === 'w' ? [f, 7 - r] : [7 - f, r];
  }

  render() {
    const frag = document.createDocumentFragment();
    let dests = [];
    const view = this._view();
    if (this.selected) dests = this.selPremove ? premoveDests(view, this.selected) : this.chess.moves({ square: this.selected, verbose: true }).map((m) => m.to);
    const checkSq = this.chess.inCheck() ? this._kingSquare(this.chess.turn()) : null;
    const showCoords = this.opts.coords !== false && localStorage.getItem('chesse:coords') !== 'off';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = this._sqAt(row, col);
        const light = (FILES.indexOf(sq[0]) + +sq[1]) % 2 === 0; // a1 oscura, h1 clara
        const cls = ['sq', light ? 'light' : 'dark'];
        if (this.lastMove && (this.lastMove.from === sq || this.lastMove.to === sq)) cls.push('last');
        if (this.premoves.some((pm) => pm.from === sq || pm.to === sq)) cls.push('pre');
        if (this.selected === sq) cls.push(this.selPremove ? 'sel pre-sel' : 'sel');
        if (checkSq === sq) cls.push('check');
        if (this.marks[sq]) cls.push('mark-' + this.marks[sq]);
        if (this.userMarks[sq]) cls.push('umark', 'umark-' + this.userMarks[sq]);
        const d = h('div', { class: cls.join(' '), 'data-sq': sq });
        const p = view.get(sq);
        if (p) d.append(h('img', { class: 'piece', src: pieceSrc(p.color + p.type.toUpperCase()), draggable: 'false', alt: '' }));
        if (dests.includes(sq)) d.append(h('span', { class: (p && !this.selPremove ? 'dest capture' : 'dest') + (this.selPremove ? ' pre-dest' : '') }));
        if (showCoords) {
          if (col === 0) d.append(h('span', { class: 'coord rank' }, sq[1]));
          if (row === 7) d.append(h('span', { class: 'coord file' }, sq[0]));
        }
        frag.append(d);
      }
    }
    this.squaresEl.replaceChildren(frag);
    this._drawArrows();
  }

  _kingSquare(color) {
    for (const row of this.chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
    return null;
  }

  _drawArrows() {
    const ns = 'http://www.w3.org/2000/svg';
    this.svg.replaceChildren();
    const defs = document.createElementNS(ns, 'defs');
    this.svg.append(defs);
    const user = this.userArrows.map((a) => ({ ...a, color: ANNOT_COLORS[a.color] || a.color, opacity: 1, user: true }));
    const all = [...this.arrows, ...user, ...(this.preview ? [{ ...this.preview, color: ANNOT_COLORS[this.preview.color], opacity: 0.6, user: true }] : [])];
    all.forEach((a, i) => {
      const color = a.color || 'var(--arrow)';
      const id = 'ah' + i + Math.random().toString(36).slice(2, 6);
      const marker = document.createElementNS(ns, 'marker');
      marker.setAttribute('id', id);
      marker.setAttribute('orient', 'auto');
      marker.setAttribute('markerWidth', '4');
      marker.setAttribute('markerHeight', '4');
      marker.setAttribute('refX', '2.05');
      marker.setAttribute('refY', '2');
      const head = document.createElementNS(ns, 'path');
      head.setAttribute('d', 'M0,0 V4 L3,2 Z');
      head.setAttribute('fill', color);
      marker.append(head);
      defs.append(marker);
      const [x1, y1] = this._xy(a.from).map((v) => v + 0.5);
      const [x2, y2] = this._xy(a.to).map((v) => v + 0.5);
      const dx = x2 - x1, dy = y2 - y1;
      // salto de caballo: flecha en L (primero el tramo largo), como en chess.com
      const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
      const pts = [[x1, y1]];
      if (knight) pts.push(Math.abs(dx) > Math.abs(dy) ? [x2, y1] : [x1, y2]);
      const [px, py] = pts.at(-1);
      const lx = x2 - px, ly = y2 - py;
      const len = Math.hypot(lx, ly);
      pts.push([x2 - (lx / len) * 0.35, y2 - (ly / len) * 0.35]);
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M' + pts.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(' L'));
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', a.user ? '0.2' : '0.17');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('marker-end', `url(#${id})`);
      path.setAttribute('opacity', a.opacity ?? 0.85);
      this.svg.append(path);
    });
  }

  _animate(from, to) {
    const img = this.squaresEl.querySelector(`[data-sq="${to}"] img.piece`);
    if (!img) return;
    const [x1, y1] = this._xy(from);
    const [x2, y2] = this._xy(to);
    img.style.transition = 'none';
    img.style.transform = `translate(${(x1 - x2) * 100}%, ${(y1 - y2) * 100}%)`;
    img.getBoundingClientRect();
    img.style.transition = 'transform 160ms ease-out';
    img.style.transform = '';
  }

  _canMove(sq) {
    const p = this.chess.get(sq);
    if (!p) return false;
    const mv = this.opts.movable ? this.opts.movable() : 'both';
    if (!mv) return false;
    if (p.color !== this.chess.turn()) return false;
    if (this.opts.canPick && !this.opts.canPick(sq, p)) return false;
    return mv === 'both' || mv === p.color;
  }

  _canPremove(sq) {
    const p = this._view().get(sq);
    const c = this.opts.premovable?.();
    return !!(p && c && p.color === c);
  }

  _squareFromPoint(x, y) {
    const r = this.el.getBoundingClientRect();
    const col = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return this._sqAt(row, col);
  }

  // ---------------- anotaciones
  _annotColor(e, kind) {
    let c = this.drawMode && !e.shiftKey && !e.altKey && !e.ctrlKey ? this.drawColor : 'default';
    if (e.shiftKey) c = 'green';
    else if (e.altKey) c = 'yellow';
    else if (e.ctrlKey || e.metaKey) c = isMac && e.button === 0 ? 'default' : 'blue';
    if (c === 'default') c = kind === 'arrow' ? 'orange' : 'red';
    return c;
  }

  _annotate(e, sq) {
    e.preventDefault();
    if (this.premove) { this.premove = null; this.opts.onPremoveCancel?.(); }
    this.selected = null;
    const start = sq;
    let last = sq;
    const move = (ev) => {
      const s = this._squareFromPoint(ev.clientX, ev.clientY);
      if (!s || s === last) return;
      last = s;
      this.preview = s !== start ? { from: start, to: s, color: this._annotColor(e, 'arrow') } : null;
      this._drawArrows();
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this.preview = null;
      const end = this._squareFromPoint(ev.clientX, ev.clientY) || last;
      if (end === start) {
        const color = this._annotColor(e, 'mark');
        if (this.userMarks[start] === color) delete this.userMarks[start];
        else this.userMarks[start] = color;
      } else {
        const color = this._annotColor(e, 'arrow');
        const i = this.userArrows.findIndex((a) => a.from === start && a.to === end);
        if (i >= 0 && this.userArrows[i].color === color) this.userArrows.splice(i, 1);
        else if (i >= 0) this.userArrows[i].color = color;
        else this.userArrows.push({ from: start, to: end, color });
      }
      this.render();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  _tools() {
    const pencil = h('button', { class: 'bt-draw', title: 'Modo dibujo: toca una casilla para resaltarla o arrastra para dibujar una flecha', html: svgIcon('pencil') });
    const color = h('button', { class: 'bt-color', title: 'Color del dibujo' }, h('span', { class: 'dot' }));
    const clear = h('button', { class: 'bt-clear', title: 'Borrar dibujos', html: svgIcon('trash') });
    const paint = () => {
      pencil.classList.toggle('on', this.drawMode);
      this.el.classList.toggle('drawing', this.drawMode);
      const c = this.drawColor === 'default' ? ANNOT_COLORS.orange : ANNOT_COLORS[this.drawColor];
      color.firstChild.style.background = c;
    };
    pencil.onclick = () => { this.drawMode = !this.drawMode; paint(); };
    color.onclick = () => { this.drawColor = DRAW_CYCLE[(DRAW_CYCLE.indexOf(this.drawColor) + 1) % DRAW_CYCLE.length]; paint(); };
    clear.onclick = () => this.clearDrawings();
    paint();
    return h('div', { class: 'board-tools' }, pencil, color, clear);
  }

  // ---------------- ratón / dedo
  _down(e) {
    const sq = this._squareFromPoint(e.clientX, e.clientY);
    if (!sq) return;
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey && isMac);
    if (this.opts.annotate !== false && (right || (this.drawMode && e.button === 0))) { this._annotate(e, sq); return; }
    if (e.button !== undefined && e.button !== 0) return;
    // clic izquierdo: borra los dibujos (como en chess.com)
    if (this.userArrows.length || Object.keys(this.userMarks).length) { this.userArrows = []; this.userMarks = {}; this._drawArrows(); }
    // modo "toca una casilla" (preguntas de lecciones)
    if (this.opts.onSquare && this.opts.onSquare(sq)) { e.preventDefault(); return; }
    const premoving = !this._canMove(sq) && this._canPremove(sq);
    // clic en destino con pieza seleccionada
    if (this.selected && this.selected !== sq && !this._canMove(sq) && !(this.selPremove && this._canPremove(sq))) {
      this._tryMove(this.selected, sq);
      return;
    }
    if (!this._canMove(sq) && !premoving) {
      this.selected = null;
      this.selPremove = false;
      if (this.premove) { this.premove = null; this.opts.onPremoveCancel?.(); }
      this.render();
      return;
    }
    e.preventDefault();
    const wasSelected = this.selected === sq;
    this.selected = sq;
    this.selPremove = premoving;
    this.render();
    const img = this.squaresEl.querySelector(`[data-sq="${sq}"] img.piece`);
    if (!img) return;
    const rect = this.el.getBoundingClientRect();
    const size = rect.width / 8;
    const ghost = img.cloneNode();
    ghost.className = 'piece ghost';
    Object.assign(ghost.style, { width: size + 'px', height: size + 'px', left: e.clientX - size / 2 + 'px', top: e.clientY - size / 2 + 'px' });
    let dragging = false;
    const startX = e.clientX, startY = e.clientY;
    const move = (ev) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) {
        dragging = true;
        document.body.append(ghost);
        img.style.opacity = '0.3';
      }
      if (dragging) {
        ghost.style.left = ev.clientX - size / 2 + 'px';
        ghost.style.top = ev.clientY - size / 2 + 'px';
      }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      ghost.remove();
      img.style.opacity = '';
      if (dragging) {
        const target = this._squareFromPoint(ev.clientX, ev.clientY);
        if (target && target !== sq) this._tryMove(sq, target);
        else this.render();
      } else if (wasSelected) {
        this.selected = null;
        this.selPremove = false;
        this.render();
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  async _tryMove(from, to) {
    if (this.selPremove) {
      this.selected = null;
      this.selPremove = false;
      const view = this._view();
      if (!premoveDests(view, from).includes(to) || this.premoves.length >= 8) { this.render(); return; }
      const p = view.get(from);
      const promotion = p?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined;
      this.premoves = [...this.premoves, { from, to, promotion }];
      this.render();
      this.opts.onPremove?.(from, to, promotion);
      return;
    }
    const legal = this.chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    this.selected = null;
    if (!legal.length) { this.render(); return; }
    let promotion;
    if (legal.some((m) => m.promotion)) {
      promotion = await this._askPromotion(this.chess.get(from).color);
      if (!promotion) { this.render(); return; }
    }
    this.render();
    this.opts.onMove?.(from, to, promotion);
  }

  _askPromotion(color) {
    return new Promise((resolve) => {
      const box = h('div', { class: 'promo' });
      for (const p of ['q', 'n', 'r', 'b']) {
        box.append(h('button', { onclick: (e) => { e.stopPropagation(); box.remove(); resolve(p); } },
          h('img', { src: pieceSrc(color + p.toUpperCase()), alt: p })));
      }
      box.addEventListener('pointerdown', (e) => { if (e.target === box) { box.remove(); resolve(null); } e.stopPropagation(); });
      this.el.append(box);
    });
  }
}

/**
 * Destinos posibles de un premove: el movimiento geométrico de la pieza,
 * sin tener en cuenta lo que haya en medio (la posición cambiará tras la
 * jugada del rival). Al ejecutarlo se comprueba si es legal.
 */
export function premoveDests(chess, sq) {
  const p = chess.get(sq);
  if (!p) return [];
  const f = FILES.indexOf(sq[0]);
  const r = +sq[1] - 1;
  const out = [];
  const add = (df, dr) => { const nf = f + df, nr = r + dr; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(FILES[nf] + (nr + 1)); };
  const slide = (dirs) => { for (const [df, dr] of dirs) for (let k = 1; k < 8; k++) add(df * k, dr * k); };
  const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  switch (p.type) {
    case 'n': for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(a, b); break;
    case 'b': slide(BISHOP); break;
    case 'r': slide(ROOK); break;
    case 'q': slide(ROOK); slide(BISHOP); break;
    case 'k':
      for (const [a, b] of [...ROOK, ...BISHOP]) add(a, b);
      if (sq === (p.color === 'w' ? 'e1' : 'e8')) { add(2, 0); add(-2, 0); }
      break;
    case 'p': {
      const dir = p.color === 'w' ? 1 : -1;
      add(0, dir);
      if (r === (p.color === 'w' ? 1 : 6)) add(0, 2 * dir);
      add(1, dir); add(-1, dir);
      break;
    }
  }
  // no sobre tus propias piezas que no se van a mover… salvo que el rival las capture: se permite todo menos tu rey
  return out.filter((s) => !(chess.get(s)?.type === 'k' && chess.get(s)?.color === p.color));
}
