// Árbol de aperturas: todas las líneas de un repertorio (o de un capítulo) como
// un árbol de ramas. Tocas un nodo y ves la posición, las explicaciones, qué
// puede responder el rival y cómo vas con cada línea. Con ?game=<id> marca el
// camino de una partida y dónde se salió de la teoría; con ?line=<id>, una línea.
import { h, uciLineToSan, Chess } from '../util.js';
import { verifyPlans } from '../plans.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { rich } from '../learn/player.js';
import { REPERTOIRE, findLine } from '../learn/content/aperturas.js';
import { getGame } from '../store.js';
import { matchGame } from '../book.js';
import { buildTree, renderTree, markPath, topNode, nodeLabel, pliesText, mastery, lineState, MASTERY_LABEL, repDays, loadPopularity, branchTrail, trailEl } from '../optree.js';
import { getState, lineHref, playFromFen } from './openings.js';

const LAYOUT_KEY = 'chesse:treeLayout';
const defaultLayout = () => localStorage.getItem(LAYOUT_KEY) || (window.innerWidth >= 900 ? 'wide' : 'tall');

export async function viewTree(root, repId, params) {
  let path = null;
  let sans = [];
  let banner = '';
  const game = params.get('game') ? await getGame(params.get('game')) : null;
  if (game && !game.startFen && game.moves?.length) {
    path = game.moves;
    sans = uciLineToSan(undefined, game.moves);
    if (!REPERTOIRE[repId]) repId = matchGame(game.moves, game.userColor)?.rep.id || repId;
  }
  const lineId = params.get('line');
  if (!path && lineId && findLine(lineId)) {
    const { rep, line } = findLine(lineId);
    repId = rep.id;
    path = line.plies.map((p) => p.uci);
  }
  const rep = REPERTOIRE[repId];
  if (!rep) { location.hash = '#/openings'; return; }
  const chapter = rep.chapters.some((c) => c.id === params.get('ch')) ? params.get('ch') : null;
  const st = await getState();
  const tree = buildTree(rep.id, { chapter, pop: await loadPopularity() });
  let start = topNode(tree);
  if (path) {
    const r = markPath(tree, path, sans);
    if (r.last.plies.length) start = r.last;
    if (game) {
      const sib = r.ghost ? r.last.children.filter((c) => !c.ghost).map((c) => pliesText(c.plies.slice(0, 1))) : [];
      banner = r.ghost
        ? r.by === 'tú'
          ? `En esta partida **te saliste** del repertorio con **${r.ghost.label}**. Tu línea seguía con **${sib.join('** o **')}**.`
          : `En esta partida **el rival se salió** del libro con **${r.ghost.label}** (tu repertorio cubre ${sib.join(', ')}). Desde ahí tocaba aplicar los planes.`
        : r.last.onPath === 'partial' || r.last.children.length
          ? 'La partida siguió tu repertorio mientras duró.'
          : 'La partida siguió tu repertorio **hasta el final de la rama**. ¡Bien!';
    }
  }

  let layout = defaultLayout();
  const scroll = h('div', { class: 'tree-scroll card' });
  const detail = h('div', { class: 'tree-detail card' });
  const boardWrap = h('div', { class: 'board-wrap mini' });
  const board = new Board(boardWrap, { orientation: rep.color, annotate: false, movable: () => null });
  const info = h('div', { class: 'tree-info' });
  detail.append(boardWrap, info);
  let view = null;

  const draw = (selKey) => {
    view = renderTree(tree, { st, layout, selected: selKey, onSelect: show });
    scroll.replaceChildren(view.svg);
  };
  const layoutBtn = h('button', { title: 'Cambiar la orientación del árbol', onclick: () => {
    layout = layout === 'wide' ? 'tall' : 'wide';
    localStorage.setItem(LAYOUT_KEY, layout);
    const sel = scroll.querySelector('.tn.sel')?.dataset.key;
    draw(sel);
    focusNode(sel);
    layoutBtn.replaceChildren(icon('flip'), layout === 'wide' ? 'Vertical' : 'Horizontal');
  } }, icon('flip'), layout === 'wide' ? 'Vertical' : 'Horizontal');

  function focusNode(key) {
    const n = view.nodes.get(key);
    if (!n) return;
    // centra el nodo dentro del contenedor (sin mover la página)
    scroll.scrollLeft = Math.max(0, n.x - scroll.clientWidth / 3);
    scroll.scrollTop = Math.max(0, n.y - scroll.clientHeight / 2);
  }

  function show(n) {
    const last = n.plies.at(-1);
    board.setPosition(n.fenAfter, { lastMove: last ? { from: last.from, to: last.to } : null });
    const m = mastery(n, st);
    const chapters = [...new Set(n.lines.map((l) => l.chapter))];
    const ch = chapters.length === 1 ? rep.chapters.find((c) => c.id === chapters[0]) : null;
    const target = n.lines.find((l) => lineState(st, l.id) === 'due') || n.lines.find((l) => lineState(st, l.id) === 'new') || n.lines[0];
    const kidsRival = n.children.filter((c) => !c.ghost);
    const choose = (c) => { view.select(c.key); focusNode(c.key); show(c); };
    const counts = [m.ok && `${m.ok} ${m.ok === 1 ? 'dominada' : 'dominadas'}`, m.due && `${m.due} por repasar`, m.new && `${m.new} sin aprender`].filter(Boolean).join(', ');
    info.replaceChildren(
      trailEl(rep.name, branchTrail(n.key ? n.key.split(' ') : [])),
      h('div', { class: 'coach-title' }, icon('book'), n.nick ? `${n.nick[0]} · ${pliesText(n.plies.slice(0, 1))}` : pliesText(n.plies.slice(-2))),
      n.nick ? h('p', { class: 'small' }, n.nick[1][0].toUpperCase() + n.nick[1].slice(1) + '.') : '',
      h('p', { class: 'muted small' }, `${n.lines.length} ${n.lines.length === 1 ? 'línea pasa' : 'líneas pasan'} por aquí · ${counts}`),
      h('div', { class: 'tree-comments' }, ...n.plies.map((p) => h('p', { class: 'small' + (p.color === rep.color ? '' : ' rival'), html: rich(`**${pliesText([p])}** · ${p.comment}`) }))),
      n.ends.length ? h('p', { class: 'small hl' }, icon('flag'), ' Aquí termina: ', n.ends.map((l) => l.name).join(', ')) : '',
      kidsRival.length
        ? h('div', { class: 'tree-next' },
          h('div', { class: 'small muted' }, kidsRival[0].byRival ? (kidsRival.length > 1 ? `El rival puede elegir entre ${kidsRival.length} jugadas:` : 'El rival juega:') : kidsRival.length > 1 ? 'Tienes dos opciones:' : 'Tu jugada:'),
          h('div', { class: 'tree-kids' }, ...kidsRival.map((c) => {
            const cm = mastery(c, st);
            return h('button', { class: 'tkid m-' + cm.cls, onclick: () => choose(c), title: MASTERY_LABEL[cm.cls] },
              h('span', { class: 'dot' }), c.nick ? h('strong', {}, c.nick[0] + ' ') : '', pliesText(c.plies.slice(0, c.nick ? 1 : 2)),
              h('span', { class: 'muted small' }, ` ${c.lines.length} ${c.lines.length === 1 ? 'línea' : 'líneas'}${c.alt ? ' · alternativa' : ''}${c.share != null ? ` · ${Math.round(c.share * 100)} % en Lichess` : ''}`));
          })))
        : '',
      h('details', { class: 'tree-lines', open: n.lines.length <= 4 },
        h('summary', { class: 'small' }, 'Líneas'),
        ...n.lines.map((l) => {
          const s = lineState(st, l.id);
          const d = repDays(st, l.id);
          return h('div', { class: 'tline m-' + s },
            h('span', { class: 'dot' }),
            h('span', { class: 'grow small' }, l.name, h('span', { class: 'muted' }, ' · ' + (s === 'new' ? 'nueva' : s === 'due' ? 'toca repasar' : `repaso en ${d} ${d === 1 ? 'día' : 'días'}`))),
            h('a', { class: 'button', href: lineHref(l, st), title: s === 'new' ? 'Aprender' : 'Repasar' }, icon('target')));
        })),
      planBox(n),
      h('div', { class: 'actions' },
        h('a', { class: 'button primary', href: lineHref(target, st), title: target.name }, icon(lineState(st, target.id) === 'new' ? 'plus' : 'repeat'), lineState(st, target.id) === 'new' ? 'Aprender esta rama' : 'Repasar esta rama'),
        h('button', { onclick: () => playFromFen(n.fenAfter, rep.color, `${rep.name}: ${pliesText(n.plies.slice(-2))}`), title: 'Partida contra el bot desde esta posición' }, icon('pawn'), 'Jugar desde aquí')),
      ch ? h('div', { class: 'actions' },
        h('a', { class: 'button', href: `#/learn/lesson/curso-${ch.id}` }, icon('cap'), 'Lección: ' + ch.name),
        rep.noPuzzles ? '' : h('a', { class: 'button', href: `#/puzzles/play?mode=opening&op=${ch.id}`, title: 'Tácticas de partidas reales de este capítulo' }, icon('puzzle'), 'Puzzles')) : '');
  }

  // planes que el motor confirma en la posición del nodo (si te toca a ti)
  function planBox(n) {
    if (new Chess(n.fenAfter).turn() !== rep.color) return '';
    const out = h('div', { class: 'probe-out' });
    const btn = h('button', { class: 'chip-btn', onclick: async () => {
      btn.disabled = true;
      out.replaceChildren(h('p', { class: 'muted small' }, 'Preguntando al motor…'));
      const V = await verifyPlans(n.fenAfter, undefined, { checkOthers: 0 });
      const ok = V.plans.filter((p) => p.ok).slice(0, 3);
      out.replaceChildren(...(ok.length
        ? ok.map((p) => h('p', { class: 'small', html: rich(`✔ **${p.name}** (${p.label}): ${p.idea}${p.why ? '; con esto ' + p.why : ''}.`) }))
        : [h('p', { class: 'small', html: rich(V.best ? `Aquí manda la jugada concreta **${V.best.label}**.` : 'Sin respuesta del motor.') })]));
      btn.disabled = false;
    } }, icon('target'), ' Planes en esta posición');
    return h('div', { class: 'tree-plans' }, btn, out);
  }

  const chips = h('div', { class: 'tree-chips' },
    h('a', { class: 'tchip' + (chapter ? '' : ' on'), href: `#/openings/tree/${rep.id}` }, 'Todo'),
    ...rep.chapters.map((c) => h('a', { class: 'tchip' + (c.id === chapter ? ' on' : ''), href: `#/openings/tree/${rep.id}?ch=${c.id}` }, c.name)));
  const legend = h('div', { class: 'tree-legend small muted' },
    ...['new', 'part', 'due', 'ok'].map((k) => h('span', { class: 'm-' + k }, h('span', { class: 'dot' }), MASTERY_LABEL[k])),
    h('span', {}, h('span', { class: 'dash' }), 'alternativa tuya'),
    path && game ? h('span', { class: 'on' }, h('span', { class: 'dash on' }), 'tu partida') : '');
  root.replaceChildren(h('div', { class: 'session tree-page' },
    h('div', { class: 'session-head' },
      h('a', { class: 'button', href: '#/openings', title: 'Volver al repertorio' }, icon('x')),
      h('div', { class: 'grow' }, h('div', { class: 'stitle' }, `Árbol · ${rep.name}`), h('div', { class: 'muted small' }, rep.color === 'w' ? 'Con blancas: cada rama es una respuesta distinta de las negras.' : 'Con negras: cada rama es un sistema distinto de las blancas.')),
      layoutBtn),
    chips,
    banner ? h('div', { class: 'tip rep-note', html: rich(banner) }) : '',
    legend,
    h('div', { class: 'tree-layout' }, scroll, detail)));
  draw(start.key);
  show(start);
  requestAnimationFrame(() => focusNode(start.key));
}
