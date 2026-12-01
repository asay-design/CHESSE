// Minijuego de coordenadas: toca la casilla pedida en 30 segundos.
import { h, playSound } from '../util.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { getLearn, recordCoords } from '../learn/progress.js';

const SQS = 'abcdefgh'.split('').flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r));

export async function viewCoords(root) {
  const best = (await getLearn()).coordsBest || 0;
  let side = 'w';
  let target = null;
  let score = 0;
  let errors = 0;
  let end = 0;
  let timer = null;
  let running = false;

  const wrap = h('div', { class: 'board-wrap' });
  const big = h('div', { class: 'coord-target' }, '–');
  const info = h('div', { class: 'muted' });
  const actions = h('div', { class: 'actions' });
  const board = new Board(wrap, { coords: false, annotate: false, movable: () => null, onSquare: (sq) => { tap(sq); return true; } });
  board.setPosition('8/8/8/8/8/8/8/8 w - - 0 1');

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, wrap),
    h('div', { class: 'side-col' }, h('div', { class: 'card' },
      h('h2', {}, icon('target'), 'Coordenadas'),
      h('p', { class: 'muted' }, `Toca la casilla que aparece. Tienes 30 segundos. Récord: ${best}.`),
      big, info, actions))));

  const next = () => { target = SQS[Math.floor(Math.random() * 64)]; big.textContent = target; };
  const upd = () => { info.textContent = running ? `${Math.max(0, Math.ceil((end - Date.now()) / 1000))} s · aciertos: ${score} · fallos: ${errors}` : ''; };

  function tap(sq) {
    if (!running) return;
    if (sq === target) { score++; playSound('move'); board.setMarks({ [sq]: 'ok' }); next(); }
    else { errors++; playSound('bad'); board.setMarks({ [sq]: 'bad', [target]: 'pick' }); }
    upd();
  }

  async function stop() {
    running = false;
    clearInterval(timer);
    big.textContent = String(score);
    const rec = await recordCoords(score);
    info.textContent = rec ? '¡Nuevo récord!' : `Récord: ${Math.max(best, score)}`;
    drawActions();
  }

  function start() {
    score = 0; errors = 0; running = true; end = Date.now() + 30000;
    board.setOrientation(side);
    board.setMarks({});
    next(); upd();
    timer = setInterval(() => { upd(); if (Date.now() >= end) stop(); }, 200);
    actions.replaceChildren();
  }

  function drawActions() {
    actions.replaceChildren(
      h('button', { class: 'primary', onclick: start }, icon('zap'), 'Empezar'),
      h('button', { onclick: () => { side = side === 'w' ? 'b' : 'w'; board.setOrientation(side); drawActions(); } }, icon('flip'), side === 'w' ? 'Desde blancas' : 'Desde negras'),
      h('a', { class: 'button', href: '#/progress' }, 'Mi progreso'));
  }
  drawActions();
  return () => clearInterval(timer);
}
