#!/usr/bin/env python3
"""Servidor local de CHESSE (solo biblioteca estándar de Python).

    python3 serve.py              # http://localhost:8765 y abre la app
    python3 serve.py --lan        # además accesible desde el móvil en la misma Wi-Fi
    python3 serve.py --no-browser --port 9000

- Envía las cabeceras COOP/COEP para que el Stockfish del navegador use varios hilos.
- Si tienes Stockfish instalado (`sudo apt install stockfish`), lo ofrece a la app
  en /api/* para analizar mucho más rápido con la red neuronal completa.
- Si encuentra Chromium/Chrome, abre la app en su propia ventana (--app).
"""
import argparse
import functools
import http.server
import json
import os
import queue
import shutil
import socket
import subprocess
import threading
import urllib.request
import webbrowser

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "app")


# ---------------------------------------------------------------- motor nativo
class NativeStockfish:
    def __init__(self, path, threads, hash_mb):
        self.path = path
        self.threads = threads
        self.hash = hash_mb
        self.proc = None
        self.lines = queue.Queue()
        self.lock = threading.Lock()        # una búsqueda a la vez
        self.wlock = threading.Lock()       # escrituras a stdin
        self.name = "Stockfish"
        self.multipv = None

    def _send(self, cmd):
        with self.wlock:
            self.proc.stdin.write(cmd + "\n")
            self.proc.stdin.flush()

    def _wait(self, prefix, timeout=None):
        while True:
            line = self.lines.get(timeout=timeout)
            if line.startswith(prefix):
                return line

    def start(self):
        if self.proc and self.proc.poll() is None:
            return
        self.proc = subprocess.Popen([self.path], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL, text=True, bufsize=1)
        threading.Thread(target=self._reader, daemon=True).start()
        self._send("uci")
        while True:
            line = self.lines.get(timeout=10)
            if line.startswith("id name "):
                self.name = line[8:].strip()
            if line == "uciok":
                break
        self._send(f"setoption name Threads value {self.threads}")
        self._send(f"setoption name Hash value {self.hash}")
        self._send("isready")
        self._wait("readyok", 10)

    def _reader(self):
        for line in self.proc.stdout:
            self.lines.put(line.strip())

    def analyse(self, fen, depth=None, movetime=None, multipv=1):
        with self.lock:
            self.start()
            if self.multipv != multipv:
                self._send(f"setoption name MultiPV value {multipv}")
                self.multipv = multipv
            self._send("isready")
            self._wait("readyok", 10)
            self._send("position fen " + fen)
            go = "go"
            if depth:
                go += f" depth {int(depth)}"
            if movetime:
                go += f" movetime {int(movetime)}"
            self._send(go if go != "go" else "go depth 16")
            infos = {}
            while True:
                line = self.lines.get(timeout=300)
                if line.startswith("info ") and " pv " in line:
                    info = parse_info(line)
                    if info:
                        infos[info["multipv"]] = info
                elif line.startswith("bestmove"):
                    bm = line.split()[1]
                    return {"bestmove": None if bm == "(none)" else bm,
                            "lines": [infos[k] for k in sorted(infos)]}

    def stop(self):
        if self.proc and self.proc.poll() is None:
            self._send("stop")


def parse_info(line):
    t = line.split()
    info = {"multipv": 1, "depth": 0, "cp": None, "mate": None, "pv": []}
    i = 1
    while i < len(t):
        k = t[i]
        if k == "depth":
            info["depth"] = int(t[i + 1]); i += 1
        elif k == "multipv":
            info["multipv"] = int(t[i + 1]); i += 1
        elif k == "score":
            if t[i + 1] == "cp":
                info["cp"] = int(t[i + 2])
            else:
                info["mate"] = int(t[i + 2])
            i += 2
            if i + 1 < len(t) and t[i + 1] in ("lowerbound", "upperbound"):
                return None
        elif k == "pv":
            info["pv"] = t[i + 1:]
            break
        i += 1
    return info


def find_stockfish():
    for p in (shutil.which("stockfish"), "/usr/games/stockfish", "/usr/local/bin/stockfish"):
        if p and os.access(p, os.X_OK):
            return p
    return None


# --------------------------------------------------------------------- HTTP
class Handler(http.server.SimpleHTTPRequestHandler):
    engine = None
    engines = []  # [principal, apoyo]: el profesor analiza dos posiciones a la vez
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
        ".json": "application/json",
        ".txt": "text/plain; charset=utf-8",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        # Aislamiento de origen: permite SharedArrayBuffer (Stockfish multihilo)
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/api/engine"):
            e = self.engine
            if not e:
                return self._json(200, {"available": False})
            try:
                with e.lock:
                    e.start()
            except Exception as ex:  # noqa: BLE001
                return self._json(200, {"available": False, "error": str(ex)})
            return self._json(200, {"available": True, "name": e.name, "threads": e.threads, "engines": len(self.engines)})
        return super().do_GET()

    def do_POST(self):
        if not self.engine:
            return self._json(404, {"error": "sin motor nativo"})
        n = int(self.headers.get("Content-Length") or 0)
        data = json.loads(self.rfile.read(n) or b"{}")
        eng = self.engines[int(data.get("slot") or 0) % len(self.engines)] if self.engines else self.engine
        if self.path == "/api/stop":
            eng.stop()
            return self._json(200, {"ok": True})
        if self.path == "/api/analyse":
            try:
                res = eng.analyse(data["fen"], data.get("depth"), data.get("movetime"),
                                          int(data.get("multipv") or 1))
                return self._json(200, res)
            except Exception as ex:  # noqa: BLE001
                return self._json(500, {"error": str(ex)})
        return self._json(404, {"error": "no existe"})

    def log_message(self, fmt, *args):
        pass


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def already_running(port):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/manifest.webmanifest", timeout=1) as r:
            return b"CHESSE" in r.read()
    except OSError:
        return False


def open_app(url):
    """Abre en una ventana propia si hay Chromium/Chrome; si no, en el navegador por defecto."""
    for b in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "brave-browser", "microsoft-edge"):
        exe = shutil.which(b)
        if exe:
            subprocess.Popen([exe, f"--app={url}", "--window-size=1280,860"],
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return
    webbrowser.open(url)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--lan", action="store_true", help="escuchar también en la red local")
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--no-native", action="store_true", help="no usar el Stockfish instalado")
    ap.add_argument("--threads", type=int, default=max(1, min(16, (os.cpu_count() or 2) - 2)))
    a = ap.parse_args()
    url = f"http://localhost:{a.port}/"

    if already_running(a.port):
        print(f"CHESSE ya estaba en marcha en {url}")
        if not a.no_browser:
            open_app(url)
        return

    sf = None if a.no_native else find_stockfish()
    if sf:
        Handler.engine = NativeStockfish(sf, a.threads, 256)
        helper = max(1, a.threads // 2)
        Handler.engines = [Handler.engine, NativeStockfish(sf, helper, 128)]
        print(f"Motor nativo para el análisis: {sf} ({a.threads} hilos + otro de apoyo con {helper})")
    else:
        print("Análisis con el Stockfish del navegador (instala `stockfish` para usar el nativo).")

    host = "0.0.0.0" if a.lan else "127.0.0.1"
    srv = http.server.ThreadingHTTPServer((host, a.port), functools.partial(Handler, directory=APP))
    print(f"CHESSE en {url}")
    if a.lan:
        print(f"Desde el móvil (misma Wi-Fi): http://{lan_ip()}:{a.port}/")
    print("Ctrl+C para parar.")
    if not a.no_browser:
        open_app(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if Handler.engine and Handler.engine.proc:
            Handler.engine.proc.kill()


if __name__ == "__main__":
    main()
