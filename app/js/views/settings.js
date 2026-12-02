// Ajustes, copia de seguridad y créditos.
import { h, download } from '../util.js';
import { settings, exportAll, importAll, store } from '../store.js';
import { icon } from '../icons.js';
import { analysisEngine, resetAnalysisEngine, canThread, cores } from '../engine.js';
import { delayControl } from './play.js';
import { mergeAll, shareBackup } from '../sync.js';
import { applyTheme, BOARDS, PIECE_SETS, pieceSrc } from '../theme.js';

const backupName = () => `chesse-copia-${new Date().toISOString().slice(0, 10)}.json`;

export function viewSettings(root) {
  const sel = (key, opts, onchange) => h('select', { onchange: (e) => { settings.set(key, e.target.value); onchange?.(); } },
    ...Object.entries(opts).map(([v, l]) => h('option', { value: v, selected: String(settings.get(key)) === v }, l)));
  const notation = localStorage.getItem('chesse:notation') || 'es';
  const msg = h('div', { class: 'muted' });
  const piecePreview = h('span', { class: 'piece-preview' });
  const drawPiecePreview = () => piecePreview.replaceChildren(...['wK', 'wN', 'bQ', 'bP'].map((c, i) =>
    h('img', { src: pieceSrc(c), alt: '', class: i % 3 ? 'dk' : 'lt' })));
  drawPiecePreview();
  const engineInfo = h('div', { class: 'muted small' }, 'Comprobando…');
  const showEngine = async () => {
    engineInfo.textContent = 'Comprobando…';
    const e = await analysisEngine();
    engineInfo.textContent = 'En uso: ' + e.label + '.' + (e.kind === 'wasm' && !canThread()
      ? ' (Un solo hilo: abre la app desde serve.py, o recarga una vez si está instalada, para usar varios.)' : '');
  };
  showEngine();

  root.replaceChildren(
    h('div', { class: 'card settings' },
      h('h2', {}, 'Ajustes'),
      row('Motor de análisis', sel('engine', { auto: 'Automático', wasm: 'Siempre el del navegador' }, async () => { await resetAnalysisEngine(); showEngine(); }),
        engineInfo),
      row('Profundidad del análisis', sel('depth', { 10: '10 · rápido', 12: '12', 14: '14 · recomendado', 16: '16', 18: '18', 20: '20 · motor nativo', 22: '22 · muy lento' }),
        `Con varios hilos (tienes ${cores()} núcleos) o el motor nativo puedes subirla a 16-20.`),
      h('div', { class: 'srow col' }, h('div', {}, 'Velocidad de respuesta del bot'), delayControl()),
      row('Notación', h('select', { onchange: (e) => localStorage.setItem('chesse:notation', e.target.value) },
        ...Object.entries({ es: 'Española (C, A, T, D, R)', fig: 'Figurines (♘ ♗ ♖ ♕ ♔)', en: 'Inglesa (N, B, R, Q, K)' }).map(([v, l]) => h('option', { value: v, selected: v === notation }, l)))),
      row('Tema', sel('theme', { dark: 'Oscuro', light: 'Claro', auto: 'Como el sistema' }, applyTheme)),
      row('Colores del tablero', sel('board', Object.fromEntries(Object.entries(BOARDS).map(([k, v]) => [k, v[0]])), applyTheme),
        h('span', { class: 'swatches' }, ...Object.entries(BOARDS).map(([k, [, l, d]]) => h('span', { class: 'swatch', title: BOARDS[k][0], style: { background: `linear-gradient(135deg, ${l} 50%, ${d} 50%)` } })))),
      row('Piezas', sel('pieces', Object.fromEntries(Object.entries(PIECE_SETS).map(([k, v]) => [k, v[0]])), () => drawPiecePreview()), piecePreview),
      row('Sonido', sel('sound', { on: 'Activado', off: 'Desactivado' })),
      row('Coordenadas en el tablero', sel('coords', { on: 'Sí', off: 'No' })),
      row('Premove', sel('premove', { on: 'Activado', off: 'Desactivado' }), 'Mueve mientras piensa el bot; se juega en cuanto responde. Puedes encadenar varios.'),
      h('div', { class: 'srow col' }, h('div', {}, 'Dibujar en el tablero'), h('div', { class: 'muted small' },
        'Ordenador: clic derecho en una casilla para resaltarla; arrastra con clic derecho para dibujar una flecha. Con Mayús, verde; con Ctrl, azul; con Alt, amarillo. Clic izquierdo para borrar. Móvil: botón del lápiz debajo del tablero.')),
    ),
    h('div', { class: 'card' },
      h('h3', {}, 'Pasar el progreso a otro dispositivo'),
      h('p', { class: 'muted' }, 'Todo se guarda solo en este dispositivo, sin servidor. Para llevar tus partidas y tu progreso del ordenador al móvil (o al revés):'),
      h('ol', { class: 'muted small steps' },
        h('li', {}, 'Aquí: pulsa ', h('strong', {}, 'Compartir copia'), ' (móvil) o ', h('strong', {}, 'Exportar'), ' (ordenador).'),
        h('li', {}, 'Envía el archivo al otro dispositivo como prefieras: Telegram, correo, Drive, cable USB…'),
        h('li', {}, 'Allí: Ajustes → ', h('strong', {}, 'Importar y fusionar'), '. Se junta con lo que ya había: no se pierde nada de ninguno de los dos.')),
      h('div', { class: 'actions' },
        navigator.canShare ? h('button', { onclick: async () => {
          try { if (!(await shareBackup(backupName(), await exportAll()))) msg.textContent = 'Este navegador no permite compartir archivos: usa Exportar.'; }
          catch (err) { msg.textContent = 'Error: ' + err.message; }
        } }, icon('upload'), 'Compartir copia') : '',
        h('button', { onclick: async () => download(backupName(), await exportAll(), 'application/json') }, icon('download'), 'Exportar'),
        h('label', { class: 'button primary' }, icon('upload'), 'Importar y fusionar', h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
          try {
            const r = await mergeAll(await e.target.files[0].text());
            msg.textContent = `Copia fusionada: ${r.games} ${r.games === 1 ? 'partida nueva' : 'partidas nuevas'} y progreso combinado. Recargando…`;
            setTimeout(() => location.reload(), 1500);
          } catch (err) { msg.textContent = 'Error: ' + err.message; }
        } })),
        h('label', { class: 'button', title: 'Sustituye los datos de este dispositivo por los de la copia' }, icon('repeat'), 'Importar y reemplazar', h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
          if (!confirm('Los datos de la copia sustituirán a los de este dispositivo. ¿Seguir?')) return;
          try { await importAll(await e.target.files[0].text()); msg.textContent = 'Copia importada. Recargando…'; setTimeout(() => location.reload(), 800); }
          catch (err) { msg.textContent = 'Error: ' + err.message; }
        } })),
        h('button', { class: 'danger', onclick: async () => {
          if (confirm('¿Borrar TODAS las partidas y el progreso de puzzles? No se puede deshacer.')) { await store.clear(); msg.textContent = 'Datos borrados.'; }
        } }, icon('trash'), 'Borrar todo')),
      msg),
    h('div', { class: 'card small muted' },
      h('h3', {}, 'Créditos y licencias'),
      h('p', {}, 'CHESSE es software libre (GPLv3). Funciona sin conexión y no envía datos a ningún sitio.'),
      versionEl(),
      h('ul', {},
        h('li', {}, 'Motor: Stockfish 19 (GPLv3) compilado a WebAssembly por stockfish.js.'),
        h('li', {}, 'Reglas: chess.js (BSD-2).'),
        h('li', {}, 'Puzzles y aperturas: bases abiertas de Lichess (CC0).'),
        h('li', {}, 'Piezas: cburnett (Colin M.L. Burnett, GPLv2+) y staunty (sadsnake1, CC BY-NC-SA 4.0), de Lichess.'))),
  );
}

function versionEl() {
  const el = h('p', { class: 'small' }, 'Versión: …');
  (self.caches ? caches.keys() : Promise.resolve([])).then((keys) => {
    const v = keys.filter((k) => k.startsWith('chesse-')).sort().pop();
    el.textContent = 'Versión instalada: ' + (v ? v.replace('chesse-', '') : 'sin instalar (sin service worker)');
  });
  return el;
}

function row(label, control, help) {
  return h('div', { class: 'srow' }, h('div', {}, h('div', {}, label), help ? (typeof help === 'string' ? h('div', { class: 'muted small' }, help) : help) : ''), control);
}
