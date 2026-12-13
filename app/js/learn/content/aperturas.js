// Unidad 5: Aperturas. Repertorio: Escocesa con blancas y Caro-Kann con negras.
// Cada línea es una lista de [SAN, comentario]. Las mismas líneas alimentan las
// lecciones del curso y el entrenador de repertorio (views/openings.js).
import { Chess } from '../../util.js';

import { ESC_TRONCO, CARO_TRONCO, CHAPTERS, OLD_CHAPTER, OLD_ALT, EXTRA_LINES } from './lineas.js';
import { DAMA, ALIEN } from './gambitos.js';

export const REPERTOIRE = {
  escocesa: {
    id: 'escocesa',
    name: 'Escocesa',
    color: 'w',
    desc: 'Con blancas: 1.e4 e5 2.Cf3 Cc6 3.d4. Juego abierto y activo desde la tercera jugada.',
    lines: [
      { id: 'esc-clasica', name: 'Clásica: 4…Ac5 5.Ae3', moves: [...ESC_TRONCO,
        ['Bc5', 'Variante clásica: el alfil ataca a tu caballo de d4.'],
        ['Be3', 'Defiendes el caballo desarrollando el alfil. Sólido y natural.'],
        ['Qf6', 'Las negras atacan d4 otra vez, con dama y alfil.'],
        ['c3', 'El peón de c3 refuerza el caballo de d4.'],
        ['Nge7', 'Desarrollan el caballo sin tapar a la dama.'],
        ['Bc4', 'Desarrollas el último alfil, apuntando a f7. Después, enroque corto.']] },
      { id: 'esc-nxc6', name: 'Clásica: 4…Ac5 5.Cxc6', moves: [...ESC_TRONCO,
        ['Bc5', 'El alfil ataca a tu caballo de d4.'],
        ['Nxc6', 'Cambias caballos y evitas la presión sobre d4.'],
        ['Qf6', '¡Amenazan Dxf2, con la dama apoyada por el alfil de c5!'],
        ['Qd2', 'Defiendes f2 por la segunda fila y tu caballo sigue atacando.'],
        ['dxc6', 'Recuperan la pieza.'],
        ['Nc3', 'Desarrollas. Luego Ad3 y enroque.']] },
      { id: 'esc-schmidt', name: 'Schmidt: 4…Cf6', moves: [...ESC_TRONCO,
        ['Nf6', 'Variante Schmidt: el caballo ataca tu peón de e4.'],
        ['Nxc6', 'Primero cambias en c6…'],
        ['bxc6', 'Recapturan hacia el centro.'],
        ['e5', '…y ahora el peón ataca al caballo de f6 y gana espacio.'],
        ['Qe7', 'La dama clava tu peón de e5 contra el rey.'],
        ['Qe2', 'Defiendes e5 y anulas la clavada.'],
        ['Nd5', 'El caballo salta a una buena casilla central.'],
        ['c4', 'Lo expulsas de d5 ganando tiempo.']] },
      { id: 'esc-nxd4', name: '4…Cxd4', moves: [...ESC_TRONCO,
        ['Nxd4', 'Cambian caballos.'],
        ['Qxd4', 'La dama recupera la pieza y queda muy activa en el centro.'],
        ['Nf6', 'Desarrollan y atacan e4.'],
        ['e5', '¡El peón ataca al caballo y gana espacio! Está defendido por la dama.']] },
      { id: 'esc-qf6', level: 2, name: '4…Df6 5.Ae3', moves: [...ESC_TRONCO,
        ['Qf6', 'La dama ataca tu caballo de d4.'],
        ['Be3', 'Lo defiendes desarrollando el alfil.'],
        ['Bc5', 'Más presión sobre d4…'],
        ['c3', '…y lo refuerzas con el peón. Es la misma estructura de la clásica.'],
        ['Nge7', 'Desarrollan el caballo.'],
        ['Bc4', 'Desarrollas el alfil y te preparas para enrocar: llegas a la línea clásica.']] },
      { id: 'esc-bb4', level: 2, name: '4…Ab4+ 5.c3', moves: [...ESC_TRONCO,
        ['Bb4+', 'Jaque con el alfil.'],
        ['c3', 'Tapas con el peón y ganas tiempo atacando el alfil.'],
        ['Bc5', 'El alfil se retira atacando d4.'],
        ['Be3', 'Defiendes el caballo desarrollando.'],
        ['Bb6', 'Se aparta para no perder tiempo si juegas Cxc6.'],
        ['Bc4', 'Desarrollas y apuntas a f7. Luego, enroque.']] },
      { id: 'esc-d6', level: 2, name: '4…d6 (sistema sólido)', moves: [...ESC_TRONCO,
        ['d6', 'Las negras juegan de forma sólida.'],
        ['Nc3', 'Desarrollas y controlas d5.'],
        ['Nf6', 'Desarrollan.'],
        ['Be2', 'Preparas el enroque.'],
        ['Be7', 'Igual que tú.'],
        ['O-O', 'Rey a salvo. Tienes más espacio en el centro.']] },
    ],
  },
  caro: {
    id: 'caro',
    name: 'Caro-Kann',
    color: 'b',
    desc: 'Con negras contra 1.e4: 1…c6 y 2…d5. Sólida, con un plan claro: sacar el alfil de c8 antes de …e6.',
    lines: [
      { id: 'caro-clasica', name: 'Clásica: 3.Cc3 dxe4 4.Cxe4 Af5', moves: [...CARO_TRONCO,
        ['Nc3', 'Defienden e4 con el caballo.'],
        ['dxe4', 'Capturas: así simplificas el centro.'],
        ['Nxe4', 'Recuperan el peón.'],
        ['Bf5', '¡La clave! Sacas el alfil antes de …e6 y atacas al caballo.'],
        ['Ng3', 'El caballo ataca a tu alfil.'],
        ['Bg6', 'Lo retiras a una buena diagonal.'],
        ['h4', 'Amenazan h5 para atrapar el alfil.'],
        ['h6', 'Das una casilla de escape (h7) a tu alfil.'],
        ['Nf3', 'Desarrollan.'],
        ['Nd7', 'Desarrollas y controlas e5.'],
        ['h5', 'Empujan para ganar espacio.'],
        ['Bh7', 'El alfil se queda a salvo en h7.']] },
      { id: 'caro-avance', name: 'Avance: 3.e5 Af5', moves: [...CARO_TRONCO,
        ['e5', 'Variante del avance: las blancas ganan espacio.'],
        ['Bf5', 'De nuevo, el alfil sale antes de …e6.'],
        ['Nf3', 'Desarrollo tranquilo.'],
        ['e6', 'Ahora sí: …e6 abre tu otro alfil.'],
        ['Be2', 'Se preparan para enrocar.'],
        ['c5', '¡Atacas la base de la cadena de peones (d4)!']] },
      { id: 'caro-cambio', name: 'Cambio: 3.exd5 cxd5 4.Ad3', moves: [...CARO_TRONCO,
        ['exd5', 'Variante del cambio: estructura simétrica.'],
        ['cxd5', 'Recapturas con el peón de c.'],
        ['Bd3', 'El alfil apunta a h7.'],
        ['Nc6', 'Desarrollas y presionas d4.'],
        ['c3', 'Defienden d4.'],
        ['Nf6', 'Desarrollas y controlas e4.'],
        ['Bf4', 'Desarrollan el alfil.'],
        ['Bg4', '¡Activas tu alfil antes de …e6!']] },
      { id: 'caro-panov', name: 'Panov: 3.exd5 cxd5 4.c4', moves: [...CARO_TRONCO,
        ['exd5', 'Cambian en d5…'],
        ['cxd5', 'Recapturas.'],
        ['c4', '…y atacan d5 con otro peón: el ataque Panov.'],
        ['Nf6', 'Defiendes d5 desarrollando.'],
        ['Nc3', 'Más presión sobre d5.'],
        ['e6', 'Refuerzas d5 y abres el alfil de f8.'],
        ['Nf3', 'Desarrollan.'],
        ['Be7', 'Desarrollas y te preparas para enrocar.']] },
      { id: 'caro-2cab', name: 'Dos caballos: 2.Cc3', moves: [
        ['e4', 'Las blancas ocupan el centro.'],
        ['c6', 'La Caro-Kann.'],
        ['Nc3', 'Las blancas desarrollan antes de jugar d4.'],
        ['d5', 'Como siempre: atacas e4.'],
        ['Nf3', 'Desarrollan el otro caballo.'],
        ['Bg4', 'Clavas el caballo de f3 contra la dama.'],
        ['h3', 'Preguntan al alfil.'],
        ['Bxf3', 'Cambias: así no pierdes tiempo retirándote.'],
        ['Qxf3', 'La dama recupera.'],
        ['e6', 'Sólido: refuerzas d5 y abres el alfil de f8.']] },
      { id: 'caro-fantasia', level: 2, name: 'Fantasía: 3.f3', moves: [...CARO_TRONCO,
        ['f3', 'Variante Fantasía: las blancas sostienen e4 con un peón.'],
        ['e6', 'Refuerzas d5 y preparas …c5 o …Ab4.'],
        ['Nc3', 'Desarrollan defendiendo e4.'],
        ['Bb4', 'Clavas el caballo y presionas e4.']] },
      { id: 'caro-kia', level: 2, name: 'Ataque indio de rey: 2.d3', moves: [
        ['e4', 'Las blancas ocupan el centro.'],
        ['c6', 'La Caro-Kann.'],
        ['d3', 'Sistema tranquilo: no buscan el centro con d4.'],
        ['d5', 'Ocupas el centro igualmente.'],
        ['Nd2', 'Defienden e4.'],
        ['e5', 'Con dos peones en el centro, estás muy cómodo.'],
        ['Ngf3', 'Atacan tu peón de e5.'],
        ['Bd6', 'Lo defiendes desarrollando el alfil.'],
        ['g3', 'Preparan el fianchetto.'],
        ['Nf6', 'Desarrollas.'],
        ['Bg2', 'El alfil en la gran diagonal.'],
        ['O-O', 'Rey a salvo. Posición cómoda e igualada.']] },
      { id: 'caro-avance-cc3', level: 2, name: 'Avance: 3.e5 Af5 4.Cc3', moves: [...CARO_TRONCO,
        ['e5', 'Variante del avance.'],
        ['Bf5', 'El alfil fuera antes de …e6.'],
        ['Nc3', 'Las blancas desarrollan con idea de g4.'],
        ['e6', 'Abres el alfil de f8.'],
        ['g4', 'Persiguen a tu alfil con los peones.'],
        ['Bg6', 'Se retira a una buena casilla.'],
        ['Nge2', 'Preparan f4-f5.'],
        ['c5', '¡El contraataque típico contra la base de la cadena (d4)!']] },
    ],
  },
};

/** Añade a cada jugada: fen (antes), uci y color. Lanza si una línea es ilegal. */
function expand(line) {
  const c = new Chess();
  return line.moves.map(([san, comment], i) => {
    const fen = c.fen();
    const m = c.move(san);
    return { ply: i, san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, color: m.color, fen, fenAfter: c.fen(), comment };
  });
}
// Capítulos: las líneas antiguas reciben su capítulo, se añaden las nuevas y se
// ordenan por capítulo (el orden del entrenador y de los cursos).
// Gambitos con blancas (gambitos.js): ya traen sus capítulos.
REPERTOIRE.dama = DAMA;
REPERTOIRE.alien = ALIEN;
for (const rep of Object.values(REPERTOIRE)) {
  rep.chapters ||= CHAPTERS[rep.id];
  for (const l of rep.lines) { if (OLD_CHAPTER[l.id]) l.chapter = OLD_CHAPTER[l.id]; if (OLD_ALT[l.id]) l.alt = true; }
  rep.lines.push(...(EXTRA_LINES[rep.id] || []));
  const order = rep.chapters.map((c) => c.id);
  rep.lines = rep.lines.map((l, i) => [l, i]).sort((a, b) => order.indexOf(a[0].chapter) - order.indexOf(b[0].chapter) || a[1] - b[1]).map(([l]) => l);
}
for (const rep of Object.values(REPERTOIRE)) for (const l of rep.lines) { l.plies = expand(l); l.rep = rep.id; }

export function findLine(id) {
  for (const rep of Object.values(REPERTOIRE)) { const l = rep.lines.find((x) => x.id === id); if (l) return { rep, line: l }; }
  return null;
}

/** Pasos de lección que recorren una línea: tus jugadas las haces tú. */
export function lineSteps(lineId, intro, fromPly = 0) {
  const { rep, line } = findLine(lineId);
  const steps = [];
  if (intro) steps.push({ type: 'info', fen: line.plies[fromPly].fen, orientation: rep.color, text: intro, line: lineId, ply: fromPly });
  let pending = [];
  for (const p of line.plies.slice(fromPly)) {
    if (p.color !== rep.color) { pending.push(p); continue; }
    const opp = pending.map((q) => `**${q.san}**: ${q.comment}`).join('\n');
    pending = [];
    steps.push({
      type: 'move', fen: p.fen, orientation: rep.color, moves: [p.uci], mateOk: false, repertoire: true,
      text: (opp ? opp + '\n\n' : '') + `Ahora juegas tú. **Pista:** ${p.comment}`,
      success: p.comment, line: lineId, ply: p.ply,
    });
  }
  return steps;
}

/** Preguntas "¿qué juegas aquí en tu repertorio?" de un grupo de líneas. Si el
 *  repertorio tiene dos jugadas en la misma posición (una alternativa), valen las dos. */
function questionsFrom(rep, lines, minPly = 4) {
  const byFen = new Map();
  for (const l of lines) for (const p of l.plies) {
    if (p.color !== rep.color || p.ply < minPly) continue;
    const q = byFen.get(p.fen);
    if (!q) byFen.set(p.fen, { type: 'move', fen: p.fen, orientation: rep.color, moves: [p.uci], alts: [], mateOk: false, repertoire: true, text: `${rep.name}: ¿qué juegas aquí según tu repertorio?`, explain: p.comment, success: p.comment, _alt: !!l.alt });
    else if (p.uci !== q.moves[0] && !q.alts.includes(p.uci)) {
      if (q._alt && !l.alt) { q.alts.push(q.moves[0]); q.moves = [p.uci]; q.explain = q.success = p.comment; q._alt = false; } else q.alts.push(p.uci);
    }
  }
  return [...byFen.values()].map(({ _alt, alts, ...q }) => (alts.length ? { ...q, alts } : q));
}

/** Preguntas "¿qué juegas aquí en tu repertorio?" sacadas de las líneas. */
export function lineQuestions(repId, level = 1) {
  const rep = REPERTOIRE[repId];
  return questionsFrom(rep, rep.lines.filter((x) => (x.level || 1) <= level));
}

/** Preguntas de un capítulo (solo posiciones a partir de donde se separan sus líneas). */
export function chapterQuestions(repId, chapterId) {
  const rep = REPERTOIRE[repId];
  const lines = rep.lines.filter((l) => l.chapter === chapterId);
  return questionsFrom(rep, lines, Math.max(4, branchPly(lines) - 1));
}

/** Primera jugada en la que se separan las líneas de un grupo. */
function branchPly(lines) {
  if (lines.length < 2) return Math.max(0, lines[0].plies.length - 6);
  let n = 0;
  while (lines.every((l) => l.plies[n] && l.plies[n].uci === lines[0].plies[n].uci)) n++;
  return n;
}

/** FEN de la posición donde empieza un capítulo (antes de la primera jugada que lo distingue). */
export function chapterFen(repId, chapterId) {
  const lines = REPERTOIRE[repId].lines.filter((l) => l.chapter === chapterId);
  return lines[0].plies[Math.min(branchPly(lines), lines[0].plies.length - 1)].fen;
}

/** Pasos de lección de un capítulo: cada línea empieza donde se separa de las anteriores. */
export function chapterSteps(repId, chapterId) {
  const rep = REPERTOIRE[repId];
  const lines = rep.lines.filter((l) => l.chapter === chapterId);
  const steps = [];
  lines.forEach((l, i) => {
    let from = 0;
    for (const prev of lines.slice(0, i)) {
      let n = 0;
      while (prev.plies[n] && l.plies[n] && prev.plies[n].uci === l.plies[n].uci) n++;
      from = Math.max(from, n);
    }
    // empieza en una jugada del rival si se puede, para que se vea qué ha cambiado
    if (from > 0 && l.plies[from]?.color === rep.color && l.plies[from - 1].color !== rep.color) from--;
    from = Math.min(from, l.plies.length - 1);
    const intro = `**${l.name}**${l.alt ? ' (alternativa)' : ''}`;
    steps.push(...lineSteps(l.id, intro, from));
  });
  return steps;
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const APERTURAS2 = {
  id: 'aperturas2',
  title: 'Aperturas II: profundiza tu repertorio',
  desc: 'Más respuestas del rival en la Escocesa y la Caro-Kann, y los planes de cada una.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,
  noPlacement: true,
  lessons: [
    {
      id: 'escocesa-3',
      title: 'Escocesa: más defensas',
      desc: '4…Df6, 4…Ab4+ y 4…d6.',
      steps: [
        ...lineSteps('esc-qf6', 'Si las negras atacan tu caballo con **4…Df6**, defiende con **5.Ae3** y refuérzalo con **c3**: llegas a la estructura clásica.', 7),
        ...lineSteps('esc-bb4', 'Contra **4…Ab4+**, tapa con **5.c3**: ganas tiempo atacando al alfil.', 7),
        ...lineSteps('esc-d6', 'Contra el sólido **4…d6**, desarrolla con calma y enroca: tendrás más espacio.', 7),
      ],
      test: lineQuestions('escocesa', 2),
    },
    {
      id: 'planes-escocesa',
      title: 'Planes en la Escocesa',
      desc: 'Qué hacer después de la apertura.',
      steps: [
        { type: 'info', fen: 'r1b2rk1/ppppnppp/2n2q2/2b5/2BNP3/2P1B3/PP3PPP/RN1QK2R w KQ - 3 8', orientation: 'w', text: 'Tras la apertura, en la Escocesa tienes:\n• Un **caballo central en d4**: cuídalo (c3, Ae3) y no lo cambies sin motivo.\n• **Más espacio** con el peón de e4.\n\nPlanes típicos:\n1. **Enroque corto** y luego **f4-f5** para atacar en el flanco de rey.\n2. O **Dd2 y enroque largo**, atacando con los peones del flanco de rey.\n3. Si las negras juegan **…d5**, cambia en d5 y juega contra sus peones.' },
        { type: 'quiz', text: 'En la Escocesa, ¿qué pieza blanca es muy importante cuidar?', options: ['El caballo central de d4', 'La torre de a1', 'El peón de h2'], answer: 0 },
        { type: 'quiz', text: 'Un plan típico de ataque de las blancas es…', options: ['Enrocar y avanzar f4-f5', 'Mover el rey al centro', 'Cambiar la dama en la jugada 5'], answer: 0 },
        { type: 'move', fen: 'r1b2rk1/ppppnppp/2n2q2/2b5/2BNP3/2P1B3/PP3PPP/RN1QK2R w KQ - 3 8', moves: ['e1g1'], accept: 'engine', text: 'Las negras ya han enrocado. Completa tu desarrollo: pon el rey a salvo.' },
      ],
      test: [
        { type: 'quiz', text: 'En la Escocesa, después de recuperar el peón de d4 con el caballo, ese caballo está…', options: ['Centralizado y activo', 'En peligro siempre', 'Mal colocado'], answer: 0 },
        { type: 'quiz', text: 'Si las negras rompen con …d5, una buena idea es…', options: ['Cambiar en d5 y jugar contra sus peones', 'Dejar que tomen en e4 sin hacer nada', 'Retirar el caballo a b3 siempre'], answer: 0 },
        { type: 'quiz', text: 'Con enroque largo en la Escocesa, ¿qué sueles hacer?', options: ['Atacar con los peones del flanco de rey', 'Avanzar los peones de tu enroque', 'Cambiar todas las piezas'], answer: 0 },
        { type: 'quiz', text: '¿Cuál es el refuerzo típico del caballo de d4?', options: ['c3 y Ae3', 'h4 y g4', 'a4 y b4'], answer: 0 },
        { type: 'move', fen: 'r1b2rk1/ppppnppp/2n2q2/2b5/2BNP3/2P1B3/PP3PPP/RN1QK2R w KQ - 3 8', moves: ['e1g1'], accept: 'engine', text: 'Juega una jugada útil de desarrollo.' },
      ],
    },
    {
      id: 'caro-3',
      title: 'Caro-Kann: otros sistemas',
      desc: 'Fantasía, Ataque indio de rey y el avance con Cc3 y g4.',
      steps: [
        ...lineSteps('caro-fantasia', 'Contra la **Fantasía (3.f3)**, juega **…e6** y presiona e4 con **…Ab4**.', 4),
        ...lineSteps('caro-kia', 'Contra el tranquilo **2.d3**, ocupa el centro con **…d5 y …e5**: estarás muy cómodo.', 2),
        ...lineSteps('caro-avance-cc3', 'Si en el avance persiguen tu alfil con **g4**, retíralo a g6 y contraataca con **…c5**.', 6),
      ],
      test: lineQuestions('caro', 2),
    },
    {
      id: 'planes-caro',
      title: 'Planes en la Caro-Kann',
      desc: 'Rupturas …c5 y …e5 y dónde van tus piezas.',
      steps: [
        { type: 'info', fen: 'rn1qkbnr/pp3ppp/4p3/2ppPb2/3P4/5N2/PPP1BPPP/RNBQ1RK1 b kq - 1 6', orientation: 'b', text: 'En la Caro-Kann tienes una posición **sólida**. Tus planes:\n• Alfil fuera (**Af5/Ag4**) antes de **…e6**.\n• Caballos a **d7** y **f6** (o e7 en el avance).\n• Rupturas: **…c5** contra la base de los peones blancos (d4) y, a veces, **…e5**.\n• Enroque corto normalmente; en la clásica a veces largo.' },
        { type: 'quiz', text: 'En la Caro-Kann, ¿por qué sacas el alfil antes de jugar …e6?', options: ['Para que no quede encerrado detrás de tus peones', 'Porque es obligatorio', 'Para enrocar largo'], answer: 0 },
        { type: 'quiz', text: 'En la variante del avance (3.e5), ¿cuál es tu ruptura típica?', options: ['…c5, atacando d4', '…g5', '…a5'], answer: 0 },
        { type: 'move', fen: 'rn1qkbnr/pp3ppp/4p3/2ppPb2/3P4/5N2/PPP1BPPP/RNBQ1RK1 b kq - 1 6', moves: ['b8c6'], accept: 'engine', text: 'Juegas con negras: desarrolla una pieza presionando el centro.' },
      ],
      test: [
        { type: 'quiz', text: 'Tu estructura en la Caro-Kann suele ser…', options: ['Sólida: peones en c6, d5 y e6', 'Muy agresiva con g5 y h5', 'Sin peones centrales'], answer: 0 },
        { type: 'quiz', text: 'Contra 3.e5, después de …Af5 y …e6, el golpe típico es…', options: ['…c5', '…f6 siempre', '…Dh4'], answer: 0 },
        { type: 'quiz', text: 'En la Caro-Kann tus caballos suelen ir a…', options: ['d7 y f6 (o e7)', 'a6 y h6', 'Se quedan en casa'], answer: 0 },
        { type: 'quiz', text: '¿Cuándo juegas …e6 en la Caro-Kann?', options: ['Después de sacar el alfil de c8', 'En la primera jugada', 'Nunca'], answer: 0 },
        { type: 'move', fen: 'rn1qkbnr/pp3ppp/4p3/2ppPb2/3P4/5N2/PPP1BPPP/RNBQ1RK1 b kq - 1 6', moves: ['b8c6'], accept: 'engine', text: 'Juegas con negras: una jugada útil de desarrollo.' },
      ],
    },
  ],
};

export const APERTURAS = {
  id: 'aperturas',
  title: 'Aperturas',
  desc: 'Principios de apertura, la Escocesa con blancas y la Caro-Kann con negras.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,      // no bloquea las unidades siguientes
  noPlacement: true,   // el repertorio se aprende, no se convalida
  lessons: [
    {
      id: 'principios',
      title: 'Principios de apertura',
      desc: 'Centro, desarrollo y rey a salvo.',
      steps: [
        { type: 'info', fen: START, marks: { d4: 'hint', e4: 'hint', d5: 'hint', e5: 'hint' }, text: 'En la apertura tienes **tres objetivos**:\n1. **Controlar el centro** (las casillas marcadas).\n2. **Desarrollar** caballos y alfiles.\n3. **Enrocar** para poner el rey a salvo.\n\nY dos cosas a evitar: sacar la dama pronto y mover la misma pieza dos veces.' },
        { type: 'quiz', fen: START, text: '¿Cuál de estas primeras jugadas sigue mejor los principios?', options: ['1.e4', '1.h4', '1.a3'], answer: 0 },
        { type: 'move', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['g1f3'], accept: 'engine', text: 'Desarrolla una pieza hacia el centro.', success: 'Eso es desarrollo.' },
        { type: 'quiz', fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', text: 'Las blancas han sacado la dama en la segunda jugada. ¿Por qué no suele ser buena idea?', options: ['El rival la ataca mientras desarrolla sus piezas y gana tiempo', 'La dama no puede moverse en la apertura', 'No hay ningún problema'], answer: 0 },
        { type: 'move', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', moves: ['e1g1'], accept: 'engine', text: 'Ya has desarrollado. Pon tu rey a salvo.', hint: 'Enroque corto.' },
      ],
      test: [
        { type: 'quiz', text: '¿Qué casillas forman el centro?', options: ['d4, d5, e4 y e5', 'a1, h1, a8 y h8', 'c3, f3, c6 y f6'], answer: 0 },
        { type: 'quiz', text: '¿Qué conviene hacer en la apertura?', options: ['Desarrollar las piezas menores y enrocar', 'Mover muchas veces la dama', 'Avanzar los peones de los lados'], answer: 0 },
        { type: 'move', fen: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', moves: ['b1c3'], accept: 'engine', text: 'Desarrolla una pieza.' },
        { type: 'quiz', text: '¿Por qué se enroca?', options: ['Para poner el rey a salvo y activar la torre', 'Para capturar una pieza', 'Porque es obligatorio'], answer: 0 },
        { type: 'move', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', moves: ['b8c6'], accept: 'engine', text: 'Juegas con negras: tu peón de e5 está atacado. Defiéndelo desarrollando.' },
      ],
    },
    {
      id: 'escocesa',
      title: 'La Escocesa',
      desc: 'Abrir el centro con 3.d4.',
      steps: lineSteps('esc-clasica', 'Con blancas jugarás la **Escocesa**: tras 1.e4 e5 2.Cf3 Cc6 juegas **3.d4**, abriendo el centro enseguida.\n\nVamos a recorrer la línea principal. Las jugadas de las negras te las explico; las tuyas las haces tú.'),
      test: lineQuestions('escocesa'),
    },
    {
      id: 'escocesa-2',
      title: 'Escocesa: otras defensas',
      desc: '4…Cf6 y qué hacer si te cambian caballos.',
      steps: [...lineSteps('esc-schmidt', 'Si las negras atacan tu peón de e4 con **4…Cf6**, la mejor respuesta es cambiar en c6 y avanzar el peón: **5.Cxc6 bxc6 6.e5**.', 7), ...lineSteps('esc-nxd4', 'Y si cambian caballos con **4…Cxd4**, recupera con la dama: queda muy activa en el centro.', 7)],
      test: lineQuestions('escocesa'),
    },
    {
      id: 'caro',
      title: 'La Caro-Kann',
      desc: '1…c6, 2…d5 y el alfil fuera antes de …e6.',
      steps: lineSteps('caro-clasica', 'Con negras contra 1.e4 jugarás la **Caro-Kann**: **1…c6** y **2…d5**.\n\nLa gran idea: sacar el alfil de c8 (a f5 o g4) **antes** de jugar …e6, para que no se quede encerrado.'),
      test: lineQuestions('caro'),
    },
    {
      id: 'caro-2',
      title: 'Caro-Kann: avance y cambio',
      desc: 'Qué hacer contra 3.e5 y 3.exd5.',
      steps: [...lineSteps('caro-avance', 'Contra **3.e5** (avance), mismo plan: **3…Af5**, luego **…e6** y **…c5** para atacar la cadena de peones.', 4), ...lineSteps('caro-cambio', 'Contra **3.exd5** (cambio), recaptura con el peón de c y saca el alfil a **g4** antes de …e6.', 4)],
      test: lineQuestions('caro'),
    },
  ],
};
