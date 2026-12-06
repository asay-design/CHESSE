// Iconos de línea simples (24×24, trazo = currentColor). Sin emojis: se ven
// igual en todos los sistemas.
const P = {
  tree: 'M3.5 12h4.5 M8 12c3 0 3-6 6-6h6.5 M8 12h12.5 M8 12c3 0 3 6 6 6h6.5',
  pawn: 'M12 3.5a2.8 2.8 0 0 1 1.9 4.9c1.3.6 2.1 1.6 2.1 2.6H8c0-1 .8-2 2.1-2.6A2.8 2.8 0 0 1 12 3.5z M9.8 11 9 17.5h6L14.2 11 M6.5 20.5h11 M7.5 17.5h9',
  puzzle: 'M4 9.5h4a2.75 2.75 0 1 1 4.5 0h4v4a2.75 2.75 0 1 1 0 4.5V21H4z',
  list: 'M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01',
  sliders: 'M4 6h9 M17 6h3 M15 4v4 M4 12h3 M11 12h9 M9 10v4 M4 18h11 M19 18h1 M17 16v4',
  undo: 'M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  flip: 'M7 4v16 M3.5 7.5 7 4l3.5 3.5 M17 20V4 M13.5 16.5 17 20l3.5-3.5',
  flag: 'M5 21V4 M5 4h12l-2.5 4.5L17 13H5',
  equal: 'M5 9h14 M5 15h14',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M20 20l-4.8-4.8',
  plus: 'M12 5v14 M5 12h14',
  repeat: 'M17 3l3 3-3 3 M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20 M7 21l-3-3 3-3 M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4',
  first: 'M17 18l-6-6 6-6 M7 6v12',
  prev: 'M15 18l-6-6 6-6',
  next: 'M9 18l6-6-6-6',
  last: 'M7 18l6-6-6-6 M17 6v12',
  arrow: 'M6 18 18 6 M9 6h9v9',
  copy: 'M9 9h11v11H9z M5 15H4V4h11v1',
  download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  upload: 'M12 20V9 M7 14l5-5 5 5 M5 4h14',
  trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  chat: 'M4 5h16v11H9.5L5 20v-4H4z M8 9.5h8 M8 12.5h5',
  send: 'M4 12 20 4l-4.5 16-3.5-6.5z M12 13.5 20 4',
  bulb: 'M9.5 18h5 M10.5 21h3 M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.3.8 2.4h6c0-1.1.2-1.8.8-2.4A6 6 0 0 0 12 3z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  skip: 'M6 5l9 7-9 7z M18 5v14',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17z M12 7.5V12l3 2',
  flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6 0-2.6 1.6-4.4 3-5.6 0 1.8.8 3 2 3.4-.5-3.6 1.2-6.6 4-9.3.3 3.2 1.9 5.1 3.2 6.8.9 1.2 1.8 2.6 1.8 4.7 0 3.4-2.6 6-7.5 6z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H5.5a2.5 2.5 0 0 0 2.6 3.6 M16 6h2.5a2.5 2.5 0 0 1-2.6 3.6 M12 13v4 M8.5 20.5h7 M10 17h4v3.5h-4z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6.5 6.5l11 11 M17.5 6.5l-11 11',
  cap: 'M2.5 9.5 12 5l9.5 4.5L12 14z M6.5 11.5v4.5c3 2.2 8 2.2 11 0v-4.5 M21.5 9.5v5',
  bot: 'M5 8.5h14v10.5H5z M12 4.5v4 M9 13.5h.01 M15 13.5h.01 M9.5 16.5h5 M2.5 12.5v3 M21.5 12.5v3',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4.5 20.5c.5-3.5 3.7-5.5 7.5-5.5s7 2 7.5 5.5',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z M4 5.5v15 M20 18v3H6.5',
  infinity: 'M7 8.5a3.5 3.5 0 1 0 0 7c3.5 0 6.5-7 10-7a3.5 3.5 0 1 1 0 7c-3.5 0-6.5-7-10-7z',
  target: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17z M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 11.5h.01',
  refresh: 'M20.5 12a8.5 8.5 0 1 1-2.6-6.1L20.5 8.5 M20.5 3.5v5h-5',
  flask: 'M9 3.5h6 M10 3.5v6l-5 8.5a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-8.5v-6 M7.5 15h9',
  zap: 'M13 2.5 4.5 14H11l-1 7.5L19.5 10H13z',
  back: 'M10 18l-6-6 6-6 M4 12h16',
  thumb: 'M7.5 11v9h-3v-9z M7.5 11l3.5-7a2.2 2.2 0 0 1 2.2 2.4L12.8 10H18a2 2 0 0 1 2 2.4l-1.4 6a2 2 0 0 1-2 1.6H7.5',
  hourglass: 'M6.5 3.5h11 M6.5 20.5h11 M7.5 3.5c0 5 9 5 9 8.5s-9 3.5-9 8.5 M16.5 3.5c0 5-9 5-9 8.5s9 3.5 9 8.5',
  pencil: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  lock: 'M6 11h12v9.5H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  home: 'M4 11 12 4l8 7 M6 9.5V20h12V9.5',
  chart: 'M3 3v18h18 M8 16v-5 M13 16V8 M18 16v-9',
};
// Rellenos (estrella)
const FILLED = {
  star: 'M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
};

export function svgIcon(name) {
  if (FILLED[name]) return `<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="${FILLED[name]}" fill="currentColor"/></svg>`;
  const d = P[name] || P.target;
  return `<svg viewBox="0 0 24 24" class="i" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}

/** Elemento <span> con el icono. */
export function icon(name, cls = '') {
  const s = document.createElement('span');
  s.className = 'ic ' + cls;
  s.innerHTML = svgIcon(name);
  return s;
}
