// Motores UCI:
//  - Engine: Stockfish 19 WASM en un Web Worker. Multihilo si la página está
//    aislada (cabeceras COOP/COEP de serve.py o del service worker); si no, un hilo.
//  - NativeEngine: Stockfish instalado en el ordenador, a través de serve.py
//    (/api/*). Solo se usa para analizar; el bot siempre usa el WASM.
// Ambos tienen la misma interfaz: analyse(fen, opts), token(), cancel(tok), newGame().

const SINGLE = 'vendor/stockfish/stockfish-19-lite-single.js';
const MULTI = 'vendor/stockfish/stockfish-19-lite.js';

export const canThread = () => self.crossOriginIsolated === true && typeof SharedArrayBuffer !== 'undefined';
export const cores = () => Math.max(1, navigator.hardwareConcurrency || 2);

export class Engine {
  /** threads: hilos deseados (solo si el multihilo está disponible). */
  constructor({ threads = 1, hash = 32 } = {}) {
    this.threaded = threads > 1 && canThread();
    this.threads = this.threaded ? threads : 1;
    this.worker = new Worker(this.threaded ? MULTI : SINGLE);
    this.listeners = new Set();
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';
      for (const fn of [...this.listeners]) fn(line);
    };
    this.queue = Promise.resolve();
    this.current = null;
    this.options = {};
    this.kind = 'wasm';
    this.label = `Stockfish 19 lite (navegador, ${this.threads} ${this.threads === 1 ? 'hilo' : 'hilos'})`;
    this.ready = this._init(hash);
  }

  send(cmd) { this.worker.postMessage(cmd); }

  waitFor(pred) {
    return new Promise((resolve) => {
      const fn = (l) => { if (pred(l)) { this.listeners.delete(fn); resolve(l); } };
      this.listeners.add(fn);
    });
  }

  async sync() { this.send('isready'); await this.waitFor((l) => l === 'readyok'); }

  async _init(hash) {
    this.send('uci');
    await this.waitFor((l) => l === 'uciok');
    this.send(`setoption name Hash value ${hash}`);
    if (this.threads > 1) this.send(`setoption name Threads value ${this.threads}`);
    await this.sync();
  }

  _setOption(name, value) {
    if (this.options[name] === value) return;
    this.options[name] = value;
    this.send(`setoption name ${name} value ${value}`);
  }

  token() { return { cancelled: false }; }

  cancel(tok) {
    if (!tok) return;
    tok.cancelled = true;
    if (this.current === tok) this.send('stop');
  }

  /**
   * Devuelve { bestmove, lines:[{pv:[uci], cp, mate, depth}] } con la puntuación
   * desde el punto de vista del bando que mueve.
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
      this.send(goCommand(opts));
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

function goCommand(opts) {
  let go = 'go';
  if (opts.depth) go += ' depth ' + opts.depth;
  if (opts.movetime) go += ' movetime ' + opts.movetime;
  if (opts.nodes) go += ' nodes ' + opts.nodes;
  return go === 'go' ? 'go depth 12' : go;
}

export function parseInfo(line) {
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

// ---------------------------------------------------------------------------
// Stockfish nativo a través de serve.py

export class NativeEngine {
  constructor(meta, slot = 0) {
    this.kind = 'native';
    this.slot = slot; // serve.py tiene un motor principal (0) y otro de apoyo (1)
    this.label = `${meta.name} (nativo, ${slot ? 'apoyo' : meta.threads + ' hilos'})`;
    this.queue = Promise.resolve();
    this.current = null;
  }

  token() { return { cancelled: false }; }

  cancel(tok) {
    if (!tok) return;
    tok.cancelled = true;
    if (this.current === tok) fetch('/api/stop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: this.slot }) }).catch(() => {});
  }

  newGame() { return Promise.resolve(); }
  terminate() {}

  analyse(fen, opts = {}) {
    const job = async () => {
      const tok = opts.token || this.token();
      if (tok.cancelled) return null;
      this.current = tok;
      try {
        // Con onInfo hacemos una pasada rápida primero para dar respuesta inmediata
        if (opts.onInfo && (opts.depth || 0) > 10) {
          const quick = await this._call(fen, { ...opts, depth: 10, movetime: undefined });
          if (tok.cancelled) return null;
          opts.onInfo(quick.lines);
        }
        const res = await this._call(fen, opts);
        if (opts.onInfo && !tok.cancelled) opts.onInfo(res.lines);
        return { ...res, cancelled: tok.cancelled };
      } finally {
        this.current = null;
      }
    };
    const p = this.queue.then(job);
    this.queue = p.catch(() => {});
    return p;
  }

  async _call(fen, opts) {
    const r = await fetch('/api/analyse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fen, depth: opts.depth, movetime: opts.movetime, multipv: opts.multipv || 1, slot: this.slot }),
    });
    if (!r.ok) throw new Error('Motor nativo: ' + r.status);
    return r.json();
  }
}

async function nativeInfo() {
  if (localStorage.getItem('chesse:engine') === 'wasm') return null;
  try {
    const r = await fetch('/api/engine', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j.available ? j : null;
  } catch { return null; }
}

let shared = null;
/** Motor para analizar: nativo si serve.py lo ofrece; si no, WASM con todos los hilos posibles. */
export function analysisEngine() {
  if (!shared) {
    shared = nativeInfo().then((meta) => {
      if (meta) return new NativeEngine(meta);
      const t = Math.min(16, Math.max(1, cores() - 1));
      return new Engine({ threads: t, hash: t > 2 ? 128 : 32 });
    });
  }
  return shared;
}

let helper = null;
/**
 * Segundo motor para trabajar en paralelo con el de análisis (el profesor de la
 * partida analiza la posición de antes y la de después a la vez). Nativo si
 * serve.py tiene motor de apoyo; si no, un Stockfish del navegador con pocos hilos.
 * En equipos con pocos núcleos devuelve el mismo motor de análisis.
 */
export function helperEngine() {
  if (!helper) {
    helper = (async () => {
      const meta = await nativeInfo();
      if (meta) return meta.engines >= 2 ? new NativeEngine(meta, 1) : analysisEngine();
      if (cores() < 4) return analysisEngine();
      const t = Math.max(1, Math.min(4, Math.floor((cores() - 1) / 3)));
      return new Engine({ threads: t, hash: 64 });
    })();
  }
  return helper;
}

/** Olvida el motor de análisis (al cambiar el ajuste). */
export async function resetAnalysisEngine() {
  const s = shared ? await shared : null;
  const hh = helper ? await helper : null;
  if (s) s.terminate();
  if (hh && hh !== s) hh.terminate();
  shared = null;
  helper = null;
}
