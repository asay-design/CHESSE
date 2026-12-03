// Nombres de las ramas del repertorio: más fáciles de recordar que la notación.
// Clave: jugadas UCI desde el inicio hasta la jugada que abre la rama (incluida).
// Valor: [nombre, idea en pocas palabras]. Cada nombre evoca lo que pasa en esa rama.
export const RAMAS = {
  // ---------------------------------------------------------------- Escocesa (blancas)
  // tras 3.d4: ¿qué hacen las negras con el centro?
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4': ['El centro abierto', 'capturan en d4 y recuperas con el caballo'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 c6d4': ['El caballo kamikaze', '3…Cxd4: cambian caballos y tu dama manda en el centro'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 d7d6': ['La trinchera', '3…d6: se encierran; ganas espacio con d5'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 g8f6': ['El despistado', '3…Cf6: ignoran el centro y te comes e5'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 d7d6 d4d5 c6b8': ['Vuelta a casa', 'el caballo regresa a b8'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 d7d6 d4d5 c6e7': ['Caballo al rincón', 'el caballo se va a e7 y luego a g6'],
  // tras 4.Cxd4: las ocho defensas
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5': ['El francotirador de c5', 'la Clásica: el alfil apunta a tu caballo de d4'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6': ['El caballo al asalto', 'la Schmidt: atacan tu peón de e4'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 d8f6': ['La dama vigía', '4…Df6: la dama ataca d4 desde el principio'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 d8h4': ['La dama pirata', 'la Steinitz: la dama va a por tu peón de e4'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 c6d4': ['El trueque de caballos', '4…Cxd4: tu dama se planta en d4'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8b4': ['El jaque tímido', '4…Ab4+: lo tapas con c3 ganando tiempo'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 d7d6': ['El búnker', '4…d6: sólido y pasivo; tú, espacio y enroque'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g7g6': ['El fianchetto', '4…g6: alfil a g7; tú, enroque largo y ataque'],
  // Clásica
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3': ['El escudo de e3', 'defiendes d4 desarrollando el alfil'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 d4c6': ['La vía tranquila', 'alternativa: cambias en c6 y la partida se calma'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 d8f6': ['La presión doble', 'dama y alfil contra d4: lo sostienes con c3'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 c5b6': ['El salto a f5', 'el alfil se retira y tu caballo salta a f5'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 d8f6 c2c3 g8e7': ['El caballo discreto', '6…Cge7: desarrollo tranquilo; Ac4 y enroque'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 d8f6 c2c3 f6g6': ['La cazadora de g2', '6…Dg6: la dama ataca g2; Df3 lo cubre todo'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 d8f6 c2c3 g8e7 f1c4 e8g8': ['Los dos enroques', 'enrocan los dos; luego Cc2 y el plan f4-f5'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 d8f6 c2c3 g8e7 f1c4 c6e5': ['El caballo molesto', '7…Ce5 ataca tu alfil: retíralo a e2'],
  // Schmidt y Mieses
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6': ['Los peones rotos', '5…bxc6: e5 y sus peones del flanco de dama sufren'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 d7c6': ['Adiós a las damas', '5…dxc6: cambias damas y su rey se queda en el centro'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6 e4e5 d8e7': ['La clavada de e7', '6…De7: la Mieses; De2 y c4'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6 e4e5 f6d5': ['El caballo sin miedo', '6…Cd5 sin clavada: c4 lo echa'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6 e4e5 d8e7 d1e2 f6d5 c2c4 c8a6': ['El alfil de a6', '8…Aa6 clava c4: lo defiendes con b3'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6 e4e5 d8e7 d1e2 f6d5 c2c4 d5b6': ['La retirada a b6', '8…Cb6: Cd2 y tu espacio manda'],
  // la dama en d4
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 c6d4 d1d4 g8f6': ['Caballo contra la dama', '5…Cf6: e5 echa al caballo'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 c6d4 d1d4 d8f6': ['Duelo de damas', '5…Df6: e5 ataca a su dama con tiempo'],
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 c6d4 d1d4 g8e7': ['El caballo escondido', '5…Ce7: Cc3 y desarrollo rápido'],

  // ---------------------------------------------------------------- Caro-Kann (negras)
  // tras 1.e4 c6: ¿cómo empiezan las blancas?
  'e2e4 c7c6 d2d4': ['El gran centro', '2.d4: el camino principal'],
  'e2e4 c7c6 c2c4': ['La Panov exprés', '2.c4: suele acabar en el peón aislado'],
  'e2e4 c7c6 b1c3': ['Los dos caballos', '2.Cc3 y 3.Cf3: clavas con …Ag4'],
  'e2e4 c7c6 d2d3': ['El indio tranquilo', '2.d3: ocupas el centro con …d5 y …e5'],
  'e2e4 c7c6 g1f3': ['Caballo por delante', '2.Cf3: suele acabar en el avance'],
  // tras 2.d4 d5: los cinco sistemas
  'e2e4 c7c6 d2d4 d7d5 e4e5': ['La muralla', 'el Avance: 3.e5 cierra el centro; Af5, e6 y c5'],
  'e2e4 c7c6 d2d4 d7d5 b1c3': ['La Clásica', '3.Cc3: …dxe4 y el alfil a f5'],
  'e2e4 c7c6 d2d4 d7d5 b1d2': ['La Clásica por d2', '3.Cd2: lleva a lo mismo que 3.Cc3'],
  'e2e4 c7c6 d2d4 d7d5 e4d5': ['El espejo', 'el Cambio: estructura simétrica'],
  'e2e4 c7c6 d2d4 d7d5 f2f3': ['La Fantasía', '3.f3: …e6 y …Ab4'],
  // Avance
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3': ['El avance tranquilo', '4.Cf3: e6, c5 y presión sobre d4'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 c1e3': ['El alfil madrugador', '4.Ae3: …Cd7 y …Ce7'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 f1d3': ['El trueque de alfiles', '4.Ad3: cambias y juegas …c5'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 b1c3': ['La caza del alfil', '4.Cc3 y g4: alfil a g6 y contraataque con …c5'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 h2h4': ['El peón h al ataque', '4.h4: …h5 frena el peón'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 c2c4': ['El golpe en c4', '4.c4: sostén d5 con …e6 y …Ce7'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5 e1g1': ['Enroque y a pelear', '6.0-0: …Cc6 y presión sobre d4'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5 c1e3': ['El sistema Short', '6.Ae3: …Cd7 y …Ce7'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 h2h4 h7h5 c2c4': ['Los dos flancos', '5.c4 tras h4: …e6 y …Ce7'],
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 h2h4 h7h5 f1d3': ['El cambio con h4', '5.Ad3: cambias y …Da5+ para cambiar damas'],
  // Clásica
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3': ['La persecución', '5.Cg3: el alfil se retira a g6'],
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4c5': ['El caballo a c5', '5.Cc5: …b6 lo echa'],
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 f1d3': ['El regalo de d4', '5.Ad3?: te comes d4 con la dama'],
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 h2h4': ['La marcha del peón h', '6.h4: …h6 y, si h5, alfil a h7'],
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 g1f3': ['El desarrollo normal', '6.Cf3: …Cd7 y cambio de alfiles'],
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 g1e2': ['El caballo por e2', '6.C1e2: …Cf6 y …e6'],
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 f1c4': ['El alfil a c4', '6.Ac4: …e6, …Cf6 y …Ad6'],
  // Cambio y Panov
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3': ['El espejo clásico', '4.Ad3: …Cc6, …Cf6 y …Ag4'],
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 g1f3': ['El espejo con caballo', '4.Cf3: …Cc6 y …Ag4'],
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 c2c4': ['La Panov', '4.c4: atacan d5; acabarán con un peón aislado'],
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 c2c3 g8f6 c1f4': ['El alfil a f4', '6.Af4: …Ag4 y, si Db3, …Dd7'],
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 c2c3 g8f6 g1f3': ['El caballo a f3', '6.Cf3: …Ag4 y ataque de minorías'],
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 c2c4 g8f6 b1c3 e7e6 g1f3': ['El peón aislado', '6.Cf3: bloquéalo en d5 y cambia piezas'],
  'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 c2c4 g8f6 b1c3 e7e6 c1g5': ['La clavada de g5', '6.Ag5: …Ae7 rompe la clavada'],
  // otros sistemas
  'e2e4 c7c6 b1c3 d7d5 g1f3': ['Los dos caballos puros', '3.Cf3: …Ag4, …Axf3 y …e6'],
  'e2e4 c7c6 b1c3 d7d5 d2d4': ['Vuelta a la Clásica', '3.d4: transposición a 3.Cc3'],
  'e2e4 c7c6 b1c3 d7d5 g1f3 c8g4 h2h3 g4f3 d1f3 e7e6 d2d3': ['El juego lento', '6.d3: …Cf6 y desarrollo'],
  'e2e4 c7c6 b1c3 d7d5 g1f3 c8g4 h2h3 g4f3 d1f3 e7e6 d2d4': ['El centro con d4', '6.d4: …Cf6 y …Ad6'],
};
