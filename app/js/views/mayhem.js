// Mayhem: modo de juego con modificadores estilo «roguelike» (de momento, los dados).
// Contra el bot o dos jugadores en el mismo dispositivo. Las reglas están en ../mayhem.js.
import { Chess, h, uid, tryMove, soundForMove, playSound } from '../util.js';
import { Board } from '../board.js';
import { Engine } from '../engine.js';
import { LEVELS, levelInfo, botMove } from '../bot.js';
import { store, settings } from '../store.js';
import { san as fmtSan } from '../notation.js';
import { icon } from '../icons.js';
import { rich } from '../learn/player.js';
import { rollDice, outcome, odds, passTurn, randomMove, SKULL } from '../mayhem.js';

const KEY = 'mayhem:current';
const NAME = { w: 'Blancas', b: 'Negras' };
const other = (c) => (c === 'w' ? 'b' : 'w');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let engine = null;
const eng = () => (engine ||= new Engine());

const prefs = () => { try { return { vs: 'bot', color: 'w', flip: false, ...JSON.parse(localStorage.getItem('chesse:mayhem') || '{}') }; } catch { return { vs: 'bot', color: 'w', flip: false }; } };
const savePrefs = (p) => localStorage.setItem('chesse:mayhem', JSON.stringify(p));

const SKULL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="bone" d="M12 2.8c-4.6 0-8.2 3.3-8.2 7.6 0 2.5 1.2 4.5 3.1 5.8v2.6c0 .7.5 1.2 1.2 1.2h7.8c.7 0 1.2-.5 1.2-1.2v-2.6c1.9-1.3 3.1-3.3 3.1-5.8 0-4.3-3.6-7.6-8.2-7.6z"/><circle class="hole" cx="8.8" cy="10.6" r="2.1"/><circle class="hole" cx="15.2" cy="10.6" r="2.1"/><path class="hole" d="M12 13.2l-1.2 2.2h2.4z"/><path class="gap" d="M10.2 20v-2.2M12 20v-2.2M13.8 20v-2.2"/></svg>';
const PIPS = { 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function dieEl(face, cls = '') {
  if (face === SKULL) return h('div', { class: 'die skull ' + cls, html: SKULL_SVG, title: 'Calavera' });
  return h('div', { class: 'die ' + cls, title: String(face) }, ...Array.from({ length: 9 }, (_, i) => h('span', { class: PIPS[face].includes(i) ? 'pip' : '' })));
}

export async function viewMayhem(root) {
  const cur = await store.get(KEY);
  if (cur && !cur.result) return game(root, cur);
  return setup(root);
}

// ---------------------------------------------------------------- configuración
function setup(root) {
  const p = prefs();
  let level = settings.get('botLevel');
  const seg = (opts, get, set) => {
    const wrap = h('div', { class: 'seg' });
    const draw = () => wrap.replaceChildren(...Object.entries(opts).map(([k, v]) => h('button', { class: get() === k ? 'on' : '', onclick: () => { set(k); draw(); show(); } }, v)));
    draw();
    return wrap;
  };
  const lvlLabel = h('div', { class: 'big' });
  const updLabel = () => { const L = levelInfo(level); lvlLabel.replaceChildren(h('span', { class: 'hl' }, `Nivel ${level + 1}`), ` · ${L.label} · ~${L.elo === 3000 ? '3000+' : L.elo} Elo`); };
  updLabel();
  const botEl = h('div', {},
    h('label', {}, 'Dificultad del bot'), lvlLabel,
    h('input', { type: 'range', min: 0, max: LEVELS.length - 1, value: level, oninput: (e) => { level = +e.target.value; updLabel(); } }),
    h('label', {}, 'Juegas con'),
    seg({ w: 'Blancas', b: 'Negras', r: 'Al azar' }, () => p.color, (v) => { p.color = v; }));
  const flipBox = h('input', { type: 'checkbox', checked: p.flip, onchange: (e) => { p.flip = e.target.checked; } });
  const localEl = h('div', {},
    h('p', { class: 'muted small' }, 'Dos jugadores en el mismo dispositivo: cada uno mueve en su turno.'),
    h('label', { class: 'check' }, flipBox, h('span', {}, 'Girar el tablero en cada turno')));
  const show = () => { botEl.hidden = p.vs !== 'bot'; localEl.hidden = p.vs !== 'local'; };
  const O = odds();
  const pct = (k) => Math.round(100 * O[k]) + ' %';
  const rule = (dice, text, k) => h('div', { class: 'mh-rule' }, h('span', { class: 'mh-dice' }, ...dice.map((f) => dieEl(f, 'mini'))), h('span', { html: rich(text) }), h('span', { class: 'muted small' }, pct(k)));

  root.replaceChildren(h('div', { class: 'card setup mayhem-setup' },
    h('h2', { class: 'mh-title' }, icon('flame'), 'Mayhem'),
    h('p', { html: rich('Ajedrez con trampas de la suerte. En tu turno puedes jugar normal o **arriesgarte a tirar los dados**: cada dado tiene una calavera en lugar del 1.') }),
    h('div', { class: 'mh-rules' },
      rule([6, 3], 'Un 6: **2 jugadas** seguidas', 'double'),
      rule([6, 6], 'Dos 6: **3 jugadas** seguidas', 'triple'),
      rule([SKULL, 4], 'Una calavera: pierdes el turno y el rival hace **2 jugadas**', 'skull'),
      rule([SKULL, SKULL], 'Dos calaveras: pierdes el turno y el rival hace **3 jugadas**', 'skull2'),
      rule([6, SKULL], 'Un 6 y una calavera: **una pieza tuya juega al azar**', 'chaos'),
      rule([2, 5], 'Cualquier otra tirada: **pierdes el turno**', 'lost')),
    h('p', { class: 'muted small' }, 'Si te dan jaque no puedes tirar: primero sal del jaque. Si una de tus jugadas da jaque, se acaba tu racha y el rival responde.'),
    h('label', {}, 'Rival'),
    seg({ bot: 'Contra el bot', local: '2 jugadores (local)' }, () => p.vs, (v) => { p.vs = v; }),
    botEl, localEl,
    h('button', { class: 'primary wide', onclick: async () => {
      savePrefs(p);
      settings.set('botLevel', level);
      const userColor = p.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : p.color;
      const g = newGame(p.vs, level, userColor, p.flip);
      await store.set(KEY, g);
      game(root, g);
    } }, icon('flame'), 'Empezar el caos')));
  show();
}

function newGame(vs, level, userColor, flip) {
  return {
    id: uid(), vs, level, userColor, flip, startedAt: Date.now(),
    fen: new Chess().fen(), last: null, log: [], result: null,
    turn: { color: 'w', left: 1, rolled: false, bonus: false, moved: 0 },
  };
}

// ---------------------------------------------------------------- partida
function game(root, g) {
  const isBot = g.vs === 'bot';
  const botColor = isBot ? other(g.userColor) : null;
  let destroyed = false, busy = false, botRunning = false;
  const chess = () => new Chess(g.fen);
  /** Qué ha pasado con la tirada, dicho para quien juega (tú / el bot / las blancas). */
  function tell(kind, color) {
    const you = isBot && color !== botColor;
    const S = isBot ? (you ? 'Tú' : 'El bot') : `Las ${NAME[color].toLowerCase()}`;
    const R = isBot ? (you ? 'el bot' : 'tú') : `las ${NAME[other(color)].toLowerCase()}`;
    const v = (bot, both, tu) => (you ? tu : isBot ? bot : both);
    const rv = isBot ? (you ? 'hace' : 'haces') : 'hacen';
    switch (kind) {
      case 'triple': return `${S} ${v('hace', 'hacen', 'haces')} **3 jugadas** seguidas.`;
      case 'double': return `${S} ${v('hace', 'hacen', 'haces')} **2 jugadas** seguidas.`;
      case 'skull2': return `${S} ${v('pierde', 'pierden', 'pierdes')} el turno y ${R} ${rv} **3 jugadas**.`;
      case 'skull': return `${S} ${v('pierde', 'pierden', 'pierdes')} el turno y ${R} ${rv} **2 jugadas**.`;
      case 'chaos': return `Una pieza ${isBot ? (you ? 'tuya' : 'del bot') : `de las ${NAME[color].toLowerCase()}`} juega **al azar**.`;
      default: return `${S} ${v('pierde', 'pierden', 'pierdes')} **el turno**.`;
    }
  }

  const wrap = h('div', { class: 'board-wrap' });
  const tray = h('div', { class: 'dice-tray', hidden: true });
  const box = h('div', { class: 'mayhem-box' }, wrap, tray);
  const topBar = h('div', { class: 'player-bar' });
  const botBar = h('div', { class: 'player-bar' });
  const status = h('div', { class: 'status mh-status' });
  const diceBox = h('div', { class: 'mh-dicebox' });
  const logEl = h('div', { class: 'mh-log' });
  const actions = h('div', { class: 'actions' });
  const canMove = () => (busy || g.result || (isBot && g.turn.color === botColor) ? null : g.turn.color);
  const board = new Board(wrap, { orientation: isBot ? g.userColor : (g.flip ? g.turn.color : 'w'), movable: canMove, onMove: (f, t, p) => userMove(f, t, p) });

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, topBar, box, botBar),
    h('div', { class: 'side-col' }, status, diceBox, logEl, actions)));

  const persist = () => store.set(KEY, g);

  function bars() {
    const top = board.orientation === 'w' ? 'b' : 'w';
    const bar = (c) => h('div', { class: 'who' }, h('span', { class: 'name' + (g.turn.color === c && !g.result ? ' thinking' : '') }, icon(isBot && c === botColor ? 'bot' : 'user'), isBot ? (c === botColor ? `Bot (~${levelInfo(g.level).elo})` : 'Tú') : NAME[c]),
      g.turn.color === c && !g.result && g.turn.left > 1 ? h('span', { class: 'mh-left' }, `×${g.turn.left}`) : '');
    topBar.replaceChildren(bar(top));
    botBar.replaceChildren(bar(other(top)));
  }

  function renderLog() {
    logEl.replaceChildren(...g.log.slice(-40).map((e) => {
      if (e.t === 'dice') return h('div', { class: 'mh-entry dice ' + e.kind }, h('span', { class: 'mh-dice' }, ...e.dice.map((f) => dieEl(f, 'mini'))), h('span', { html: rich(e.title) }));
      if (e.t === 'move') return h('div', { class: 'mh-entry move' }, h('span', { class: 'mh-dot ' + e.color }), h('span', {}, `${NAME[e.color]}: `, h('strong', {}, fmtSan(e.san)), e.tag ? h('span', { class: 'muted small' }, ` (${e.tag})`) : ''));
      return h('div', { class: 'mh-entry note muted small' }, e.text);
    }));
    logEl.scrollTop = logEl.scrollHeight;
  }

  function render() {
    bars();
    renderLog();
    const c = chess();
    const T = g.turn;
    if (g.result) { renderActions(); return; }
    const mine = !isBot || T.color !== botColor;
    let text = isBot ? (mine ? 'Tu turno' : 'El bot está pensando…') : `Turno de ${NAME[T.color]}`;
    if (T.left > 1) text += ` · ${T.left} jugadas seguidas`;
    else if (T.moved > 0) text += ' · última jugada de la racha';
    status.replaceChildren(text);
    const canRoll = mine && !busy && !T.rolled && !T.bonus && T.moved === 0 && !c.inCheck();
    diceBox.replaceChildren(
      h('button', { class: 'primary mh-roll', disabled: !canRoll, onclick: () => roll() }, icon('flame'), 'Tirar los dados'),
      h('span', { class: 'muted small' }, c.inCheck() && mine ? 'Estás en jaque: no puedes tirar.' : T.bonus ? 'Turno extra: no se tiran dados.' : T.rolled ? 'Ya has tirado en este turno.' : 'Opcional: o juegas normal, o te arriesgas.'));
    renderActions();
  }

  function renderActions() {
    if (g.result) {
      actions.replaceChildren(
        h('button', { class: 'primary', onclick: async () => { await store.del(KEY); setup(root); } }, icon('plus'), 'Nueva partida'),
        h('button', { onclick: async () => { const ng = newGame(g.vs, g.level, isBot ? other(g.userColor) : 'w', g.flip); await store.set(KEY, ng); game(root, ng); } }, icon('repeat'), 'Revancha'));
      return;
    }
    actions.replaceChildren(
      h('button', { onclick: () => { board.flip(); bars(); }, title: 'Girar tablero' }, icon('flip')),
      h('button', { class: 'danger', onclick: () => {
        if (!confirm(isBot ? '¿Rendirte?' : `¿Se rinden las ${NAME[g.turn.color].toLowerCase()}?`)) return;
        const loser = isBot ? g.userColor : g.turn.color;
        finish(loser === 'w' ? '0-1' : '1-0', 'abandono');
      } }, icon('flag'), 'Rendirse'));
  }

  function log(e) { g.log.push(e); if (g.log.length > 200) g.log.splice(0, g.log.length - 200); }

  function finish(result, termination) {
    if (g.result) return;
    g.result = result;
    g.termination = termination;
    const draw = result === '1/2-1/2';
    const winner = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
    let head;
    if (draw) head = 'Tablas';
    else if (isBot) head = winner === g.userColor ? '¡Has ganado!' : 'Has perdido';
    else head = `¡Ganan las ${NAME[winner].toLowerCase()}!`;
    const good = draw ? 'draw' : !isBot || winner === g.userColor ? 'win' : 'loss';
    status.replaceChildren(h('div', { class: 'result ' + good }, icon(good === 'win' ? 'trophy' : draw ? 'equal' : 'flag'), h('strong', {}, head), ` · ${result} por ${termination}`));
    diceBox.replaceChildren();
    playSound(good === 'loss' ? 'end' : 'good');
    persist();
    bars();
    renderActions();
  }

  /** Empieza el turno de `color` (con `left` jugadas: más de 1 = turno extra por calaveras). */
  function nextTurn(color, left = 1) {
    g.turn = { color, left, rolled: left > 1, bonus: left > 1, moved: 0 };
    const c = chess();
    if (!c.moves().length) return finish(c.inCheck() ? (color === 'w' ? '0-1' : '1-0') : '1/2-1/2', c.inCheck() ? 'jaque mate' : 'rey ahogado');
    if (!isBot && g.flip) board.setOrientation(color);
    board.setPosition(g.fen, { lastMove: g.last });
    persist();
    render();
    maybeBot();
  }

  /** Una jugada (tuya, del bot o al azar) ya hecha en `c`. */
  async function afterMove(m, c, tag = '') {
    g.fen = c.fen();
    g.last = { from: m.from, to: m.to };
    log({ t: 'move', color: g.turn.color, san: m.san, tag });
    g.turn.left--;
    g.turn.moved++;
    board.setPosition(g.fen, { lastMove: g.last, animate: m });
    soundForMove(m, c);
    if (c.isCheckmate()) return finish(g.turn.color === 'w' ? '1-0' : '0-1', 'jaque mate');
    if (c.isInsufficientMaterial()) return finish('1/2-1/2', 'material insuficiente');
    if (c.isDrawByFiftyMoves()) return finish('1/2-1/2', 'regla de los 50 movimientos');
    if (g.turn.left > 0) {
      if (c.inCheck()) log({ t: 'note', text: '¡Jaque! Se acaba la racha: el rival responde.' });
      else {
        const again = passTurn(g.fen);
        if (new Chess(again).moves().length) {
          g.fen = again;
          board.setPosition(g.fen, { lastMove: g.last });
          persist();
          render();
          maybeBot();
          return;
        }
      }
    }
    nextTurn(other(g.turn.color));
  }

  function userMove(from, to, promotion) {
    if (canMove() !== g.turn.color) return;
    const c = chess();
    const m = tryMove(c, { from, to, promotion });
    if (!m) return;
    afterMove(m, c);
  }

  async function showDice(dice, o) {
    tray.hidden = false;
    tray.className = 'dice-tray';
    const row = h('div', { class: 'tray-dice' });
    const banner = h('div', { class: 'tray-banner' });
    tray.replaceChildren(row, banner);
    for (let i = 0; i < 9; i++) {
      row.replaceChildren(...[0, 1].map(() => dieEl(1 + Math.floor(Math.random() * 6), 'rolling')));
      playSound('move');
      await sleep(70 + i * 12);
      if (destroyed) return;
    }
    row.replaceChildren(...dice.map((f) => dieEl(f, 'landed')));
    tray.classList.add('k-' + o.kind);
    banner.replaceChildren(h('strong', {}, o.title), h('span', { html: rich(tell(o.kind, g.turn.color)) }));
    playSound(o.moves > 0 ? 'good' : o.kind === 'chaos' ? 'check' : 'bad');
    await sleep(1500);
    if (destroyed) return;
    tray.hidden = true;
  }

  async function roll() {
    if (busy || g.result || g.turn.rolled || g.turn.moved) return;
    busy = true;
    g.turn.rolled = true;
    render();
    const color = g.turn.color;
    const dice = rollDice();
    const o = outcome(dice);
    await showDice(dice, o);
    if (destroyed) return;
    log({ t: 'dice', color, dice, kind: o.kind, title: o.title + ' ' + tell(o.kind, color) });
    busy = false;
    if (o.moves > 0) {
      g.turn.left = o.moves;
      persist();
      render();
      maybeBot();
    } else if (o.kind === 'chaos') {
      const c = chess();
      const m = tryMove(c, randomMove(g.fen));
      g.turn.left = 1;
      afterMove(m, c, 'al azar');
    } else {
      g.fen = passTurn(g.fen);
      nextTurn(other(color), o.rivalMoves);
    }
  }

  async function maybeBot() {
    if (!isBot || g.result || g.turn.color !== botColor || botRunning || busy || destroyed) return;
    botRunning = true;
    await sleep(450);
    const T = g.turn;
    // el bot a veces se arriesga con los dados (más cuanto peor le va… o por pura locura)
    if (!T.rolled && !T.bonus && T.moved === 0 && !chess().inCheck() && Math.random() < 0.3) {
      botRunning = false;
      return roll();
    }
    const fen = g.fen;
    const uci = await botMove(eng(), fen, g.level, eng().token());
    botRunning = false;
    if (destroyed || g.result || g.fen !== fen) return;
    const c = chess();
    const m = uci && tryMove(c, uci);
    if (m) afterMove(m, c);
  }

  board.setPosition(g.fen, { lastMove: g.last });
  if (!g.log.length) log({ t: 'note', text: isBot ? `Juegas con ${NAME[g.userColor].toLowerCase()}. En cada turno puedes tirar los dados… o no.` : 'Dos jugadores. En cada turno, el que mueve decide si tira los dados.' });
  render();
  maybeBot();

  return () => { destroyed = true; if (!g.result) persist(); };
}
