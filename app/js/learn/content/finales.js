// Unidad 6: Finales básicos. Los pasos 'play' se juegan contra Stockfish.
export const FINALES = {
  id: 'finales',
  title: 'Finales básicos',
  desc: 'Dar mate con dama y con torre, la regla del cuadrado y la oposición.',
  icon: 'flag',
  examSize: 8,
  examPass: 6,
  lessons: [
    {
      id: 'final-dama',
      title: 'Mate con dama y rey',
      desc: 'La técnica de la caja.',
      steps: [
        { type: 'info', fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1', text: 'Con **rey y dama** contra rey solo se gana siempre. La técnica:\n1. Con la dama, encierra al rey rival en una **caja** cada vez más pequeña (pon la dama a un salto de caballo del rey).\n2. Cuando el rey esté en el **borde**, acerca tu rey.\n3. Da mate con la dama **apoyada** por tu rey.\n\n¡Y vigila siempre el ahogado!' },
        { type: 'move', fen: '6k1/8/6K1/8/8/8/8/1Q6 w - - 0 1', moves: ['b1b8'], text: 'El rey rival ya está en el borde y tu rey lo vigila. Da jaque mate.' },
        { type: 'play', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', goal: 'mate', maxMoves: 6, text: 'Juega contra el motor: da **jaque mate** en 6 jugadas como mucho. Cuidado con el ahogado.', success: '¡Mate!' },
        { type: 'play', fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1', goal: 'mate', maxMoves: 30, text: 'Ahora desde el centro. Encoge la caja, acerca el rey y da mate (máximo 30 jugadas).', success: '¡Lo dominas!' },
      ],
      test: [
        { type: 'move', fen: 'k7/8/1K6/8/8/5Q2/8/8 w - - 0 1', moves: ['f3b7'], text: 'Da jaque mate en una jugada.', hint: 'La dama, pegada al rey y protegida por el tuyo.' },
        { type: 'quiz', fen: 'k7/8/1Q6/8/8/8/8/2K5 b - - 0 1', text: 'Juegan las negras. ¿Qué ha pasado?', options: ['Jaque mate', 'Jaque (pueden escapar)', 'Ahogado'], answer: 2 },
        { type: 'play', fen: '6k1/8/5K2/8/8/8/8/7Q w - - 0 1', goal: 'mate', maxMoves: 6, text: 'Da jaque mate en 6 jugadas como mucho.' },
        { type: 'quiz', text: 'En el mate de dama y rey, ¿a qué distancia conviene poner la dama del rey rival para encerrarlo?', options: ['A un salto de caballo', 'Pegada a él', 'Lo más lejos posible'], answer: 0 },
        { type: 'move', fen: '5k2/8/5K2/8/8/8/8/Q7 w - - 0 1', moves: ['a1a8'], text: 'Da jaque mate en una jugada.' },
      ],
    },
    {
      id: 'final-torre',
      title: 'Mate con torre y rey',
      desc: 'Cortar al rey y la oposición.',
      steps: [
        { type: 'info', fen: '8/8/8/8/3k4/8/8/R3K3 w - - 0 1', text: 'Con **rey y torre** también se gana siempre, pero hace falta el rey:\n1. La torre **corta** al rey rival en una fila o columna.\n2. Acercas tu rey.\n3. Cuando los reyes están **enfrentados** (con una casilla entre ellos), la torre da jaque y empuja al rey hacia el borde.\n4. En el borde, ese jaque es mate.' },
        { type: 'move', fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1', moves: ['a1a8'], text: 'Los reyes están enfrentados y el rival está en el borde. Da jaque mate.' },
        { type: 'play', fen: '6k1/8/6K1/8/8/8/8/R7 w - - 0 1', goal: 'mate', maxMoves: 5, text: 'Da jaque mate contra el motor (5 jugadas como mucho).' },
        { type: 'play', fen: '8/8/8/8/3k4/8/8/R3K3 w - - 0 1', goal: 'mate', maxMoves: 40, text: 'Ahora desde el centro (máximo 40 jugadas). Corta al rey con la torre y acerca el tuyo.', success: '¡Mate con torre conseguido!' },
      ],
      test: [
        { type: 'move', fen: '2k5/8/2K5/8/8/8/8/7R w - - 0 1', moves: ['h1h8'], text: 'Da jaque mate en una jugada.' },
        { type: 'quiz', text: 'Para dar mate con torre y rey, ¿qué necesitas además de la torre?', options: ['Acercar tu rey', 'Coronar un peón', 'Nada: la torre sola puede'], answer: 0 },
        { type: 'play', fen: '1k6/8/1K6/8/8/8/8/6R1 w - - 0 1', goal: 'mate', maxMoves: 3, text: 'Da jaque mate en 3 jugadas como mucho.' },
        { type: 'move', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', moves: ['a1a8'], text: 'Da jaque mate en una jugada.' },
        { type: 'quiz', text: '¿Qué significa "cortar" al rey con la torre?', options: ['Impedir con la torre que cruce una fila o columna', 'Darle jaque con el rey', 'Cambiar la torre por otra pieza'], answer: 0 },
      ],
    },
    {
      id: 'cuadrado',
      title: 'La regla del cuadrado',
      desc: '¿Alcanza el rey al peón?',
      steps: [
        { type: 'info', fen: '8/8/8/5k2/P7/8/8/7K w - - 0 1', marks: { a4: 'hint', e4: 'hint', e8: 'hint', a8: 'hint' }, text: '¿Puede el rey alcanzar a un peón que corre a coronar? Imagina un **cuadrado** desde el peón hasta la fila de coronación (aquí a4-e4-e8-a8).\n\nSi el rey puede **entrar en el cuadrado** en su jugada, lo alcanza. Si no, el peón corona.' },
        { type: 'quiz', fen: '8/8/8/5k2/P7/8/8/7K w - - 0 1', text: 'Juegan las blancas. ¿Puede el rey negro alcanzar el peón?', options: ['Sí', 'No'], answer: 1, explain: 'Tras a5 el cuadrado es a5-d5-d8-a8 y el rey no puede entrar.' },
        { type: 'quiz', fen: '8/8/8/3k4/P7/8/8/7K w - - 0 1', text: 'Juegan las blancas. ¿Puede el rey negro alcanzar el peón?', options: ['Sí', 'No'], answer: 0, explain: 'El rey ya está dentro del cuadrado.' },
        { type: 'play', fen: '8/8/8/5k2/P7/8/8/7K w - - 0 1', goal: 'promote', maxMoves: 5, text: 'Corona el peón: el rey negro no llega.', success: '¡Coronado!' },
      ],
      test: [
        { type: 'quiz', fen: '8/8/8/8/1P6/8/6k1/K7 w - - 0 1', text: 'Juegan las blancas. ¿Puede el rey negro alcanzar el peón?', options: ['Sí', 'No'], answer: 1 },
        { type: 'quiz', fen: '8/8/8/2k5/6P1/8/8/K7 w - - 0 1', text: 'Juegan las blancas. ¿Puede el rey negro alcanzar el peón?', options: ['Sí', 'No'], answer: 0 },
        { type: 'play', fen: '8/8/8/8/1P6/8/6k1/K7 w - - 0 1', goal: 'promote', maxMoves: 5, text: 'Corona el peón.' },
        { type: 'quiz', text: 'Si el rey rival está dentro del cuadrado del peón…', options: ['Alcanza al peón', 'El peón corona igualmente'], answer: 0 },
        { type: 'quiz', fen: '8/8/8/8/1P6/8/6k1/K7 b - - 0 1', text: 'Juegan las negras. ¿Puede el rey negro alcanzar el peón?', options: ['Sí', 'No'], answer: 1, explain: 'Ni moviendo primero llega a entrar en el cuadrado b4-f4-f8-b8.' },
      ],
    },
    {
      id: 'oposicion',
      title: 'Rey y peón: la oposición',
      desc: 'Cómo coronar con ayuda del rey.',
      steps: [
        { type: 'info', fen: '8/8/4k3/8/4K3/8/8/8 w - - 0 1', text: 'La **oposición**: los reyes están enfrentados con **una casilla entre ellos**. Ninguno puede avanzar. Quien **no** tiene que mover "tiene la oposición" y obliga al otro a ceder el paso.' },
        { type: 'quiz', fen: '8/8/4k3/8/4K3/8/8/8 w - - 0 1', text: 'Juegan las blancas. ¿Quién tiene la oposición?', options: ['Las negras (no les toca mover)', 'Las blancas'], answer: 0 },
        { type: 'info', fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1', text: 'Regla de oro de los finales de rey y peón: si tu **rey llega a la sexta fila delante de su peón**, ganas siempre (salvo con el peón de torre).\n\nEl rey abre camino; el peón va detrás.' },
        { type: 'play', fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1', goal: 'promote', maxMoves: 12, text: 'Corona el peón contra el motor (máximo 12 jugadas).', hint: 'Usa el rey para empujar al rival fuera del camino del peón.', success: '¡Coronado! Ya sabes ganar finales de rey y peón.' },
      ],
      test: [
        { type: 'quiz', fen: '8/8/4k3/8/4K3/8/8/8 b - - 0 1', text: 'Juegan las negras. ¿Quién tiene la oposición?', options: ['Las blancas', 'Las negras'], answer: 0 },
        { type: 'play', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'promote', maxMoves: 12, text: 'Corona el peón (máximo 12 jugadas).' },
        { type: 'quiz', text: 'En un final de rey y peón, ¿dónde conviene tener el rey?', options: ['Delante de su peón', 'Detrás de su peón', 'Lejos, en una esquina'], answer: 0 },
        { type: 'quiz', text: '¿Cuál es la excepción a la regla del rey en sexta delante de su peón?', options: ['El peón de torre (columnas a y h)', 'El peón de alfil', 'No hay excepciones'], answer: 0 },
        { type: 'quiz', fen: '3k4/8/3K4/3P4/8/8/8/8 b - - 0 1', text: 'Rey en sexta delante de su peón. ¿Ganan las blancas aunque les toque a las negras?', options: ['Sí', 'No'], answer: 0 },
      ],
    },
  ],
};
