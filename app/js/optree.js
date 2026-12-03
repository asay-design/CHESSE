// Árbol de aperturas: junta las líneas de un repertorio en un árbol (en cada
// posición, qué puede jugar el rival y qué respondes tú), comprime los tramos
// sin ramas en un solo nodo y lo dibuja en SVG.
//  · Horizontal (pantallas anchas): la raíz a la izquierda y las ramas a la derecha.
//  · Vertical (móvil y paneles estrechos): una fila por nodo, con sangría por nivel.
// Cada nodo se colorea según cuánto dominas las líneas que pasan por él.
import { REPERTOIRE } from './learn/content/aperturas.js';
import { san as fmtSan } from './notation.js';
import { Chess, h } from './util.js';
import { RAMAS } from './learn/content/ramas.js';
import { svgIcon } from './icons.js';

// ---------------------------------------------------------------- nombres de las ramas
/** Ramas por las que pasan las jugadas (UCI) hasta `upto`: [{ ply, name, idea, key }]. */
export function branchTrail(moves, upto = moves.length) {
  const out = [];
  for (let i = 1; i <= Math.min(upto, moves.length); i++) {
    const key = moves.slice(0, i).join(' ');
    if (RAMAS[key]) out.push({ ply: i - 1, name: RAMAS[key][0], idea: RAMAS[key][1], key });
  }
  return out;
}

/** «Estás en: Escocesa › El centro abierto › …» (la última rama, resaltada). */
export function trailEl(repName, trail) {
  const ic = document.createElement('span');
  ic.className = 'i';
  ic.innerHTML = svgIcon('tree');
  return h('div', { class: 'ramas', title: 'La rama del árbol en la que estás' }, ic,
    h('span', { class: 'muted' }, repName),
    ...trail.flatMap((t, i) => [h('span', { class: 'sep' }, '›'), h('span', { class: 'rama' + (i === trail.length - 1 ? ' cur' : ''), title: t.idea }, t.name)]));
}

// ---------------------------------------------------------------- popularidad (Lichess)
let POP = null;
/** Variantes con su recuento en Lichess: [{ name, n, path: [uci…] }] (data/popularidad.json). */
export function loadPopularity() {
  POP ||= fetch('data/popularidad.json').then((r) => (r.ok ? r.json() : [])).then((list) => list.map((v) => {
    const c = new Chess();
    const path = [];
    for (const s of v.san.split(' ')) { const m = c.move(s); path.push(m.from + m.to + (m.promotion || '')); }
    return { name: v.name, n: v.n, path };
  })).catch(() => []);
  return POP;
}

const NS = 'http://www.w3.org/2000/svg';
const DAY = 86400000;

/** Árbol comprimido de un repertorio (o de un capítulo). Devuelve la raíz (sin jugadas). */
export function buildTree(repId, { chapter = null, pop = null } = {}) {
  const rep = REPERTOIRE[repId];
  const lines = rep.lines.filter((l) => !chapter || l.chapter === chapter);
  const root = { plies: [], kids: new Map(), lines: [], ends: [] };
  for (const l of lines) {
    let n = root;
    n.lines.push(l);
    for (const p of l.plies) {
      let k = n.kids.get(p.uci);
      if (!k) { k = { plies: [p], kids: new Map(), lines: [], ends: [] }; n.kids.set(p.uci, k); }
      k.lines.push(l);
      n = k;
    }
    n.ends.push(l);
  }
  const fin = (n, parent, depth) => {
    // un tramo sin ramas (ni líneas que acaben a medias) es un solo nodo
    while (n.plies.length && n.kids.size === 1 && !n.ends.length) {
      const [k] = n.kids.values();
      n.plies.push(...k.plies);
      n.kids = k.kids;
      n.ends = k.ends;
    }
    n.parent = parent;
    n.depth = depth;
    n.rep = rep;
    n.children = [...n.kids.values()].map((k) => fin(k, n, depth + 1));
    delete n.kids;
    decorate(n);
    return n;
  };
  const tree = fin(root, null, -1);
  if (pop?.length) addPopularity(tree, pop);
  return tree;
}

/** Cuánto se juega cada rama del rival: suma de las variantes de Lichess que pasan por su primera jugada. */
function addPopularity(root, pop) {
  walk(root, (n) => {
    if (!n.plies.length) return;
    const first = n.lines[0].plies.slice(0, n.plies[0].ply + 1).map((p) => p.uci);
    n.pop = pop.filter((v) => v.path.length >= first.length && first.every((u, i) => v.path[i] === u)).reduce((a, v) => a + v.n, 0);
  });
  walk(root, (n) => {
    const kids = n.children;
    const tot = kids.reduce((a, c) => a + (c.pop || 0), 0);
    if (kids.length < 2 || !tot || !kids[0].byRival || kids.some((c) => !c.pop)) return; // sin datos de alguna, no hay porcentaje fiable
    for (const c of kids) c.share = (c.pop || 0) / tot;
    kids.sort((a, b) => (b.pop || 0) - (a.pop || 0)); // lo más jugado arriba
  });
}

function decorate(n) {
  const last = n.plies.at(-1);
  n.key = last ? n.lines[0].plies.slice(0, last.ply + 1).map((p) => p.uci).join(' ') : '';
  n.fen = n.plies[0]?.fen || null;
  n.fenAfter = last?.fenAfter || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  n.byRival = !!n.plies[0] && n.plies[0].color !== n.rep.color; // la rama la elige el rival
  n.alt = n.lines.every((l) => l.alt); // alternativa a tu jugada principal
  const first = n.plies[0] ? n.lines[0].plies.slice(0, n.plies[0].ply + 1).map((p) => p.uci).join(' ') : '';
  n.nick = RAMAS[first] || null; // nombre fácil de la rama ([nombre, idea])
}

/** Recorre el árbol en profundidad. */
export function walk(n, fn) { fn(n); for (const c of n.children) walk(c, fn); }

/** Jugadas con número: «4…Ac5 5.Ae3». */
export function pliesText(plies) {
  return plies.map((p, i) => {
    const no = Math.floor(p.ply / 2) + 1;
    if (p.color === 'w') return `${no}.${fmtSan(p.san)}`;
    return i === 0 ? `${no}…${fmtSan(p.san)}` : fmtSan(p.san);
  }).join(' ');
}

/** Etiqueta corta de un nodo: los tramos largos se resumen («1.e4 … 4.Cxd4 Ac5»). */
export function nodeLabel(n) {
  if (n.ghost) return n.label;
  if (n.plies.length <= 4) return pliesText(n.plies);
  return `${pliesText(n.plies.slice(0, 1))} … ${pliesText(n.plies.slice(-2))}`;
}

// ---------------------------------------------------------------- dominio
/** Estado de una línea en el entrenador: 'new' | 'due' | 'ok'. */
export function lineState(st, id) {
  const v = st?.lines?.[id];
  if (!v?.learned) return 'new';
  return v.due <= Date.now() ? 'due' : 'ok';
}

/** Resumen del dominio de las líneas que pasan por un nodo. */
export function mastery(n, st) {
  const c = { new: 0, due: 0, ok: 0 };
  for (const l of n.lines) c[lineState(st, l.id)]++;
  c.total = n.lines.length;
  c.cls = c.due ? 'due' : !c.new ? 'ok' : c.ok ? 'part' : 'new';
  return c;
}

export const MASTERY_LABEL = { new: 'Sin aprender', part: 'A medias', due: 'Toca repasar', ok: 'Dominada' };

export function repDays(st, id) {
  const v = st?.lines?.[id];
  return v?.learned ? Math.max(0, Math.ceil((v.due - Date.now()) / DAY)) : null;
}

// ---------------------------------------------------------------- camino de una partida
/**
 * Marca en el árbol el camino de una partida (o de una línea): los nodos por los
 * que pasa y, si se sale, un nodo fantasma con la jugada que se salió.
 * path: jugadas UCI desde el inicio; sans: sus SAN (para el fantasma).
 * Devuelve { last: nodo donde acaba, ghost?, by?: 'tú'|'rival' }.
 */
export function markPath(root, path, sans = []) {
  let n = root;
  let i = 0;
  const out = { last: root };
  for (;;) {
    n.onPath = true;
    out.last = n;
    if (i >= path.length) return out;
    const next = n.children.find((c) => c.plies[0].uci === path[i]);
    if (!next) return addGhost(n, i, path, sans, out);
    // ¿se sale a mitad de un tramo comprimido? entonces se parte el nodo
    let j = 0;
    while (j < next.plies.length && i + j < path.length && path[i + j] === next.plies[j].uci) j++;
    if (j < next.plies.length && i + j < path.length) {
      const head = split(next, j);
      head.onPath = true;
      out.last = head;
      return addGhost(head, i + j, path, sans, out);
    }
    if (j < next.plies.length) { // la partida acabó a mitad del tramo
      next.onPath = 'partial';
      out.last = next;
      return out;
    }
    n = next;
    i += j;
  }
}

function split(n, j) {
  const tail = { plies: n.plies.slice(j), children: n.children, lines: n.lines, ends: n.ends, rep: n.rep, depth: n.depth + 1 };
  for (const c of tail.children) c.parent = tail;
  decorate(tail);
  n.plies = n.plies.slice(0, j);
  n.children = [tail];
  n.ends = [];
  tail.parent = n;
  decorate(n);
  // la profundidad de toda la rama de abajo sube uno
  walk(tail, (x) => { if (x !== tail) x.depth = x.parent.depth + 1; });
  return n;
}

function addGhost(n, ply, path, sans, out) {
  const color = ply % 2 ? 'b' : 'w';
  const by = color === n.rep.color ? 'tú' : 'rival';
  const no = Math.floor(ply / 2) + 1;
  const san = sans[ply] || path[ply];
  const ghost = {
    ghost: true, by, plies: [], children: [], lines: [], ends: [], parent: n, depth: n.depth + 1, rep: n.rep, onPath: true,
    label: `${no}${color === 'w' ? '.' : '…'}${fmtSan(san)}`, key: path.slice(0, ply + 1).join(' '), uci: path[ply], ply,
  };
  n.children = [...n.children, ghost];
  return { ...out, last: n, ghost, by };
}

// ---------------------------------------------------------------- dibujo
let measureCtx = null;
function textW(s, font) {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = font;
  return measureCtx.measureText(s).width;
}

const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

/**
 * Dibuja el árbol. opts:
 *  st: estado del entrenador (para colorear) · layout: 'wide' | 'tall'
 *  selected: clave del nodo seleccionado · onSelect(nodo)
 *  names: true para escribir el nombre de la línea junto a cada hoja
 * Devuelve { svg, select(key), nodes: Map(key → nodo) }.
 */
export function renderTree(root, opts = {}) {
  const { st = null, layout = 'wide', names = true } = opts;
  const FONT = '600 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const NFONT = '12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const H = 26; // alto de cada nodo
  const ROW = layout === 'wide' ? 34 : 36;
  const GAP = 30; // separación horizontal entre niveles (horizontal)
  const IND = 18; // sangría por nivel (vertical)
  const PAD = 8;
  const tops = root.plies.length ? [root] : root.children;
  const nodes = [];
  // medidas
  const visit = (n) => {
    nodes.push(n);
    // con nombre: «El francotirador de c5 · 4…Ac5»; sin nombre, la notación
    n.label_ = n.nick && !n.ghost ? n.nick[0] : nodeLabel(n);
    n.pct_ = n.share != null ? `${Math.round(n.share * 100)} %` : '';
    n.sub_ = [n.nick && !n.ghost ? pliesText(n.plies.slice(0, 1)) : '', n.pct_].filter(Boolean).join(' · ');
    n.w = Math.ceil(textW(n.label_, FONT) + (n.sub_ ? textW(n.sub_, NFONT) + 6 : 0)) + 20;
    n.name_ = names && n.ends.length ? n.ends.map((l) => l.name + (l.alt ? ' (alt.)' : '')).join(' · ') : n.ghost ? (n.by === 'tú' ? 'te saliste aquí' : 'el rival se salió aquí') : '';
    n.nameW = n.name_ ? Math.ceil(textW(n.name_, NFONT)) + 10 : 0;
    n.children.forEach(visit);
  };
  tops.forEach(visit);
  // posiciones
  let row = 0;
  if (layout === 'wide') {
    const place = (n, x) => {
      n.x = x;
      if (!n.children.length) { n.y = row++ * ROW; return; }
      // si una línea acaba en este nodo y sigue otra, su nombre va antes de las ramas
      for (const c of n.children) place(c, x + n.w + (n.nameW ? n.nameW + 4 : 0) + GAP);
      n.y = (n.children[0].y + n.children.at(-1).y) / 2;
    };
    tops.forEach((t) => place(t, 0));
  } else {
    const place = (n, d) => {
      n.x = d * IND;
      n.y = row++ * ROW;
      for (const c of n.children) place(c, d + 1);
    };
    tops.forEach((t) => place(t, 0));
  }
  const W = Math.max(...nodes.map((n) => n.x + n.w + (n.nameW ? n.nameW + 4 : 0))) + PAD * 2;
  const Hh = row * ROW - (ROW - H) + PAD * 2;
  const svg = el('svg', { class: 'optree ' + layout, width: W, height: Hh, viewBox: `${-PAD} ${-PAD} ${W} ${Hh}`, role: 'tree' });
  const gEdges = el('g', { class: 'edges' });
  const gNodes = el('g', { class: 'nodes' });
  svg.append(gEdges, gNodes);
  const byKey = new Map();
  for (const n of nodes) {
    byKey.set(n.key, n);
    // arista desde el padre
    const p = n.parent && n.parent.plies.length ? n.parent : null;
    if (p && p.x != null) {
      let d;
      if (layout === 'wide') {
        const x1 = p.x + p.w + (p.nameW ? p.nameW + 4 : 0), y1 = p.y + H / 2, x2 = n.x, y2 = n.y + H / 2, mx = (x1 + x2) / 2;
        d = `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      } else {
        const x1 = p.x + 9, y1 = p.y + H, y2 = n.y + H / 2;
        d = `M${x1} ${y1} V${y2 - 6} Q${x1} ${y2} ${x1 + 6} ${y2} H${n.x}`;
      }
      gEdges.append(el('path', { d, class: 'edge' + (n.alt ? ' alt' : '') + (n.ghost ? ' ghost' : '') + (n.onPath && p.onPath ? ' on' : '') }));
    }
    const m = n.ghost ? { cls: 'ghost' } : mastery(n, st);
    const g = el('g', {
      class: `tn m-${m.cls}` + (n.onPath ? ' on' : '') + (n.alt ? ' alt' : '') + (n.ghost ? ' ghost' : '') + (n.byRival ? ' rival' : ' mine'),
      transform: `translate(${n.x} ${n.y})`, tabindex: n.ghost ? null : 0, role: 'treeitem', 'data-key': n.key,
    });
    const title = n.ghost ? `${n.label_}: ${n.name_}` : `${n.nick ? n.nick[0] + ' (' + n.nick[1] + ') · ' : ''}${pliesText(n.plies)} · ${n.lines.length} ${n.lines.length === 1 ? 'línea' : 'líneas'}` + (m.cls ? ' · ' + MASTERY_LABEL[m.cls] : '') + (n.pct_ ? ` · en Lichess se juega el ${n.pct_} de las veces (entre las respuestas de tu repertorio)` : '');
    g.append(el('title', {}, title));
    g.append(el('rect', { class: 'np', width: n.w, height: H, rx: H / 2 }));
    if (!n.ghost && m.total > 1) { // barra de progreso: parte aprendida
      const f = (m.ok + m.due) / m.total;
      if (f > 0 && f < 1) g.append(el('rect', { class: 'prog', x: H / 2, y: H - 4, width: Math.max(2, (n.w - H) * f), height: 2, rx: 1 }));
    }
    const tx = el('text', { x: n.w / 2, y: H / 2 + 4.5, 'text-anchor': 'middle' }, n.label_);
    if (n.sub_) { const ts = el('tspan', { class: 'pct', dx: 5 }, n.sub_); tx.append(ts); }
    g.append(tx);
    if (n.name_) g.append(el('text', { class: 'lname', x: n.w + 8, y: H / 2 + 4 }, n.name_));
    gNodes.append(g);
  }
  const select = (key) => {
    svg.querySelectorAll('.tn.sel').forEach((e) => e.classList.remove('sel'));
    const e = svg.querySelector(`.tn[data-key="${CSS.escape(key)}"]`);
    if (e) e.classList.add('sel');
    return byKey.get(key) || null;
  };
  const pick = (e) => {
    const g = e.target.closest('.tn');
    if (!g || g.classList.contains('ghost')) return;
    const n = select(g.dataset.key);
    if (n) opts.onSelect?.(n);
  };
  svg.addEventListener('click', pick);
  svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
  if (opts.selected != null) select(opts.selected);
  return { svg, select, nodes: byKey };
}

/** Nodo de un árbol a partir de su clave (o null). */
export function findNode(root, key) {
  let out = null;
  walk(root, (n) => { if (!out && n.key === key) out = n; });
  return out;
}

/** Primer nodo «de verdad» (la raíz no tiene jugadas). */
export function topNode(root) { return root.plies.length ? root : root.children[0]; }
