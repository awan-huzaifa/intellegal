"""Vercel Python function: POST /api/process  {"upload_id": "<uuid>"}

Processes one uploaded journal: download PDF, parse, match, save. Called by the Journals
page right after an upload, and by its Retry button. The caller must be signed in: the
request carries the user's Supabase access token, which is verified here before anything
runs. The work itself uses the service role key (server-side env var).

Not served by `npm run dev`; locally the api/worker.py process handles uploads instead.
"""
import json
import re
import sys
import traceback
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))  # web/, for trademark_engine

from trademark_engine.db import get_supabase  # noqa: E402
from trademark_engine.jobs import claim, run  # noqa: E402

UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)


class handler(BaseHTTPRequestHandler):
    def _send(self, status: int, body: dict):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self._send(405, {"error": "Use POST"})

    def do_POST(self):
        try:
            sb = get_supabase()
        except Exception as e:
            return self._send(500, {"error": str(e)})

        # 1. Only signed-in users of the app may trigger processing.
        auth = self.headers.get("Authorization", "")
        token = auth[7:] if auth.startswith("Bearer ") else ""
        try:
            user = sb.auth.get_user(token).user if token else None
        except Exception:
            user = None
        if not user:
            return self._send(401, {"error": "Not signed in"})

        # 2. Which upload?
        try:
            length = int(self.headers.get("Content-Length") or 0)
            upload_id = str(json.loads(self.rfile.read(length) or b"{}").get("upload_id", ""))
        except (ValueError, json.JSONDecodeError):
            upload_id = ""
        if not UUID.match(upload_id):
            return self._send(400, {"error": "upload_id missing or invalid"})

        # 3. Claim it, so it can't be processed twice at once.
        job = claim(sb, upload_id)
        if not job:
            return self._send(409, {"error": "This upload is already processing or done"})

        # 4. Process. run() records done/failed on the upload row itself.
        try:
            stats = run(sb, job)
            return self._send(200, {"ok": True, "stats": stats})
        except Exception as e:
            traceback.print_exc()
            return self._send(500, {"error": str(e)[:500]})
