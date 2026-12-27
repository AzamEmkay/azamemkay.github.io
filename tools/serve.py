#!/usr/bin/env python3
"""Local preview server for the portfolio.

Run:   python tools/serve.py          then open http://localhost:8000

Works like `python -m http.server`, plus two extras for admin.html: uploaded
images are saved into assets/work/, and changes can be written straight to
data/projects.json (the previous version is kept in tools/). Listens on this
computer only.
"""
import base64
import hashlib
import json
import re
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "work"
DATA = ROOT / "data" / "projects.json"
BACKUP = ROOT / "tools" / "projects.backup.json"
LOCK = threading.Lock()
DATA_URI = re.compile(r"^data:image/(jpeg|png|gif|webp);base64,(.+)$", re.S)
EXT = {"jpeg": "jpg", "png": "png", "gif": "gif", "webp": "webp"}
MAX_BYTES = 30 * 1024 * 1024


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Like GitHub Pages: /packages serves packages.html.
        found = Path(super().translate_path(path))
        page = found.with_name(found.name + ".html")
        if not found.exists() and page.is_file() and not path.split("?")[0].endswith("/"):
            return str(page)
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        # Show the site's own 404 page, as GitHub Pages does.
        page = ROOT / "404.html"
        if code != 404 or self.command not in ("GET", "HEAD") or not page.is_file():
            return super().send_error(code, message, explain)
        body = page.read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(body)

    def do_POST(self):
        port = self.server.server_address[1]
        local = {f"localhost:{port}", f"127.0.0.1:{port}"}
        # The custom header and Host check stop other websites from writing files.
        if self.path not in ("/api/upload", "/api/save"):
            return self.send_error(404)
        if self.headers.get("Host") not in local or self.headers.get("X-Admin") != "1":
            return self.send_error(403)
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= MAX_BYTES:
                return self.send_error(413)
            body = json.loads(self.rfile.read(length))
            if self.path == "/api/save":
                return self.save_data(body)
            match = DATA_URI.match(body["dataUrl"])
            blob = base64.b64decode(match.group(2), validate=True)
            name = re.sub(r"[^A-Za-z0-9_-]+", "-", str(body.get("name") or "upload"))[:60]
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.send_error(400)

        OUT.mkdir(parents=True, exist_ok=True)
        path = OUT / f"{name}-{hashlib.sha1(blob).hexdigest()[:8]}.{EXT[match.group(1)]}"
        path.write_bytes(blob)

        self.send_json({"path": path.relative_to(ROOT).as_posix()})

    def save_data(self, body):
        text, base = body["text"], body["base"]
        data = json.loads(text)
        if not isinstance(data["projects"], list) or not isinstance(data["site"], dict):
            raise ValueError("not portfolio data")
        with LOCK:
            old = DATA.read_bytes()
            # Refuse if the file changed since admin loaded it (git pull, another tab).
            if old.decode("utf-8-sig") != base:
                return self.send_error(409)
            BACKUP.write_bytes(old)
            temp = DATA.with_suffix(".tmp")
            temp.write_bytes(text.encode("utf-8"))
            temp.replace(DATA)
        self.send_json({"ok": True})

    def send_json(self, value):
        reply = json.dumps(value).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(reply)))
        self.end_headers()
        self.wfile.write(reply)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    print(f"Serving {ROOT} at http://localhost:{port}  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
