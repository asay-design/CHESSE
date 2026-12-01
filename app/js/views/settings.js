// Ajustes, copia de seguridad y créditos.
import { h, download } from '../util.js';
import { settings, exportAll, importAll, store } from '../store.js';

export function viewSettings(root) {
  const sel = (key, opts) => h('select', { onchange: (e) => settings.set(key, e.target.value) },
    ...Object.entries(opts).map(([v, l]) => h('option', { value: v, selected: String(settings.get(key) ?? localStorage.getItem('chesse:' + key)) === v }, l)));
  const notation = localStorage.getItem('chesse:notation') || 'es';
  const msg = h('div', { class: 'muted' });

  root.replaceChildren(
    h('div', { class: 'card settings' },
      h('h2', {}, 'Ajustes'),
      row('Profundidad del análisis', sel('depth', { 10: '10 · rápido', 12: '12', 14: '14 · recomendado', 16: '16', 18: '18 · lento y preciso' }),
        'En el móvil, 12 o 14 analiza una partida en uno o dos minutos.'),
      row('Notación', h('select', { onchange: (e) => localStorage.setItem('chesse:notation', e.target.value) },
        ...Object.entries({ es: 'Española (C, A, T, D, R)', fig: 'Figurines (♘ ♗ ♖ ♕ ♔)', en: 'Inglesa (N, B, R, Q, K)' }).map(([v, l]) => h('option', { value: v, selected: v === notation }, l)))),
      row('Sonido', sel('sound', { on: 'Activado', off: 'Desactivado' })),
      row('Coordenadas en el tablero', sel('coords', { on: 'Sí', off: 'No' })),
    ),
    h('div', { class: 'card' },
      h('h3', {}, 'Copia de seguridad'),
      h('p', { class: 'muted' }, 'Todo se guarda solo en este dispositivo. Exporta una copia para pasar tus partidas y tu progreso del ordenador al móvil o al revés.'),
      h('div', { class: 'actions' },
        h('button', { onclick: async () => download(`chesse-copia-${new Date().toISOString().slice(0, 10)}.json`, await exportAll(), 'application/json') }, '⬇ Exportar'),
        h('label', { class: 'button' }, '⬆ Importar', h('input', { type: 'file', accept: '.json', hidden: true, onchange: async (e) => {
          try { await importAll(await e.target.files[0].text()); msg.textContent = 'Copia importada. Recargando…'; setTimeout(() => location.reload(), 800); }
          catch (err) { msg.textContent = 'Error: ' + err.message; }
        } })),
        h('button', { class: 'danger', onclick: async () => {
          if (confirm('¿Borrar TODAS las partidas y el progreso de puzzles? No se puede deshacer.')) { await store.clear(); msg.textContent = 'Datos borrados.'; }
        } }, 'Borrar todo')),
      msg),
    h('div', { class: 'card small muted' },
      h('h3', {}, 'Créditos y licencias'),
      h('p', {}, 'CHESSE es software libre (GPLv3). Funciona sin conexión y no envía datos a ningún sitio.'),
      h('ul', {},
        h('li', {}, 'Motor: Stockfish 19 (GPLv3) compilado a WebAssembly por stockfish.js.'),
        h('li', {}, 'Reglas: chess.js (BSD-2).'),
        h('li', {}, 'Puzzles y aperturas: bases abiertas de Lichess (CC0).'),
        h('li', {}, 'Piezas: cburnett (CC BY-SA 3.0), de Lichess.'))),
  );
}

function row(label, control, help) {
  return h('div', { class: 'srow' }, h('div', {}, h('div', {}, label), help ? h('div', { class: 'muted small' }, help) : ''), control);
}
