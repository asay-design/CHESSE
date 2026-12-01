// Escalera de rivales: bots con nombre, nivel y estilo. Ganar a uno
// desbloquea el siguiente.
import { store } from './store.js';

// level = índice de LEVELS (bot.js). style: sesgo al elegir entre jugadas parecidas.
export const BOTS = [
  { id: 'pip', name: 'Pip', level: 0, style: 'libre', color: '#9cc79e', bio: 'Acaba de aprender a mover las piezas. Deja cosas sin defender a menudo.', hello: '¡Hola! Soy Pip. Todavía me lío un poco con el caballo…', win: '¡Me has ganado! Vas muy bien.', lose: '¡Anda, he ganado! ¿Otra?' },
  { id: 'lola', name: 'Lola', level: 1, style: 'agresivo', color: '#f0d27a', bio: 'Le encanta atacar y dar jaques, aunque a veces se olvida de defender.', hello: '¡Voy a por tu rey desde la primera jugada!', win: 'Vaya… mi ataque no funcionó esta vez.', lose: '¡Jaque y mate! Te lo dije.' },
  { id: 'tomas', name: 'Tomás', level: 2, style: 'peones', color: '#c8aa7d', bio: 'Adora avanzar peones. Si te descuidas, corona.', hello: 'Mis peones marchan. ¡Cuidado con ellos!', win: 'Mis peones no llegaron a tiempo.', lose: '¡Coronación! Mis peones nunca fallan.' },
  { id: 'clara', name: 'Clara', level: 3, style: 'solido', color: '#7fa9d6', bio: 'Juega con calma: desarrolla, enroca y espera tus errores.', hello: 'Despacio y con buena letra. Veamos qué tal juegas.', win: 'Bien jugado. Has sido más preciso que yo.', lose: 'Paciencia: al final siempre aparece un error.' },
  { id: 'nico', name: 'Nico', level: 4, style: 'agresivo', color: '#eaa064', bio: 'Táctico y rápido. Busca ataques dobles y clavadas.', hello: '¿Ves mis tácticas venir? Yo sí veo las tuyas.', win: '¡Me has pillado con mi propia táctica!', lose: 'Táctica, táctica y táctica.' },
  { id: 'marta', name: 'Marta', level: 5, style: 'solido', color: '#4cc0b2', bio: 'Jugadora de club. Castiga las piezas colgadas sin piedad.', hello: 'Bienvenido al club. Aquí no se regalan piezas.', win: 'Partidón. Ya estás para jugar torneos.', lose: 'Revisa la partida: seguro que encuentras el error.' },
  { id: 'sergio', name: 'Sergio', level: 6, style: 'libre', color: '#a8c98e', bio: 'Juega aperturas sólidas y entiende bien los finales.', hello: 'Que gane el mejor final.', win: 'Me has superado en el final. Chapó.', lose: 'Los finales deciden las partidas.' },
  { id: 'elena', name: 'Elena', level: 7, style: 'agresivo', color: '#e2706a', bio: 'Atacante peligrosa: sacrifica material para llegar a tu rey.', hello: 'Espero que tu rey esté bien protegido.', win: 'Mi sacrificio no salió bien. ¡Bien defendido!', lose: 'El sacrificio funcionó.' },
  { id: 'victor', name: 'Víctor', level: 8, style: 'solido', color: '#92aca6', bio: 'Experto posicional. Te asfixia poco a poco.', hello: 'Sin prisas. La posición manda.', win: 'Impresionante. Me has ganado en mi terreno.', lose: 'Poco a poco, la ventaja se hizo grande.' },
  { id: 'irene', name: 'Irene', level: 9, style: 'libre', color: '#f2dc8f', bio: 'Casi maestra. Muy pocos errores.', hello: 'A ver si me sorprendes.', win: '¡Sorpresa conseguida! Enhorabuena.', lose: 'Buen intento. Analiza la partida y vuelve.' },
  { id: 'queso', name: 'Gran Maestro Queso', level: 10, style: 'libre', color: '#f8ecc0', bio: 'El jefe final de CHESSE. Juega como un gran maestro.', hello: 'Bienvenido a mi tablero. Que sea una buena partida.', win: '¡Has vencido al Gran Maestro Queso! Increíble.', lose: 'El queso siempre gana… por ahora.' },
];

const KEY = 'ladder:state';

export async function getLadder() {
  return (await store.get(KEY)) || { beaten: {}, results: {} };
}

export function botById(id) { return BOTS.find((b) => b.id === id) || null; }

/** Estado de cada bot: open (se puede jugar), beaten. */
export function ladderStatus(st) {
  let open = true;
  return BOTS.map((b) => {
    const s = { bot: b, open, beaten: !!st.beaten[b.id], res: st.results[b.id] || { w: 0, d: 0, l: 0 } };
    open = open && s.beaten;
    return s;
  });
}

/** Guarda el resultado; devuelve el bot desbloqueado (si lo hay). */
export async function recordLadder(botId, outcome) {
  const st = await getLadder();
  const r = (st.results[botId] ||= { w: 0, d: 0, l: 0 });
  r[outcome]++;
  let unlocked = null;
  if (outcome === 'w' && !st.beaten[botId]) {
    st.beaten[botId] = Date.now();
    const i = BOTS.findIndex((b) => b.id === botId);
    unlocked = BOTS[i + 1] || null;
  }
  await store.set(KEY, st);
  return unlocked;
}
