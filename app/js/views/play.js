// Pantalla de juego: escalera de rivales o partida libre, con profesor opcional.
import { Chess, h, uid, tryMove, fmtClock, soundForMove, playSound, moveRows } from '../util.js';
import { Board } from '../board.js';
import { Engine } from '../engine.js';
import { LEVELS, levelInfo, botMove } from '../bot.js';
import { store, settings, saveGame } from '../store.js';
import { san as fmtSan } from '../notation.js';
import { icon } from '../icons.js';
import { Coach } from '../coach.js';
import { BOTS, botById, getLadder, ladderStatus, recordLadder } from '../ladder.js';
import { addActivity } from '../learn/progress.js';
import { rich } from '../learn/player.js';
import { REPERTOIRE } from '../learn/content/aperturas.js';
import { repForColor, bookState, pickBookMove } from '../book.js';
import { endgame } from '../insights.js';
import { findLesson } from '../learn/course.js';
import { capturesEl } from '../material.js';
import { claudeAvailable, ClaudeLink, gameState, insightFor } from '../claude.js';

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

export function avatar(bot, size = '') {
  return h('span', { class: 'avatar ' + size, style: { background: bot.color } }, bot.id === 'queso' ? h('img', { src: 'assets/icon.svg', alt: '' }) : bot.name[0]);
}

async function setupScreen(root) {
  let mode = settings.get('playMode');
  const claudeOk = await claudeAvailable();
  if (mode === 'claude' && !claudeOk) mode = 'free';
  let level = settings.get('botLevel');
  let color = settings.get('botColor');
  let time = settings.get('time');
  let opening = settings.get('openingMode');
  if (time === 'sin') time = 'inf';
  const ladder = ladderStatus(await getLadder());
  let botId = settings.get('ladderBot');
  if (!ladder.find((x) => x.bot.id === botId && x.open)) botId = (ladder.filter((x) => x.open).at(-1) || ladder[0]).bot.id;

  // --- escalera
  const ladderEl = h('div', { class: 'ladder' });
  const drawLadder = () => ladderEl.replaceChildren(...ladder.map((x, i) => {
    const sel = x.bot.id === botId;
    return h(x.open ? 'button' : 'div', {
      class: 'bot-card' + (x.open ? '' : ' locked') + (sel ? ' on' : '') + (x.beaten ? ' beaten' : ''),
      onclick: x.open ? () => { botId = x.bot.id; drawLadder(); } : null,
    },
    avatar(x.bot),
    h('span', { class: 'bc-text' },
      h('strong', {}, x.bot.name, ' ', h('span', { class: 'muted small' }, `~${LEVELS[x.bot.level].elo}`)),
      h('span', { class: 'muted small' }, x.open ? x.bot.bio : `Gana a ${ladder[i - 1].bot.name} para desbloquearlo.`)),
    h('span', { class: 'bc-state' }, x.beaten ? icon('trophy') : x.open ? '' : icon('lock'),
      x.res.w + x.res.d + x.res.l ? h('span', { class: 'muted small' }, `${x.res.w}-${x.res.d}-${x.res.l}`) : ''));
  }));
  drawLadder();

  // --- partida libre
  const lvlLabel = h('div', { class: 'big' });
  const updateLabel = () => {
    const L = levelInfo(level);
    lvlLabel.replaceChildren(h('span', { class: 'hl' }, `Nivel ${level + 1}`), ` · ${L.label} · ~${L.elo === 3000 ? '3000+' : L.elo} Elo`);
  };
  const slider = h('input', { type: 'range', min: 0, max: LEVELS.length - 1, value: level, oninput: (e) => { level = +e.target.value; updateLabel(); } });
  updateLabel();
  const freeEl = h('div', {}, h('label', {}, 'Dificultad'), lvlLabel, slider);

  // --- contra Claude (solo con serve.py --claude en este ordenador)
  const claudeState = h('p', { class: 'muted small' });
  const claudeEl = h('div', { class: 'claude-setup' },
    h('p', {}, h('strong', {}, 'Claude juega contra ti y te va guiando: '), 'elige sus jugadas con ayuda de Stockfish, te explica sus planes y los tuyos, y te marca casillas y flechas en el tablero. Puedes preguntarle lo que quieras durante la partida.'),
    h('p', { class: 'muted small' }, 'En Claude Code, abierto en la carpeta de CHESSE, escribe ', h('code', {}, '/partida'), '. Sin reloj: Claude tarda unos segundos en cada jugada.'),
    claudeState);
  if (claudeOk) claudeState.textContent = claudeOk.claudeListening ? 'Claude está conectado y te espera.' : 'Claude aún no está conectado: puedes empezar igual y escribir /partida después.';
  let extras = null;
  const showMode = () => {
    ladderEl.hidden = mode !== 'ladder'; freeEl.hidden = mode !== 'free'; claudeEl.hidden = mode !== 'claude';
    if (extras) extras.hidden = mode === 'claude';
  };

  const cMin = h('input', { type: 'number', min: 1, max: 300, value: settings.get('customMin'), onchange: (e) => settings.set('customMin', e.target.value) });
  const cInc = h('input', { type: 'number', min: 0, max: 120, value: settings.get('customInc'), onchange: (e) => settings.set('customInc', e.target.value) });
  const custom = h('div', { class: 'custom-time' }, h('label', {}, cMin, ' minutos'), h('label', {}, '+ ', cInc, ' s por jugada'));
  const showCustom = () => { custom.hidden = time !== 'custom'; };
  showCustom();
  // con blancas hay varios repertorios (Escocesa, Gambito de Dama, Gambito Alien): eliges cuál juega el bot
  const whiteReps = Object.values(REPERTOIRE).filter((r) => r.color === 'w');
  let repW = localStorage.getItem('chesse:repW');
  if (!REPERTOIRE[repW] || REPERTOIRE[repW].color !== 'w') repW = whiteReps[0].id;
  const repWEl = h('div', {}, h('label', {}, 'Repertorio con blancas'),
    seg(Object.fromEntries(whiteReps.map((r) => [r.id, r.name])), () => repW, (v) => { repW = v; localStorage.setItem('chesse:repW', v); }));
  const showRepW = () => { repWEl.hidden = opening !== 'rep' || color === 'b'; };
  showRepW();
  const coachBox = h('input', { type: 'checkbox', checked: settings.get('coach') === 'on', onchange: (e) => settings.set('coach', e.target.checked ? 'on' : 'off') });

  root.replaceChildren(h('div', { class: 'card setup' },
    h('h2', {}, 'Jugar'),
    h('a', { class: 'mayhem-link', href: '#/mayhem' }, icon('flame'), h('span', { class: 'ml-text' }, h('strong', {}, 'Mayhem'), h('span', { class: 'small' }, ' · ajedrez con dados: contra el bot o 2 jugadores')), icon('next')),
    seg({ ladder: ['trophy', 'Escalera de rivales'], free: ['sliders', 'Partida libre'], ...(claudeOk ? { claude: ['chat', 'Contra Claude'] } : {}) }, () => mode, (v) => { mode = v; settings.set('playMode', v); }, showMode),
    ladderEl, freeEl, claudeEl,
    h('label', {}, 'Juegas con'),
    seg({ w: 'Blancas', b: 'Negras', r: 'Al azar' }, () => color, (v) => { color = v; }, showRepW),
    extras = h('div', {},
    h('label', {}, 'Apertura'),
    seg({ free: ['pawn', 'Libre'], rep: ['book', 'Mi repertorio'] }, () => opening, (v) => { opening = v; settings.set('openingMode', v); }, showRepW),
    h('p', { class: 'muted small' }, 'Con «Mi repertorio», el bot juega las líneas que estudias: con blancas, el repertorio que elijas; con negras, la Caro-Kann. Si te sales de la teoría, te avisa.'),
    repWEl,
    h('label', {}, 'Ritmo'),
    seg(TIME_LABEL, () => time, (v) => { time = v; }, showCustom),
    custom,
    h('label', { class: 'check' }, coachBox, h('span', {}, h('strong', {}, 'Profesor en la partida'), h('span', { class: 'muted small' }, ' · te avisa antes de un error grave y te da pistas'))),
    h('label', {}, 'Velocidad de respuesta del bot'),
    delayControl()),
    h('button', { class: 'primary wide', onclick: async () => {
      settings.set('botLevel', level); settings.set('botColor', color); settings.set('time', time); settings.set('ladderBot', botId);
      const userColor = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
      const tc = time === 'custom' ? [Math.max(1, +cMin.value || 10), Math.max(0, +cInc.value || 0)] : TIMES[time];
      if (mode === 'claude') {
        const g = newGame({ level, userColor, time: 'inf', tc: null, coach: false });
        g.opponent = 'claude';
        g.chat = [];
        await store.set('current', g);
        await playEngine().newGame();
        gameScreen(root, g);
        return;
      }
      const bot = mode === 'ladder' ? botById(botId) : null;
      const g = newGame({ level: bot ? bot.level : level, botId: bot?.id || null, userColor, time: tc ? `${tc[0]}+${tc[1]}` : 'inf', tc, coach: coachBox.checked,
        rep: opening === 'rep' ? (userColor === 'w' ? repW : repForColor(userColor)?.id) : null });
      await store.set('current', g);
      await playEngine().newGame();
      gameScreen(root, g);
    } }, icon('pawn'), 'Empezar'),
  ));
  showMode();
}

export function newGame({ level, botId = null, userColor, time, tc, coach = false, rep = null, line = null }) {
  return {
    id: uid(), level, botId, userColor, time, moves: [], startedAt: Date.now(), undos: 0, hints: 0, coachSaves: 0, coach, rep, line,
    tc: tc || null, clocks: tc ? { w: tc[0] * 60000, b: tc[0] * 60000 } : null, inc: tc ? tc[1] * 1000 : 0,
  };
}

function gameScreen(root, g) {
  const chess = new Chess(g.startFen || undefined);
  for (const u of g.moves) tryMove(chess, u);
  const L = levelInfo(g.level);
  const bot = g.botId ? botById(g.botId) : null;
  const isClaude = g.opponent === 'claude';
  const botName = isClaude ? 'Claude' : bot ? `${bot.name} (~${L.elo})` : `Bot · ${L.label} (~${L.elo})`;
  const rivalName = isClaude ? 'Claude' : bot ? bot.name : 'El bot';
  const coach = new Coach();
  let token = null;
  let tickTimer = null;
  let lastTick = Date.now();
  let destroyed = false;
  let hintLevel = 0;
  let coachBusy = false;
  let learned = {};
  /** Jugada que se está viendo al ir hacia atrás (null = la posición actual). */
  let viewPly = null;
  let stash = null;
  let caps = { w: null, b: null };
  const learnedReady = store.get('openings:state').then((s) => { learned = s?.lines || {}; });
  /** Estado del libro del repertorio (null si la partida no usa repertorio). */
  const book = () => (g.rep && !g.startFen ? bookState(g.rep, g.moves, g.line) : null);
  const lineName = (ls) => (ls.length === 1 ? ls[0].name : REPERTOIRE[g.rep].name);
  /** Con el profesor activo, avisa una vez de cada tipo de final y de su técnica. */
  function endgameTip() {
    if (!g.coach || g.result) return;
    const e = endgame(chess.fen(), g.userColor);
    if (!e || (g.egTips ||= []).includes(e.key)) return;
    g.egTips.push(e.key);
    const l = findLesson(e.lesson);
    say([icon('flag'), 'Final: ' + e.title], e.text, l ? [h('a', { class: 'lesson-link', href: `#/learn/lesson/${e.lesson}` }, icon('cap'), `Lección: ${l.title}`)] : []);
  }
  function bookEnded(after) {
    const l = after.ended[0] || after.lines[0];
    if (!l) return;
    g.opening = l.name;
    say([icon('book'), '¡Línea completada!'], `Has llegado al final de **${l.name}** sin salirte de la teoría. A partir de aquí ya no hay libro: aplica los planes de la línea.`);
  }

  const boardWrap = h('div', { class: 'board-wrap' });
  const topBar = h('div', { class: 'player-bar' });
  const botBar = h('div', { class: 'player-bar' });
  const movesEl = h('div', { class: 'movelist' });
  const status = h('div', { class: 'status' });
  const coachEl = h('div', { class: 'coach', hidden: true });
  const viewEl = h('div', { class: 'view-note', hidden: true });
  const nav = h('div', { class: 'nav play-nav' });
  const actions = h('div', { class: 'actions' });

  const board = new Board(boardWrap, {
    orientation: g.userColor,
    movable: () => (viewPly == null && !g.result && !coachBusy && chess.turn() === g.userColor ? g.userColor : null),
    onMove: (from, to, promotion) => userMove(from, to, promotion),
    // premove: mientras piensa el bot puedes dejar preparada tu jugada
    premovable: () => (viewPly == null && !g.result && !coachBusy && chess.turn() !== g.userColor && settings.get('premove') !== 'off' ? g.userColor : null),
    onPremove: () => showStatus(),
    onPremoveCancel: () => showStatus(),
  });
  function showStatus() {
    if (g.result) return;
    status.textContent = chess.turn() === g.userColor ? 'Tu turno' : `${rivalName} está pensando…`;
    const bk = book();
    if (bk?.next.length) status.append(h('span', { class: 'book-info' }, ' · ', icon('book'), ' Teoría: ' + lineName(bk.lines)));
    const q = board.premoves;
    if (q.length) status.append(h('span', { class: 'pre-info' }, ` · ${q.length > 1 ? `${q.length} premoves` : 'Premove'}: ${q.map((p) => `${p.from}→${p.to}`).join(', ')} (clic fuera para cancelar)`));
  }
  function clearPremove() { board.setPremove(null); }

  // --- panel de Claude (partida contra Claude)
  const claudeMsgs = h('div', { class: 'claude-msgs' });
  const claudeConn = h('div', { class: 'claude-conn muted small' });
  const askInput = h('input', { type: 'text', maxlength: 500, placeholder: 'Pregúntale a Claude…', 'aria-label': 'Pregunta para Claude' });
  const claudeEl = isClaude ? h('div', { class: 'claude-panel' },
    h('div', { class: 'coach-title' }, icon('chat'), 'Claude', claudeConn),
    claudeMsgs,
    h('form', { class: 'claude-ask', onsubmit: (e) => { e.preventDefault(); ask(); } }, askInput, h('button', { type: 'submit', title: 'Enviar' }, icon('send')))) : '';
  function addMsg(text, from = 'claude', save = true) {
    claudeMsgs.append(h('div', { class: 'cmsg ' + from }, h('p', { html: rich(text) })));
    claudeMsgs.scrollTop = claudeMsgs.scrollHeight;
    if (save) { (g.chat ||= []).push({ from, text }); if (g.chat.length > 60) g.chat.splice(0, g.chat.length - 60); persist(); }
  }
  function setConn(j) {
    if (!isClaude) return;
    claudeConn.textContent = j.offline ? ' · sin conexión con serve.py' : j.claudeListening ? ' · conectado' : ' · no conectado: escribe /partida en Claude Code';
    claudeConn.classList.toggle('off', !!j.offline || !j.claudeListening);
  }
  const link = isClaude ? new ClaudeLink({ onCommand: (c) => claudeCommand(c), onStatus: setConn, guard: () => !destroyed && boardWrap.isConnected }) : null;
  let claudeReady = Promise.resolve(); // el aviso de partida nueva llega a Claude antes que el primer «te toca»
  const sendClaude = (type, extra = {}) => link?.send({ type, ...extra, state: gameState(chess, g) });
  function ask() {
    const t = askInput.value.trim();
    if (!t) return;
    askInput.value = '';
    addMsg(t, 'user');
    sendClaude('question', { text: t });
  }

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, topBar, boardWrap, botBar),
    h('div', { class: 'side-col' }, status, viewEl, coachEl, claudeEl, movesEl, nav, actions)));

  function say(title, text, extra = []) {
    coachEl.hidden = false;
    coachEl.replaceChildren(h('div', { class: 'coach-title' }, ...title), text ? h('p', { html: rich(text) }) : '', ...extra);
  }
  function hush() { coachEl.hidden = true; coachEl.replaceChildren(); board.setArrows([]); board.setMarks({}); }

  function bars() {
    const clk = (c) => (g.clocks
      ? h('span', { class: 'clock' + (chess.turn() === c && !g.result && !g.paused ? ' running' : '') + (g.clocks[c] < 20000 ? ' low' : '') }, fmtClock(g.clocks[c]))
      : h('span', { class: 'clock inf', title: 'Tiempo infinito' }, icon('infinity')));
    const botC = g.userColor === 'w' ? 'b' : 'w';
    const thinking = !g.result && chess.turn() === botC;
    topBar.replaceChildren(h('div', { class: 'who' }, h('span', { class: 'name' + (thinking ? ' thinking' : '') }, bot ? avatar(bot, 'small') : icon(isClaude ? 'chat' : 'bot'), botName), caps[botC] || ''), clk(botC));
    botBar.replaceChildren(h('div', { class: 'who' }, h('span', { class: 'name' }, icon('user'), 'Tú'), caps[g.userColor] || ''), clk(g.userColor));
  }

  function renderMoves() {
    const hist = chess.history();
    const cur = (viewPly ?? hist.length) - 1;
    const cell = (j) => (j == null
      ? h('span', { class: 'mv' }, hist.length ? '…' : '')
      : h('span', { class: 'mv' + (j === cur ? ' cur' : ''), onclick: () => goTo(j + 1) }, fmtSan(hist[j])));
    const rows = moveRows(g.startFen, hist.length).map((r) => h('div', { class: 'mrow' }, h('span', { class: 'num' }, r.num + '.'), cell(r.w), cell(r.b)));
    movesEl.replaceChildren(...rows);
    const el = viewPly != null && movesEl.querySelector('.cur');
    movesEl.scrollTop = el ? el.offsetTop - movesEl.clientHeight / 2 : movesEl.scrollHeight;
    renderNav();
  }

  // --- ir hacia atrás y adelante durante la partida (flechas, rueda, botones o clic en la jugada)
  function renderNav() {
    const n = g.moves.length, cur = viewPly ?? n;
    nav.replaceChildren(
      h('button', { onclick: () => goTo(0), disabled: cur === 0, title: 'Inicio (↑)' }, icon('first')),
      h('button', { onclick: () => goTo(cur - 1), disabled: cur === 0, title: 'Anterior (←)' }, icon('prev')),
      h('button', { onclick: () => goTo(cur + 1), disabled: cur === n, title: 'Siguiente (→)' }, icon('next')),
      h('button', { onclick: () => goTo(n), disabled: cur === n, title: 'Posición actual (↓)' }, icon('last')),
    );
  }
  function positionAt(k) {
    const c = new Chess(g.startFen || undefined);
    for (const u of g.moves.slice(0, k)) tryMove(c, u);
    return c;
  }
  function updateCaps(c) { caps = { w: capturesEl(c, 'w'), b: capturesEl(c, 'b') }; }
  /** Vuelve a la posición actual sin redibujar (lo hace quien llama). */
  function exitView() {
    if (viewPly == null) return;
    viewPly = null;
    boardWrap.classList.remove('viewing');
    viewEl.hidden = true;
    if (stash) { board.premoves = stash.premoves; board.arrows = stash.arrows; board.marks = stash.marks; stash = null; }
  }
  function goTo(k) {
    const n = g.moves.length;
    k = Math.max(0, Math.min(n, k));
    if (k === n) { if (viewPly != null) { exitView(); refresh(false); } return; }
    if (k === viewPly) return;
    const prev = viewPly ?? n;
    if (viewPly == null) {
      // los premoves y las flechas del profesor son de la posición actual: se guardan
      stash = { premoves: board.premoves, arrows: board.arrows, marks: board.marks };
      board.premoves = []; board.arrows = []; board.marks = {};
    }
    viewPly = k;
    const c = positionAt(k);
    const last = c.history({ verbose: true }).at(-1);
    board.setPosition(c.fen(), { lastMove: last ? { from: last.from, to: last.to } : null, animate: k === prev + 1 ? last : null });
    if (k === prev + 1 && last) soundForMove(last, c);
    boardWrap.classList.add('viewing');
    let label = 'la posición inicial';
    if (last) {
      const num = +c.fen().split(' ')[5] - (last.color === 'b' ? 1 : 0);
      label = `la jugada ${num}${last.color === 'w' ? '.' : '…'} ${fmtSan(last.san)}`;
    }
    viewEl.hidden = false;
    viewEl.replaceChildren(icon('eye'), h('span', {}, 'Estás viendo ', h('strong', {}, label)),
      h('button', { class: 'small', onclick: () => goTo(g.moves.length) }, 'Volver a la partida', icon('last')));
    updateCaps(c);
    bars();
    renderMoves();
  }
  const onKey = (e) => {
    // "Nueva" y "Revancha" reemplazan la pantalla: esta partida ya no escucha el teclado
    if (destroyed || !boardWrap.isConnected) { window.removeEventListener('keydown', onKey); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = g.moves.length, cur = viewPly ?? n;
    if (e.key === 'ArrowLeft') goTo(cur - 1);
    else if (e.key === 'ArrowRight') goTo(cur + 1);
    else if (e.key === 'ArrowUp' || e.key === 'Home') goTo(0);
    else if (e.key === 'ArrowDown' || e.key === 'End') goTo(n);
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  let wheelAcc = 0;
  boardWrap.addEventListener('wheel', (e) => {
    if (e.ctrlKey || !g.moves.length) return;
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (Math.sign(d) !== Math.sign(wheelAcc)) wheelAcc = 0;
    wheelAcc += d;
    if (Math.abs(wheelAcc) < 50) return; // un paso por "clic" de la rueda; en el touchpad, cada 50 px
    const step = Math.sign(wheelAcc);
    wheelAcc = 0;
    goTo((viewPly ?? g.moves.length) + step); // rueda abajo = adelante, arriba = atrás
  }, { passive: false });

  function renderActions() {
    if (g.result) {
      actions.replaceChildren(
        h('button', { class: 'primary', onclick: () => { location.hash = '#/analysis/' + g.id; } }, icon('search'), 'Analizar partida'),
        h('button', { onclick: async () => { await store.del('current'); setupScreen(root); } }, icon('plus'), 'Nueva'),
        h('button', { onclick: async () => { await store.del('current'); rematch(); } }, icon('repeat'), 'Revancha'),
      );
      return;
    }
    const myTurn = chess.turn() === g.userColor;
    actions.replaceChildren(
      isClaude && !myTurn ? h('button', { onclick: engineForClaude, title: 'Si Claude tarda o no está conectado, mueve el motor en su lugar' }, icon('bot'), 'Que mueva el motor') : '',
      h('button', { onclick: hint, disabled: !myTurn || coachBusy, title: 'Pista (cada pulsación da más ayuda)' }, icon('bulb'), hintLevel ? `Pista ${Math.min(hintLevel + 1, 3)}/3` : 'Pista'),
      h('button', { onclick: showThreat, disabled: !myTurn || coachBusy, title: '¿Qué amenaza el rival?' }, icon('eye'), 'Amenaza'),
      isClaude ? '' : h('button', { class: g.coach ? 'toggle on' : 'toggle', onclick: () => { g.coach = !g.coach; persist(); renderActions(); }, title: 'Profesor en la partida' }, icon('cap'), g.coach ? 'Profesor: sí' : 'Profesor: no'),
      h('button', { onclick: undo, title: 'Deshacer' }, icon('undo'), 'Deshacer'),
      h('button', { onclick: () => board.flip(), title: 'Girar tablero' }, icon('flip')),
      h('button', { onclick: offerDraw, title: 'Ofrecer tablas' }, icon('equal'), 'Tablas'),
      h('button', { class: 'danger', onclick: () => { if (confirm('¿Rendirte?')) finish(g.userColor === 'w' ? '0-1' : '1-0', 'abandono'); } }, icon('flag'), 'Rendirse'),
    );
  }

  function refresh(animate) {
    exitView();
    updateCaps(chess);
    const last = chess.history({ verbose: true }).at(-1);
    board.setPosition(chess.fen(), { lastMove: last ? { from: last.from, to: last.to } : null, animate: animate && last ? last : null });
    bars();
    renderMoves();
    renderActions();
    showStatus();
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

  function applyClock(color, sign = 1) { if (g.clocks) g.clocks[color] += sign * g.inc; }

  // ---------------- profesor
  async function hint() {
    if (viewPly != null) { exitView(); refresh(false); }
    if (chess.turn() !== g.userColor || g.result) return;
    hintLevel = Math.min(3, hintLevel + 1);
    g.hints++;
    persist();
    const bk = book();
    if (bk?.next.length) {
      const o = bk.next[0];
      say([icon('book'), 'Tu repertorio'], `Según tu repertorio juegas **${fmtSan(o.san)}**: ${o.comment}`);
      board.setArrows([{ from: o.uci.slice(0, 2), to: o.uci.slice(2, 4), color: 'var(--good)' }]);
      renderActions();
      return;
    }
    say([icon('bulb'), `Pista ${hintLevel}/3`], 'Pensando…');
    const fen = chess.fen();
    const r = await coach.hint(fen, hintLevel);
    if (destroyed || chess.fen() !== fen) return;
    if (!r) { say([icon('bulb'), 'Pista'], 'No encuentro nada especial: juega con calma.'); return; }
    say([icon('bulb'), `Pista ${hintLevel}/3`], r.text);
    board.setMarks(r.mark ? { [r.mark]: 'hint' } : {});
    board.setArrows(r.arrow ? [{ ...r.arrow, color: 'var(--good)' }] : []);
    renderActions();
  }

  async function showThreat() {
    if (viewPly != null) { exitView(); refresh(false); }
    say([icon('eye'), 'Amenaza del rival'], 'Mirando…');
    const fen = chess.fen();
    const t = await coach.threat(fen);
    if (destroyed || chess.fen() !== fen) return;
    if (!t) { say([icon('eye'), 'Amenaza del rival'], 'Estás en jaque: primero sal del jaque.'); return; }
    say([icon('eye'), 'Amenaza del rival'], t.text);
    board.setArrows([{ ...t.arrow, color: 'var(--coral)' }]);
  }

  async function userMove(from, to, promotion) {
    const fenBefore = chess.fen();
    const bkBefore = book();
    const m = tryMove(chess, { from, to, promotion });
    if (!m) return;
    const uci = m.from + m.to + (m.promotion || '');
    g.moves.push(uci);
    applyClock(m.color);
    soundForMove(m, chess);
    hush();
    hintLevel = 0;
    refresh(false);
    if (checkEnd()) { await persist(); return; }
    let theory = false;
    if (bkBefore?.next.length) {
      const exp = bkBefore.next.find((o) => o.uci === uci);
      if (exp) {
        theory = true;
        const after = book();
        if (!after.next.length) bookEnded(after);
      } else {
        playSound('bad');
        const o = bkBefore.next[0];
        board.setArrows([{ from: o.uci.slice(0, 2), to: o.uci.slice(2, 4), color: 'var(--good)' }]);
        coachBusy = true; g.paused = true;
        renderActions();
        status.textContent = 'Esa jugada no es la de tu repertorio';
        const decision = await new Promise((resolve) => {
          say([icon('book'), 'Te has salido de tu repertorio'], `En **${lineName(bkBefore.lines)}** la teoría es **${fmtSan(o.san)}**: ${o.comment}`, [
            h('div', { class: 'actions' },
              h('button', { class: 'primary', onclick: () => resolve('back') }, icon('undo'), 'Jugar la teoría'),
              h('button', { onclick: () => resolve('play') }, 'Seguir así')),
          ]);
        });
        coachBusy = false; g.paused = false;
        if (destroyed || g.result) return;
        if (decision === 'back') {
          chess.undo(); g.moves.pop(); applyClock(m.color, -1);
          clearPremove();
          hush();
          refresh(false);
          board.setArrows([{ from: o.uci.slice(0, 2), to: o.uci.slice(2, 4), color: 'var(--good)' }]);
          await persist();
          return;
        }
        g.bookExit = { ply: g.moves.length - 1, by: 'user', expected: o.san, played: m.san };
        g.opening = lineName(bkBefore.lines);
        hush();
        refresh(false);
      }
    }
    if (g.coach && !theory) {
      coachBusy = true; g.paused = true;
      status.textContent = 'El profesor está mirando tu jugada…';
      renderActions();
      const review = await coach.review(fenBefore, uci);
      if (destroyed || g.result) return;
      if (review) {
        playSound('bad');
        board.setArrows(review.refutation ? [{ ...review.refutation, color: 'var(--coral)' }] : []);
        const decision = await new Promise((resolve) => {
          say([icon('cap'), review.severity === 'grave' ? '¡Cuidado! Eso es un error grave' : '¿Seguro? Eso es un error'], review.text, [
            h('div', { class: 'actions' },
              h('button', { class: 'primary', onclick: () => resolve('back') }, icon('undo'), 'Cambiar jugada'),
              h('button', { onclick: () => resolve('play') }, 'Jugar igualmente')),
          ]);
        });
        if (decision === 'back') {
          chess.undo(); g.moves.pop(); applyClock(m.color, -1);
          clearPremove();
          g.coachSaves++;
          coachBusy = false; g.paused = false;
          hush();
          say([icon('cap'), 'Profesor'], 'Piensa otra jugada. La flecha roja era la respuesta del rival. Si necesitas ayuda, pulsa **Pista**.');
          board.setPosition(chess.fen());
          refresh(false);
          board.setArrows(review.refutation ? [{ ...review.refutation, color: 'var(--coral)' }] : []);
          await persist();
          return;
        }
        hush();
      }
      coachBusy = false; g.paused = false;
    }
    await persist();
    renderActions();
    endgameTip();
    botTurn();
  }

  async function botTurn() {
    if (g.result || chess.turn() === g.userColor) return;
    status.textContent = `${rivalName} está pensando…`;
    if (isClaude) { renderActions(); claudeReady.then(() => sendClaude('your-turn')); return; } // la jugada llega como orden «move»
    token = playEngine().token();
    const myToken = token;
    const fen = chess.fen();
    const t0 = Date.now();
    let wait = botDelay(chess);
    if (g.clocks) wait = Math.min(wait, g.clocks[chess.turn()] * 0.05);
    let uci = null;
    const bk = book();
    if (bk?.next.length) {
      await learnedReady;
      uci = pickBookMove(bk.next, learned)?.uci;
      wait = Math.min(wait, 900);
    }
    if (!uci) uci = await botMove(playEngine(), fen, g.level, myToken, bot?.style);
    const rest = wait - (Date.now() - t0);
    if (rest > 0) await new Promise((r) => setTimeout(r, rest));
    if (destroyed || myToken.cancelled || g.result || chess.fen() !== fen) return;
    const m = tryMove(chess, uci);
    if (!m) return;
    await landRival(m, bk);
  }

  /** La jugada del rival (bot, Claude o el motor en su lugar) ya está hecha en `chess`: la registra y sigue. */
  async function landRival(m, bk = null) {
    g.moves.push(m.from + m.to + (m.promotion || ''));
    applyClock(m.color);
    if (!isClaude) soundForMove(m, chess);
    exitView(); // si estabas mirando jugadas anteriores, vuelves a la partida
    const pm = board.premoves[0] || null;
    if (bk?.next.length) { const after = book(); if (!after.next.length) bookEnded(after); }
    refresh(true);
    await persist();
    if (checkEnd()) return;
    if (pm) {
      const test = new Chess(chess.fen());
      if (tryMove(test, pm)) {
        board.premoves = board.premoves.slice(1);
        await new Promise((r) => setTimeout(r, 80));
        if (!destroyed && !g.result) userMove(pm.from, pm.to, pm.promotion);
        return;
      }
      const n = board.premoves.length;
      board.setPremove(null);
      status.append(h('span', { class: 'pre-info' }, n > 1 ? ` · Premoves cancelados: ${pm.from}→${pm.to} ya no era legal` : ' · Premove cancelado: ya no era legal'));
    }
    endgameTip();
    if (g.coach) coach.prepare(chess.fen());
  }

  // ---------------- órdenes de Claude (ya validadas en claude.js)
  async function claudeCommand(c) {
    const ok = (data = null) => c.id && link.reply(c.id, true, data);
    const fail = (err, data = null) => c.id && link.reply(c.id, false, data, err);
    // con el tablero en una jugada anterior, las flechas se guardan para la posición actual
    const tgt = viewPly != null && stash ? stash : board;
    const paint = () => { if (tgt === board) { board.setArrows(board.arrows); board.setMarks(board.marks); } };
    switch (c.type) {
      case 'say': addMsg(c.text); return ok();
      case 'arrows': tgt.arrows = c.arrows; paint(); return ok();
      case 'marks': tgt.marks = c.marks; paint(); return ok();
      case 'clear': tgt.arrows = []; tgt.marks = {}; paint(); return ok();
      case 'insight': return ok(await insightFor(chess.fen(), g.userColor));
      case 'move': {
        if (g.result) return fail('la partida ha terminado', gameState(chess, g));
        if (chess.turn() === g.userColor) return fail('no es tu turno: espera la jugada del usuario', gameState(chess, g));
        const test = new Chess(chess.fen());
        const isUci = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(c.move);
        let m = isUci ? tryMove(test, c.move) : null;
        if (!m) { try { m = test.move(c.move.replace(/0/g, 'O')); } catch { m = null; } }
        if (!m) return fail(`jugada ilegal: ${c.move}`, { legal: chess.moves() });
        tryMove(chess, m.from + m.to + (m.promotion || ''));
        if (c.text) addMsg(c.text);
        soundForMove(m, chess);
        await landRival(m);
        return ok({ san: m.san, ...gameState(chess, g) });
      }
      default: return fail('orden desconocida');
    }
  }

  /** Si Claude no contesta, el motor mueve por él (al nivel elegido) y se lo cuenta. */
  async function engineForClaude() {
    if (g.result || chess.turn() === g.userColor) return;
    const fen = chess.fen();
    token = playEngine().token();
    const uci = await botMove(playEngine(), fen, g.level, token);
    if (destroyed || g.result || chess.fen() !== fen) return;
    const m = tryMove(chess, uci);
    if (!m) return;
    soundForMove(m, chess);
    await landRival(m);
    addMsg(`El motor ha jugado **${fmtSan(m.san)}** por Claude.`, 'sys');
    sendClaude('engine-moved', { san: m.san });
  }

  async function undo() {
    if (g.result || !g.moves.length || coachBusy) return;
    if (token) playEngine().cancel(token);
    if (chess.turn() !== g.userColor) { chess.undo(); g.moves.pop(); }
    else { chess.undo(); g.moves.pop(); if (g.moves.length && chess.turn() !== g.userColor) { chess.undo(); g.moves.pop(); } }
    g.undos++;
    if (g.bookExit && g.moves.length <= g.bookExit.ply) { g.bookExit = null; g.opening = null; }
    clearPremove();
    hush(); hintLevel = 0;
    refresh(false);
    await persist();
    if (isClaude) sendClaude('undo');
    if (chess.turn() !== g.userColor) botTurn();
  }

  async function offerDraw() {
    if (g.result) return;
    status.textContent = `${rivalName} está pensando tu oferta…`;
    const res = await playEngine().analyse(chess.fen(), { depth: 10 });
    const botToMove = chess.turn() !== g.userColor;
    const cp = res?.lines[0]?.mate != null ? (res.lines[0].mate > 0 ? 1000 : -1000) : (res?.lines[0]?.cp ?? 0);
    const botCp = botToMove ? cp : -cp;
    if (botCp <= 30 && chess.history().length >= 20) finish('1/2-1/2', 'tablas acordadas');
    else { status.textContent = 'Rechaza las tablas.'; setTimeout(() => !g.result && refresh(false), 1500); }
  }

  async function finish(result, termination) {
    if (g.result) return;
    g.result = result;
    g.termination = termination;
    board.setPremove(null);
    clearInterval(tickTimer);
    if (token) playEngine().cancel(token);
    coach.stop();
    const userWon = (result === '1-0' && g.userColor === 'w') || (result === '0-1' && g.userColor === 'b');
    const draw = result === '1/2-1/2';
    status.replaceChildren(h('div', { class: 'result ' + (userWon ? 'win' : draw ? 'draw' : 'loss') },
      icon(userWon ? 'trophy' : draw ? 'equal' : 'flag'),
      h('strong', {}, userWon ? '¡Has ganado!' : draw ? 'Tablas' : 'Has perdido'), ` · ${result} por ${termination}`));
    playSound(userWon ? 'good' : 'end');
    const outcome = userWon ? 'w' : draw ? 'd' : 'l';
    addActivity('games', userWon ? 15 : draw ? 8 : 4);
    if (isClaude) sendClaude('game-over', { result, termination });
    if (bot) {
      const unlocked = await recordLadder(bot.id, outcome);
      say([avatar(bot, 'small'), bot.name], userWon ? bot.win : draw ? 'Tablas. ¡La próxima la gano yo!' : bot.lose,
        unlocked ? [h('p', { class: 'hl' }, icon('trophy'), ` ¡Has desbloqueado a ${unlocked.name}!`)] : []);
    }
    const white = g.userColor === 'w' ? 'Tú' : botName;
    const black = g.userColor === 'b' ? 'Tú' : botName;
    chess.setHeader('Event', bot ? `CHESSE · Escalera (${bot.name})` : isClaude ? 'CHESSE vs Claude' : 'CHESSE vs bot');
    chess.setHeader('Date', new Date(g.startedAt).toISOString().slice(0, 10).replace(/-/g, '.'));
    chess.setHeader('White', white);
    chess.setHeader('Black', black);
    chess.setHeader('Result', result);
    if (g.tc) chess.setHeader('TimeControl', `${g.tc[0] * 60}+${g.tc[1]}`);
    await saveGame({
      id: g.id, date: g.startedAt, white, black, userColor: g.userColor, result, termination, botId: g.botId, startFen: g.startFen, opening: g.opening, rep: g.rep, bookExit: g.bookExit || null,
      moves: g.moves, pgn: chess.pgn(), level: g.level, opponent: g.opponent || null, time: g.time, undos: g.undos, hints: g.hints, coachSaves: g.coachSaves, coached: !!g.coach, analysis: null,
    });
    await persist();
    refresh(false);
  }

  function rematch() {
    const keep = g.startFen || g.rep;
    const ng = newGame({ level: g.level, botId: g.botId, userColor: keep ? g.userColor : (g.userColor === 'w' ? 'b' : 'w'), time: g.time, tc: g.tc, coach: g.coach, rep: g.rep, line: g.line });
    if (g.startFen) { ng.startFen = g.startFen; ng.opening = g.opening; }
    if (isClaude) { ng.opponent = 'claude'; ng.chat = []; }
    store.set('current', ng).then(() => gameScreen(root, ng));
  }

  if (g.clocks) {
    tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = now - lastTick;
      lastTick = now;
      if (g.result || g.paused || !g.moves.length) return; // el reloj arranca tras la primera jugada
      const c = chess.turn();
      g.clocks[c] -= dt;
      if (g.clocks[c] <= 0) {
        g.clocks[c] = 0;
        finish(c === 'w' ? '0-1' : '1-0', 'tiempo');
      }
      bars();
    }, 100);
  }

  g.paused = false;
  refresh(false);
  if (bot && !g.moves.length) say([avatar(bot, 'small'), bot.name], bot.hello);
  if (isClaude) {
    for (const x of g.chat || []) addMsg(x.text, x.from, false);
    if (!g.chat?.length) addMsg('Partida contra Claude. Si Claude aún no está conectado, en Claude Code escribe **/partida**. Puedes preguntarle lo que quieras aquí abajo.', 'sys', false);
    link.start();
    if (!g.result) claudeReady = sendClaude(g.moves.length ? 'hello' : 'game-start');
  }
  if (g.rep && !g.startFen && !g.moves.length) {
    const ln = g.line && (REPERTOIRE[g.rep].lines.find((l) => l.id === g.line) || REPERTOIRE[g.rep].chapters.find((c) => c.id === g.line));
    say([icon('book'), ln ? ln.name : REPERTOIRE[g.rep].name], ln
      ? `El rival jugará ${ln.plies ? 'la línea' : 'las líneas de'} **${ln.name}** hasta el final del libro y después seguirá por su cuenta. Si te sales de la teoría te aviso; con **Pista** ves la jugada de tu repertorio.`
      : `El rival jugará las líneas de tu ${REPERTOIRE[g.rep].name}. Si te sales de la teoría te aviso; con **Pista** ves la jugada de tu repertorio.`);
  }
  if (g.opening && !g.moves.length) say([icon('book'), g.opening], 'Partida desde el final de tu línea de repertorio. ¡A jugar el medio juego!');
  if (!checkEnd()) {
    if (chess.turn() !== g.userColor) botTurn();
    else if (g.coach) coach.prepare(chess.fen());
  }

  return () => {
    destroyed = true;
    link?.stop();
    window.removeEventListener('keydown', onKey);
    clearInterval(tickTimer);
    if (token) playEngine().cancel(token);
    coach.stop();
    if (!g.result) store.set('current', g);
  };
}
