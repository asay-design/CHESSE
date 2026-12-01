#!/usr/bin/env python3
"""Servidor local de CHESSE (solo usa la biblioteca estándar de Python).

    python3 serve.py            # http://localhost:8765 y abre el navegador
    python3 serve.py --lan      # además accesible desde el móvil en la misma Wi-Fi
    python3 serve.py --port 9000 --no-browser
"""
import argparse
import functools
import http.server
import os
import socket
import webbrowser

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "app")


class Handler(http.server.SimpleHTTPRequestHandler):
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
        # El service worker gestiona la caché; el servidor no.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--lan", action="store_true", help="escuchar también en la red local")
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    host = "0.0.0.0" if a.lan else "127.0.0.1"
    handler = functools.partial(Handler, directory=APP)
    srv = http.server.ThreadingHTTPServer((host, a.port), handler)
    url = f"http://localhost:{a.port}/"
    print(f"CHESSE en {url}")
    if a.lan:
        print(f"Desde el móvil (misma Wi-Fi): http://{lan_ip()}:{a.port}/")
    print("Ctrl+C para parar.")
    if not a.no_browser:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
