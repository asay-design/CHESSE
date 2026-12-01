// Envoltorio UCI sobre Stockfish WASM (Web Worker). Serializa los trabajos
// y permite cancelar los pendientes.

const ENGINE_PATH = 'vendor/stockfish/stockfish-19-lite-single.js';

export class Engine {
  constructor() {
    this.worker = new Worker(ENGINE_PATH);
    this.listeners = new Set();
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';
      for (const fn of [...this.listeners]) fn(line);
    };
    this.queue = Promise.resolve();
    this.current = null;
    this.options = {};
    this.ready = this._init();
  }

  send(cmd) { this.worker.postMessage(cmd); }

  waitFor(pred) {
    return new Promise((resolve) => {
      const fn = (l) => { if (pred(l)) { this.listeners.delete(fn); resolve(l); } };
      this.listeners.add(fn);
    });
  }

  async sync() { this.send('isready'); await this.waitFor((l) => l === 'readyok'); }

  async _init() {
    this.send('uci');
    await this.waitFor((l) => l === 'uciok');
    this.send('setoption name Hash value 32');
    await this.sync();
  }

  _setOption(name, value) {
    if (this.options[name] === value) return;
    this.options[name] = value;
    this.send(`setoption name ${name} value ${value}`);
  }

  /** Crea un token de cancelación. */
  token() { return { cancelled: false }; }

  cancel(tok) {
    if (!tok) return;
    tok.cancelled = true;
    if (this.current === tok) this.send('stop');
  }

  /**
   * Analiza una posición. Devuelve { bestmove, lines:[{pv:[uci], cp, mate, depth}] }
   * con puntuaciones desde el punto de vista del bando que mueve.
   * opts: depth, movetime, nodes, multipv, options{}, onInfo(lines), token
   */
  analyse(fen, opts = {}) {
    const job = async () => {
      await this.ready;
      const tok = opts.token || this.token();
      if (tok.cancelled) return null;
      this.current = tok;
      const o = { MultiPV: opts.multipv || 1, UCI_LimitStrength: 'false', ...(opts.options || {}) };
      for (const [k, v] of Object.entries(o)) this._setOption(k, v);
      await this.sync();
      if (tok.cancelled) { this.current = null; return null; }
      const lines = [];
      const onLine = (l) => {
        if (!l.startsWith('info ') || !l.includes(' pv ')) return;
        const info = parseInfo(l);
        if (!info) return;
        lines[info.multipv - 1] = info;
        if (opts.onInfo) opts.onInfo(lines.filter(Boolean));
      };
      this.listeners.add(onLine);
      this.send('position fen ' + fen);
      let go = 'go';
      if (opts.depth) go += ' depth ' + opts.depth;
      if (opts.movetime) go += ' movetime ' + opts.movetime;
      if (opts.nodes) go += ' nodes ' + opts.nodes;
      if (go === 'go') go += ' depth 12';
      this.send(go);
      const best = await this.waitFor((l) => l.startsWith('bestmove'));
      this.listeners.delete(onLine);
      this.current = null;
      const bm = best.split(' ')[1];
      return { bestmove: bm === '(none)' ? null : bm, lines: lines.filter(Boolean), cancelled: tok.cancelled };
    };
    const p = this.queue.then(job);
    this.queue = p.catch(() => {});
    return p;
  }

  newGame() {
    const p = this.queue.then(async () => { await this.ready; this.send('ucinewgame'); await this.sync(); });
    this.queue = p.catch(() => {});
    return p;
  }

  terminate() { this.worker.terminate(); this.listeners.clear(); }
}

function parseInfo(line) {
  const t = line.split(' ');
  const info = { multipv: 1, depth: 0, cp: null, mate: null, pv: [] };
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'depth': info.depth = +t[++i]; break;
      case 'multipv': info.multipv = +t[++i]; break;
      case 'score':
        if (t[i + 1] === 'cp') info.cp = +t[i + 2];
        else if (t[i + 1] === 'mate') info.mate = +t[i + 2];
        i += 2;
        if (t[i + 1] === 'lowerbound' || t[i + 1] === 'upperbound') return null;
        break;
      case 'pv': info.pv = t.slice(i + 1); i = t.length; break;
    }
  }
  return info;
}

let shared = null;
/** Motor compartido para análisis (se crea bajo demanda). */
export function analysisEngine() {
  if (!shared) shared = new Engine();
  return shared;
}
