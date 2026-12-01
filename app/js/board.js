// Tablero interactivo: clic o arrastre, puntos de jugadas legales, flechas,
// resaltado de última jugada y jaque, elección de promoción y animación.
import { Chess, h } from './util.js';

const FILES = 'abcdefgh';

export class Board {
  /**
   * opts:
   *  orientation: 'w' | 'b'
   *  movable(): color que puede mover ('w' | 'b' | 'both' | null)
   *  onMove(from, to, promotion): llamado con una jugada legal
   */
  constructor(container, opts = {}) {
    this.opts = opts;
    this.orientation = opts.orientation || 'w';
    this.chess = new Chess();
    this.selected = null;
    this.lastMove = null;
    this.arrows = [];
    this.marks = {};
    this.el = h('div', { class: 'board' });
    this.squaresEl = h('div', { class: 'squares' });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('viewBox', '0 0 8 8');
    this.svg.classList.add('arrows');
    this.el.append(this.squaresEl, this.svg);
    container.append(this.el);
    this.el.addEventListener('pointerdown', (e) => this._down(e));
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.render();
  }

  setPosition(fen, { lastMove = null, animate = null } = {}) {
    this.chess.load(fen, { skipValidation: true });
    this.lastMove = lastMove;
    this.selected = null;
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
    const dests = this.selected ? this.chess.moves({ square: this.selected, verbose: true }).map((m) => m.to) : [];
    const checkSq = this.chess.inCheck() ? this._kingSquare(this.chess.turn()) : null;
    const showCoords = this.opts.coords !== false && localStorage.getItem('chesse:coords') !== 'off';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = this._sqAt(row, col);
        const light = (FILES.indexOf(sq[0]) + +sq[1]) % 2 === 1;
        const cls = ['sq', light ? 'light' : 'dark'];
        if (this.lastMove && (this.lastMove.from === sq || this.lastMove.to === sq)) cls.push('last');
        if (this.selected === sq) cls.push('sel');
        if (checkSq === sq) cls.push('check');
        if (this.marks[sq]) cls.push('mark-' + this.marks[sq]);
        const d = h('div', { class: cls.join(' '), 'data-sq': sq });
        const p = this.chess.get(sq);
        if (p) d.append(h('img', { class: 'piece', src: `assets/pieces/${p.color}${p.type.toUpperCase()}.svg`, draggable: 'false', alt: '' }));
        if (dests.includes(sq)) d.append(h('span', { class: p ? 'dest capture' : 'dest' }));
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
    this.arrows.forEach((a, i) => {
      const color = a.color || 'var(--arrow)';
      const id = 'ah' + i + Math.random().toString(36).slice(2, 6);
      const marker = document.createElementNS(ns, 'marker');
      marker.setAttribute('id', id);
      marker.setAttribute('orient', 'auto');
      marker.setAttribute('markerWidth', '4');
      marker.setAttribute('markerHeight', '4');
      marker.setAttribute('refX', '2.05');
      marker.setAttribute('refY', '2');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M0,0 V4 L3,2 Z');
      path.setAttribute('fill', color);
      marker.append(path);
      defs.append(marker);
      const [x1, y1] = this._xy(a.from);
      const [x2, y2] = this._xy(a.to);
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', x1 + 0.5);
      line.setAttribute('y1', y1 + 0.5);
      line.setAttribute('x2', x2 + 0.5 - (dx / len) * 0.35);
      line.setAttribute('y2', y2 + 0.5 - (dy / len) * 0.35);
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', '0.17');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('marker-end', `url(#${id})`);
      line.setAttribute('opacity', a.opacity ?? 0.85);
      this.svg.append(line);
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

  _squareFromPoint(x, y) {
    const r = this.el.getBoundingClientRect();
    const col = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return this._sqAt(row, col);
  }

  _down(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const sq = this._squareFromPoint(e.clientX, e.clientY);
    if (!sq) return;
    // modo "toca una casilla" (preguntas de lecciones)
    if (this.opts.onSquare && this.opts.onSquare(sq)) { e.preventDefault(); return; }
    // clic en destino con pieza seleccionada
    if (this.selected && this.selected !== sq && !this._canMove(sq)) {
      this._tryMove(this.selected, sq);
      return;
    }
    if (!this._canMove(sq)) { this.selected = null; this.render(); return; }
    e.preventDefault();
    const wasSelected = this.selected === sq;
    this.selected = sq;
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
        this.render();
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  async _tryMove(from, to) {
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
          h('img', { src: `assets/pieces/${color}${p.toUpperCase()}.svg`, alt: p })));
      }
      box.addEventListener('pointerdown', (e) => { if (e.target === box) { box.remove(); resolve(null); } e.stopPropagation(); });
      this.el.append(box);
    });
  }
}
