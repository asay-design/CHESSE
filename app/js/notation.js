// Notación: española (C A T D R), figurines o inglesa, según ajustes.
const ES = { N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' };
const FIG = { N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔' };

export function san(s) {
  if (!s) return '';
  const mode = localStorage.getItem('chesse:notation') || 'es';
  if (mode === 'en') return s;
  const map = mode === 'fig' ? FIG : ES;
  return s.replace(/^[NBRQK]/, (c) => map[c]).replace(/=([NBRQ])/, (_, c) => '=' + map[c]);
}

/** Línea con números de jugada en la notación elegida. */
export function line(fen, sans) {
  const parts = fen.split(' ');
  let turn = parts[1];
  let num = +parts[5] || 1;
  const out = [];
  sans.forEach((s, i) => {
    if (turn === 'w') out.push(num + '. ' + san(s));
    else out.push(i === 0 ? num + '... ' + san(s) : san(s));
    if (turn === 'b') num++;
    turn = turn === 'w' ? 'b' : 'w';
  });
  return out.join(' ');
}
