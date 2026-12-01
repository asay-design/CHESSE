// Pantalla de juego contra el bot.
import { Chess, h, uid, tryMove, fmtClock, soundForMove, playSound } from '../util.js';
import { Board } from '../board.js';
import { Engine } from '../engine.js';
import { LEVELS, levelInfo, botMove } from '../bot.js';
import { store, settings, saveGame } from '../store.js';
import { san as fmtSan } from '../notation.js';
import { icon } from '../icons.js';

// [minutos, incremento] · null = tiempo infinito
const TIMES = { inf: null, '3+2': [3, 2], '5+0': [5, 0], '10+0': [10, 0], '15+10': [15, 10], '30+0': [30, 0] };
const TIME_LABEL = { inf: ['infinity', 'Infinito'], '3+2': ['zap', '3+2'], '5+0': ['clock', '5 min'], '10+0': ['clock', '10 min'], '15+10': ['clock', '15+10'], '30+0': ['clock', '30 min'], custom: ['sliders', 'Personalizado'] };

let engine = null;
function playEngine() { if (!engine) engine = new Engine(); return engine; }

/** Tiempo de "reflexión" del bot en ms según el ajuste. */
export function botDelay(chess) {
  const mode = settings.get('botDelayMode');
  const secs = +settings.get('botDelay');
  if (mode === 'instant') return 0;
  if (mode === 'fixed') return secs * 1000;
  // humano: varía según la posición
  const n = chess.moves().length;
  const last = chess.history({ verbose: true }).at(-1);
  let f = 0.55 + Math.random() * 0.95;
  if (n <= 3 || chess.inCheck()) f *= 0.45;
  else if (last?.captured) f *= 0.7;
  if (chess.history().length < 10) f *= 0.5;
  if (n > 35) f *= 1.3;
  return secs * 1000 * f;
}

const DELAY_LABEL = { instant: 'Al instante', fixed: 'Fijo', human: 'Humano (variable)' };

/** Control del retardo del bot (también lo usa Ajustes). */
export function delayControl() {
  const wrap = h('div', { class: 'delay' });
  const out = h('span', { class: 'muted' });
  const range = h('input', { type: 'range', min: 0.5, max: 10, step: 0.5, value: settings.get('botDelay'),
    oninput: (e) => { settings.set('botDelay', e.target.value); draw(); } });
  const segEl = h('div', { class: 'seg' });
  function draw() {
    const mode = settings.get('botDelayMode');
    segEl.replaceChildren(...Object.entries(DELAY_LABEL).map(([k, v]) =>
      h('button', { class: mode === k ? 'on' : '', onclick: () => { settings.set('botDelayMode', k); draw(); } }, v)));
    const s = (+settings.get('botDelay')).toFixed(1).replace('.0', '');
    range.hidden = mode === 'instant';
    out.textContent = mode === 'instant' ? 'Responde en cuanto calcula.'
      : mode === 'fixed' ? `Siempre ${s} s.` : `Unos ${s} s de media: rápido con jugadas obvias, más lento en posiciones complicadas.`;
  }
  draw();
  wrap.append(segEl, range, out);
  return wrap;
}

export async function viewPlay(root) {
  const current = await store.get('current');
  if (current && !current.result) return gameScreen(root, current);
  return setupScreen(root);
}

function seg(opts, get, set, onChange) {
  const wrap = h('div', { class: 'seg' });
  const draw = () => wrap.replaceChildren(...Object.entries(opts).map(([k, v]) => {
    const [ic, label] = Array.isArray(v) ? v : [null, v];
    return h('button', { class: get() === k ? 'on' : '', onclick: () => { set(k); draw(); onChange?.(); } }, ic ? icon(ic) : '', label);
  }));
  draw();
  return wrap;
}

function setupScreen(root) {
  let level = settings.get('botLevel');
  let color = settings.get('botColor');
  let time = settings.get('time');
  if (time === 'sin') time = 'inf';
  const lvlLabel = h('div', { class: 'big' });
  const updateLabel = () => {
    const L = levelInfo(level);
    lvlLabel.replaceChildren(h('span', { class: 'hl' }, `Nivel ${level + 1}`), ` · ${L.label} · ~${L.elo === 3000 ? '3000+' : L.elo} Elo`);
  };
  const slider = h('input', { type: 'range', min: 0, max: LEVELS.length - 1, value: level, oninput: (e) => { level = +e.target.value; updateLabel(); } });
  updateLabel();

  const cMin = h('input', { type: 'number', min: 1, max: 300, value: settings.get('customMin'), onchange: (e) => settings.set('customMin', e.target.value) });
  const cInc = h('input', { type: 'number', min: 0, max: 120, value: settings.get('customInc'), onchange: (e) => settings.set('customInc', e.target.value) });
  const custom = h('div', { class: 'custom-time' }, h('label', {}, cMin, ' minutos'), h('label', {}, '+ ', cInc, ' s por jugada'));
  const showCustom = () => { custom.hidden = time !== 'custom'; };
  showCustom();

  root.replaceChildren(h('div', { class: 'card setup' },
    h('h2', {}, 'Jugar contra el bot'),
    h('label', {}, 'Dificultad'), lvlLabel, slider,
    h('label', {}, 'Juegas con'),
    seg({ w: 'Blancas', b: 'Negras', r: 'Al azar' }, () => color, (v) => { color = v; }),
    h('label', {}, 'Ritmo'),
    seg(TIME_LABEL, () => time, (v) => { time = v; }, showCustom),
    custom,
    h('label', {}, 'Velocidad de respuesta del bot'),
    delayControl(),
    h('button', { class: 'primary wide', onclick: async () => {
      settings.set('botLevel', level); settings.set('botColor', color); settings.set('time', time);
      const userColor = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
      const tc = time === 'custom'
        ? [Math.max(1, +cMin.value || 10), Math.max(0, +cInc.value || 0)]
        : TIMES[time];
      const g = newGame({ level, userColor, time: tc ? `${tc[0]}+${tc[1]}` : 'inf', tc });
      await store.set('current', g);
      await playEngine().newGame();
      gameScreen(root, g);
    } }, icon('pawn'), 'Empezar'),
    h('p', { class: 'muted small' }, 'El bot es Stockfish 19 funcionando en tu dispositivo, sin conexión. En los niveles bajos elige entre varias jugadas candidatas para cometer errores "humanos".'),
  ));
}

function newGame({ level, userColor, time, tc }) {
  return {
    id: uid(), level, userColor, time, moves: [], startedAt: Date.now(), undos: 0,
    tc: tc || null, clocks: tc ? { w: tc[0] * 60000, b: tc[0] * 60000 } : null, inc: tc ? tc[1] * 1000 : 0,
  };
}

function gameScreen(root, g) {
  const chess = new Chess();
  for (const u of g.moves) tryMove(chess, u);
  const L = levelInfo(g.level);
  const botName = `Bot · ${L.label} (~${L.elo})`;
  let token = null;
  let tickTimer = null;
  let lastTick = Date.now();
  let destroyed = false;

  const boardWrap = h('div', { class: 'board-wrap' });
  const topBar = h('div', { class: 'player-bar' });
  const botBar = h('div', { class: 'player-bar' });
  const movesEl = h('div', { class: 'movelist' });
  const status = h('div', { class: 'status' });
  const actions = h('div', { class: 'actions' });

  const board = new Board(boardWrap, {
    orientation: g.userColor,
    movable: () => (!g.result && chess.turn() === g.userColor ? g.userColor : null),
    onMove: (from, to, promotion) => userMove(from, to, promotion),
  });

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, topBar, boardWrap, botBar),
    h('div', { class: 'side-col' }, status, movesEl, actions)));

  function bars() {
    const clk = (c) => (g.clocks
      ? h('span', { class: 'clock' + (chess.turn() === c && !g.result ? ' running' : '') + (g.clocks[c] < 20000 ? ' low' : '') }, fmtClock(g.clocks[c]))
      : h('span', { class: 'clock inf', title: 'Tiempo infinito' }, icon('infinity')));
    const botC = g.userColor === 'w' ? 'b' : 'w';
    const thinking = !g.result && chess.turn() === botC;
    topBar.replaceChildren(h('span', { class: 'name' + (thinking ? ' thinking' : '') }, icon('bot'), botName), clk(botC));
    botBar.replaceChildren(h('span', { class: 'name' }, icon('user'), 'Tú'), clk(g.userColor));
  }

  function renderMoves() {
    const hist = chess.history();
    const rows = [];
    for (let i = 0; i < hist.length; i += 2) {
      rows.push(h('div', { class: 'mrow' }, h('span', { class: 'num' }, i / 2 + 1 + '.'),
        h('span', { class: 'mv' + (i === hist.length - 1 ? ' cur' : '') }, fmtSan(hist[i])),
        h('span', { class: 'mv' + (i + 1 === hist.length - 1 ? ' cur' : '') }, hist[i + 1] ? fmtSan(hist[i + 1]) : '')));
    }
    movesEl.replaceChildren(...rows);
    movesEl.scrollTop = movesEl.scrollHeight;
  }

  function renderActions() {
    if (g.result) {
      actions.replaceChildren(
        h('button', { class: 'primary', onclick: () => { location.hash = '#/analysis/' + g.id; } }, icon('search'), 'Analizar partida'),
        h('button', { onclick: async () => { await store.del('current'); setupScreen(root); } }, icon('plus'), 'Nueva'),
        h('button', { onclick: async () => { await store.del('current'); rematch(); } }, icon('repeat'), 'Revancha'),
      );
    } else {
      actions.replaceChildren(
        h('button', { onclick: undo, title: 'Deshacer' }, icon('undo'), 'Deshacer'),
        h('button', { onclick: () => board.flip(), title: 'Girar tablero' }, icon('flip'), 'Girar'),
        h('button', { onclick: offerDraw, title: 'Ofrecer tablas' }, icon('equal'), 'Tablas'),
        h('button', { class: 'danger', onclick: () => { if (confirm('¿Rendirte?')) finish(g.userColor === 'w' ? '0-1' : '1-0', 'abandono'); } }, icon('flag'), 'Rendirse'),
      );
    }
  }

  function refresh(animate) {
    const last = chess.history({ verbose: true }).at(-1);
    board.setPosition(chess.fen(), { lastMove: last ? { from: last.from, to: last.to } : null, animate: animate && last ? last : null });
    bars();
    renderMoves();
    renderActions();
    if (!g.result) status.textContent = chess.turn() === g.userColor ? 'Tu turno' : 'El bot está pensando…';
  }

  async function persist() { await store.set('current', g); }

  function checkEnd() {
    if (!chess.isGameOver()) return false;
    if (chess.isCheckmate()) finish(chess.turn() === 'w' ? '0-1' : '1-0', 'jaque mate');
    else if (chess.isStalemate()) finish('1/2-1/2', 'rey ahogado');
    else if (chess.isThreefoldRepetition()) finish('1/2-1/2', 'triple repetición');
    else if (chess.isInsufficientMaterial()) finish('1/2-1/2', 'material insuficiente');
    else finish('1/2-1/2', 'regla de los 50 movimientos');
    return true;
  }

  function applyClock(color) {
    if (g.clocks) g.clocks[color] += g.inc;
  }

  async function userMove(from, to, promotion) {
    const m = tryMove(chess, { from, to, promotion });
    if (!m) return;
    g.moves.push(m.from + m.to + (m.promotion || ''));
    applyClock(m.color);
    soundForMove(m, chess);
    refresh(false);
    await persist();
    if (!checkEnd()) botTurn();
  }

  async function botTurn() {
    if (g.result || chess.turn() === g.userColor) return;
    token = playEngine().token();
    const myToken = token;
    const fen = chess.fen();
    const t0 = Date.now();
    let wait = botDelay(chess);
    if (g.clocks) wait = Math.min(wait, g.clocks[chess.turn()] * 0.05);
    const uci = await botMove(playEngine(), fen, g.level, myToken);
    const rest = wait - (Date.now() - t0);
    if (rest > 0) await new Promise((r) => setTimeout(r, rest));
    if (destroyed || myToken.cancelled || g.result || chess.fen() !== fen) return;
    const m = tryMove(chess, uci);
    if (!m) return;
    g.moves.push(m.from + m.to + (m.promotion || ''));
    applyClock(m.color);
    soundForMove(m, chess);
    refresh(true);
    await persist();
    checkEnd();
  }

  async function undo() {
    if (g.result || !g.moves.length) return;
    if (token) playEngine().cancel(token);
    if (chess.turn() !== g.userColor) { chess.undo(); g.moves.pop(); }
    else { chess.undo(); g.moves.pop(); if (g.moves.length && chess.turn() !== g.userColor) { chess.undo(); g.moves.pop(); } }
    g.undos++;
    refresh(false);
    await persist();
    if (chess.turn() !== g.userColor) botTurn();
  }

  async function offerDraw() {
    if (g.result) return;
    status.textContent = 'El bot está pensando tu oferta…';
    const res = await playEngine().analyse(chess.fen(), { depth: 10 });
    const botToMove = chess.turn() !== g.userColor;
    const cp = res?.lines[0]?.mate != null ? (res.lines[0].mate > 0 ? 1000 : -1000) : (res?.lines[0]?.cp ?? 0);
    const botCp = botToMove ? cp : -cp;
    if (botCp <= 30 && chess.history().length >= 20) finish('1/2-1/2', 'tablas acordadas');
    else { status.textContent = 'El bot rechaza las tablas.'; setTimeout(() => !g.result && refresh(false), 1500); }
  }

  async function finish(result, termination) {
    if (g.result) return;
    g.result = result;
    g.termination = termination;
    clearInterval(tickTimer);
    if (token) playEngine().cancel(token);
    const userWon = (result === '1-0' && g.userColor === 'w') || (result === '0-1' && g.userColor === 'b');
    const draw = result === '1/2-1/2';
    status.replaceChildren(h('div', { class: 'result ' + (userWon ? 'win' : draw ? 'draw' : 'loss') },
      icon(userWon ? 'trophy' : draw ? 'equal' : 'flag'),
      h('strong', {}, userWon ? '¡Has ganado!' : draw ? 'Tablas' : 'Has perdido'), ` · ${result} por ${termination}`));
    playSound(userWon ? 'good' : 'end');
    const white = g.userColor === 'w' ? 'Tú' : botName;
    const black = g.userColor === 'b' ? 'Tú' : botName;
    chess.setHeader('Event', 'CHESSE vs bot');
    chess.setHeader('Date', new Date(g.startedAt).toISOString().slice(0, 10).replace(/-/g, '.'));
    chess.setHeader('White', white);
    chess.setHeader('Black', black);
    chess.setHeader('Result', result);
    if (g.tc) chess.setHeader('TimeControl', `${g.tc[0] * 60}+${g.tc[1]}`);
    await saveGame({
      id: g.id, date: g.startedAt, white, black, userColor: g.userColor, result, termination,
      moves: g.moves, pgn: chess.pgn(), level: g.level, time: g.time, undos: g.undos, analysis: null,
    });
    await persist();
    refresh(false);
  }

  function rematch() {
    const ng = newGame({ level: g.level, userColor: g.userColor === 'w' ? 'b' : 'w', time: g.time, tc: g.tc });
    store.set('current', ng).then(() => gameScreen(root, ng));
  }

  if (g.clocks) {
    tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = now - lastTick;
      lastTick = now;
      if (g.result || !g.moves.length) return; // el reloj arranca tras la primera jugada
      const c = chess.turn();
      g.clocks[c] -= dt;
      if (g.clocks[c] <= 0) {
        g.clocks[c] = 0;
        finish(c === 'w' ? '0-1' : '1-0', 'tiempo');
      }
      bars();
    }, 100);
  }

  refresh(false);
  if (!checkEnd() && chess.turn() !== g.userColor) botTurn();

  return () => {
    destroyed = true;
    clearInterval(tickTimer);
    if (token) playEngine().cancel(token);
    if (!g.result) store.set('current', g);
  };
}
