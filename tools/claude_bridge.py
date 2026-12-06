#!/usr/bin/env python3
"""Puente entre Claude Code y una partida de CHESSE (solo biblioteca estándar).

Necesita la app servida con `python3 serve.py --claude`. Lee el token de
~/.config/chesse/claude-token (lo crea serve.py al arrancar, con permisos 600) y
nunca lo imprime. Todas las órdenes escriben JSON.

    wait [segundos]          espera jugadas o preguntas del usuario (máx. 570 s)
    state                    posición actual: FEN, jugadas en SAN, a quién le toca
    insight                  análisis de la app: motor, planes, debilidades, plan del rival
    analyse [prof] [multipv] Stockfish nativo de serve.py sobre la posición actual (UCI)
    say "texto" | say -      mensaje en el panel de Claude (con - lo lee de stdin)
    arrows e2e4:good g8f6:bad    flechas (good, bad, plan, info); sin argumentos, las borra
    marks d5:bad e4:good     casillas marcadas (good, bad, hint); sin argumentos, las borra
    clear                    borra flechas y marcas
    move e7e5 ["texto"]      juega tu jugada (UCI o SAN), con un mensaje opcional
"""
import json
import os
import sys
import urllib.error
import urllib.request

TOKEN_FILE = os.path.join(os.path.expanduser("~"), ".config", "chesse", "claude-token")


def creds():
    try:
        with open(TOKEN_FILE) as f:
            d = json.load(f)
        return int(d["port"]), d["token"]
    except (OSError, ValueError, KeyError):
        sys.exit(json.dumps({"ok": False, "error": "CHESSE no está en marcha con --claude (python3 serve.py --claude)"}, ensure_ascii=False))


def call(method, path, body=None, timeout=30):
    port, token = creds()
    req = urllib.request.Request(f"http://127.0.0.1:{port}{path}", method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            return {"ok": False, "status": e.code, **json.loads(e.read())}
        except ValueError:
            return {"ok": False, "status": e.code}
    except OSError as e:
        return {"ok": False, "error": f"sin conexión con serve.py: {e}"}


def pairs(args, default):
    out = []
    for a in args:
        k, _, v = a.partition(":")
        out.append((k, v or default))
    return out


def text_arg(args):
    if args == ["-"]:
        return sys.stdin.read().strip()
    return " ".join(args).strip()


def main(argv):
    if not argv or argv[0] in ("-h", "--help", "help"):
        print(__doc__)
        return
    cmd, args = argv[0], argv[1:]
    if cmd == "wait":
        t = int(args[0]) if args else 540
        res = call("GET", f"/api/claude/wait?timeout={t}", timeout=t + 30)
    elif cmd == "state":
        res = call("POST", "/api/claude/cmd", {"type": "state"})
    elif cmd == "insight":
        res = call("POST", "/api/claude/cmd", {"type": "insight"}, timeout=90)
    elif cmd == "analyse":
        st = call("POST", "/api/claude/cmd", {"type": "state"}).get("data") or {}
        if not st.get("fen"):
            res = {"ok": False, "error": "no hay partida en curso"}
        else:
            depth = int(args[0]) if args else 16
            mpv = int(args[1]) if len(args) > 1 else 3
            res = call("POST", "/api/analyse", {"fen": st["fen"], "depth": depth, "multipv": mpv}, timeout=120)
            res["fen"] = st["fen"]
    elif cmd == "say":
        res = call("POST", "/api/claude/cmd", {"type": "say", "text": text_arg(args)})
    elif cmd == "arrows":
        res = call("POST", "/api/claude/cmd", {"type": "arrows", "arrows": [
            {"from": k[:2], "to": k[2:4], "color": v} for k, v in pairs(args, "good")]})
    elif cmd == "marks":
        res = call("POST", "/api/claude/cmd", {"type": "marks", "marks": dict(pairs(args, "hint"))})
    elif cmd == "clear":
        res = call("POST", "/api/claude/cmd", {"type": "clear"})
    elif cmd == "move":
        if not args:
            sys.exit(json.dumps({"ok": False, "error": "falta la jugada"}))
        res = call("POST", "/api/claude/cmd", {"type": "move", "move": args[0], "text": text_arg(args[1:])})
    else:
        res = {"ok": False, "error": f"orden desconocida: {cmd}"}
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(sys.argv[1:])
