// Tema de la interfaz (oscuro, claro o el del sistema) y colores del tablero.
import { settings } from './store.js';

export const BOARDS = {
  turquesa: ['Turquesa', '#ebe4ca', '#6f9e98'],
  madera: ['Madera', '#f0d9b5', '#b58863'],
  verde: ['Verde', '#eeeed2', '#769656'],
  azul: ['Azul', '#dee3e6', '#8ca2ad'],
  piedra: ['Piedra', '#dcd8cf', '#948e82'],
};

// Juegos de piezas: cburnett está en assets/pieces/, el resto en assets/pieces/<nombre>/.
export const PIECE_SETS = {
  staunty: ['Staunty', 'sadsnake1 · CC BY-NC-SA 4.0'],
  cburnett: ['Clásicas (Cburnett)', 'Colin M.L. Burnett · GPLv2+'],
};
export const PIECE_FILES = ['K', 'Q', 'R', 'B', 'N', 'P'].flatMap((p) => ['w' + p, 'b' + p]);

/** Ruta de la imagen de una pieza ('wN', 'bQ'…) en el juego elegido. */
export function pieceSrc(code) {
  const set = settings.get('pieces');
  return !PIECE_SETS[set] || set === 'cburnett' ? `assets/pieces/${code}.svg` : `assets/pieces/${set}/${code}.svg`;
}

const media = matchMedia('(prefers-color-scheme: light)');

export function applyTheme() {
  const t = settings.get('theme');
  const resolved = t === 'auto' ? (media.matches ? 'light' : 'dark') : t;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.board = settings.get('board');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#e3eeeb' : '#16302f');
}

media.addEventListener?.('change', () => { if (settings.get('theme') === 'auto') applyTheme(); });
