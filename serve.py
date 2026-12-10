#!/usr/bin/env python3
"""Servidor local de CHESSE (solo biblioteca estándar de Python).

    python3 serve.py              # http://localhost:8765 y abre la app
    python3 serve.py --lan        # además accesible desde el móvil en la misma Wi-Fi
    python3 serve.py --no-browser --port 9000
    python3 serve.py --claude     # además, partida contra Claude (Claude Code) en este ordenador

- Envía las cabeceras COOP/COEP para que el Stockfish del navegador use varios hilos.
- Si tienes Stockfish instalado (`sudo apt install stockfish`), lo ofrece a la app
  en /api/* para analizar mucho más rápido con la red neuronal completa.
- Si encuentra Chromium/Chrome, abre la app en su propia ventana (--app).
- Con --claude, hace de puente entre la app y una conversación de Claude Code
  (tools/claude_bridge.py): solo desde este ordenador, con credenciales aleatorias
  que cambian en cada arranque. No llama a ninguna API ni guarda claves.
"""
import argparse
import functools
import http.server
import json
import os
import queue
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
from collections import deque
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



# ------------------------------------------------------------ puente con Claude
TOKEN_FILE = os.path.join(os.path.expanduser("~"), ".config", "chesse", "claude-token")
MAX_BODY = 8192          # bytes por mensaje del puente
APP_EVENTS = {"game-start", "your-turn", "question", "undo", "game-over", "reply", "engine-moved", "hello"}
CLAUDE_CMDS = {"say", "arrows", "marks", "clear", "move", "insight", "state"}


class ClaudeRelay:
    """Dos colas en memoria entre la app y Claude. No interpreta nada: la app valida
    cada orden (casillas, colores, jugadas legales) antes de usarla."""

    def __init__(self, port):
        self.cv = threading.Condition()
        self.to_claude = deque(maxlen=50)
        self.to_app = deque(maxlen=50)
        self.replies = {}
        self.state = None
        self.claude_seen = 0.0     # última vez que Claude preguntó por eventos
        self.app_seen = 0.0
        self.app_cookie = secrets.token_urlsafe(32)
        self.claude_token = secrets.token_urlsafe(32)
        self.port = port

    def write_token(self):
        d = os.path.dirname(TOKEN_FILE)
        os.makedirs(d, mode=0o700, exist_ok=True)
        fd = os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as f:
            json.dump({"port": self.port, "token": self.claude_token}, f)
        os.chmod(TOKEN_FILE, 0o600)

    def remove_token(self):
        try:
            with open(TOKEN_FILE) as f:
                if json.load(f).get("token") == self.claude_token:
                    os.remove(TOKEN_FILE)
        except (OSError, ValueError):
            pass

    # --- lado de la app
    def app_event(self, ev):
        with self.cv:
            if ev.get("state"):
                self.state = ev["state"]
            if ev["type"] == "reply":
                if len(self.replies) > 50:
                    self.replies.clear()
                self.replies[str(ev.get("id"))] = ev
            else:
                if ev["type"] == "game-start":   # partida nueva: fuera lo pendiente de la anterior
                    self.to_claude.clear()
                    self.to_app.clear()
                self.to_claude.append(ev)
            self.cv.notify_all()

    def app_wait(self, timeout):
        with self.cv:
            self.app_seen = time.time()
            self.cv.wait_for(lambda: self.to_app, timeout)
            out = list(self.to_app)
            self.to_app.clear()
            return out

    # --- lado de Claude
    def claude_wait(self, timeout):
        with self.cv:
            self.claude_seen = time.time()
            self.cv.wait_for(lambda: self.to_claude, timeout)
            out = list(self.to_claude)
            self.to_claude.clear()
            self.claude_seen = time.time()
            return out

    def claude_cmd(self, cmd, timeout):
        cid = secrets.token_hex(6)
        with self.cv:
            self.claude_seen = time.time()
            self.to_app.append({**cmd, "id": cid})
            self.cv.notify_all()
            if not self.cv.wait_for(lambda: cid in self.replies, timeout):
                return {"ok": False, "error": "la app no ha contestado: ¿está abierta la partida contra Claude?"}
            return self.replies.pop(cid)

    def status(self):
        now = time.time()
        return {"enabled": True,
                "claudeListening": bool(self.claude_seen) and now - self.claude_seen < 600,
                "claudeIdle": round(now - self.claude_seen) if self.claude_seen else None}

# --------------------------------------------------------------------- HTTP
class Handler(http.server.SimpleHTTPRequestHandler):
    engine = None
    engines = []  # [principal, apoyo]: el profesor analiza dos posiciones a la vez
    relay = None  # ClaudeRelay con --claude
    hosts = set()  # cabeceras Host aceptadas en /api/* (contra el DNS rebinding)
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

    def _json(self, code, obj, cookie=None):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    # --- comprobaciones comunes de /api/*
    def _api_ok(self):
        """Host conocido (no otro dominio que apunte a 127.0.0.1) y, si el navegador
        dice de dónde viene la petición, que sea de esta misma app."""
        host = (self.headers.get("Host") or "").lower()
        if host not in self.hosts:
            return False
        origin = self.headers.get("Origin")
        if origin and origin.lower() != "http://" + host:
            return False
        site = self.headers.get("Sec-Fetch-Site")
        if site and site not in ("same-origin", "none"):
            return False
        return True

    def _loopback(self):
        return self.client_address[0] in ("127.0.0.1", "::1", "::ffff:127.0.0.1")

    def _cookie(self):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "chesse_claude":
                return v
        return None

    def _is_app(self):
        return self.relay and secrets.compare_digest(self._cookie() or "", self.relay.app_cookie)

    def _is_claude(self):
        auth = self.headers.get("Authorization") or ""
        return self.relay and auth.startswith("Bearer ") and secrets.compare_digest(auth[7:], self.relay.claude_token)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            return None
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return None
        return data if isinstance(data, dict) else None

    def _query(self):
        return urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)

    def do_GET(self):
        if self.path.startswith("/api/"):
            if not self._api_ok():
                return self._json(403, {"error": "origen no permitido"})
            if self.path.startswith("/api/claude/"):
                return self._claude_get()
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
        if not self._api_ok():
            return self._json(403, {"error": "origen no permitido"})
        if self.path.startswith("/api/claude/"):
            return self._claude_post()
        if not self.engine:
            return self._json(404, {"error": "sin motor nativo"})
        data = self._body()
        if data is None:
            return self._json(400, {"error": "petición no válida"})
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

    # --- puente con Claude
    def _claude_gate(self):
        if not self.relay or not self._loopback():
            self._json(404, {"error": "no existe"})
            return False
        return True

    def _claude_get(self):
        if not self.relay and self.path.startswith("/api/claude/status"):
            return self._json(200, {"enabled": False})  # sin --claude: la app oculta la opción, sin errores en la consola
        if not self._claude_gate():
            return None
        r = self.relay
        path = urllib.parse.urlsplit(self.path).path
        q = self._query()
        if path == "/api/claude/status":
            # la cookie solo viaja en peticiones de esta misma app (SameSite=Strict, HttpOnly)
            cookie = f"chesse_claude={r.app_cookie}; Path=/api/claude/; HttpOnly; SameSite=Strict"
            return self._json(200, r.status(), cookie=cookie)
        if path == "/api/claude/commands":
            if not self._is_app():
                return self._json(401, {"error": "sin permiso"})
            return self._json(200, {"commands": r.app_wait(25), **r.status()})
        if path == "/api/claude/wait":
            if not self._is_claude():
                return self._json(401, {"error": "sin permiso"})
            t = min(570, max(1, int((q.get("timeout") or ["540"])[0])))
            return self._json(200, {"events": r.claude_wait(t)})
        if path == "/api/claude/state":
            if not self._is_claude():
                return self._json(401, {"error": "sin permiso"})
            return self._json(200, {"state": r.state})
        return self._json(404, {"error": "no existe"})

    def _claude_post(self):
        if not self._claude_gate():
            return None
        r = self.relay
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            return self._json(413, {"error": "mensaje demasiado largo"})
        data = self._body()
        if data is None or not isinstance(data.get("type"), str):
            return self._json(400, {"error": "petición no válida"})
        if self.path == "/api/claude/event":
            if not self._is_app():
                return self._json(401, {"error": "sin permiso"})
            if data["type"] not in APP_EVENTS:
                return self._json(400, {"error": "tipo de evento no permitido"})
            data["from"] = "app-user" if data["type"] == "question" else "app"
            r.app_event(data)
            return self._json(200, {"ok": True, **r.status()})
        if self.path == "/api/claude/cmd":
            if not self._is_claude():
                return self._json(401, {"error": "sin permiso"})
            if data["type"] not in CLAUDE_CMDS:
                return self._json(400, {"error": "orden no permitida"})
            if data["type"] == "state":
                return self._json(200, {"ok": True, "data": r.state})
            return self._json(200, r.claude_cmd(data, 60 if data["type"] == "insight" else 15))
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
    ap.add_argument("--claude", action="store_true", help="partida contra Claude (Claude Code) en este ordenador")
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
    Handler.hosts = {f"{h}:{a.port}" for h in ("localhost", "127.0.0.1", "[::1]")}
    if a.lan:
        Handler.hosts.add(f"{lan_ip()}:{a.port}")
    if a.claude:
        Handler.relay = ClaudeRelay(a.port)
        Handler.relay.write_token()
    srv = http.server.ThreadingHTTPServer((host, a.port), functools.partial(Handler, directory=APP))
    srv.daemon_threads = True
    print(f"CHESSE en {url}")
    if a.lan:
        print(f"Desde el móvil (misma Wi-Fi): http://{lan_ip()}:{a.port}/")
    if a.claude:
        print("Partida contra Claude activada (solo desde este ordenador). En Claude Code, escribe /partida.")
    print("Ctrl+C para parar.")
    if not a.no_browser:
        open_app(url)
    # con SIGTERM (kill, cerrar la terminal) también se borra el token al salir
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if Handler.relay:
            Handler.relay.remove_token()
        for e in Handler.engines or [Handler.engine]:
            if e and e.proc:
                e.proc.kill()


if __name__ == "__main__":
    main()
