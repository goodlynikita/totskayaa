import json
import os
import re
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from ledger import Conflict, Ledger
from reports import crm_rows, csv_rows
from watch import Watch, telegram_identity


ROOT = Path(__file__).resolve().parent
ASSETS = {"/": ("index.html", "text/html; charset=utf-8"),
          "/player.js": ("player.js", "text/javascript; charset=utf-8"),
          "/crm": ("crm.html", "text/html; charset=utf-8"),
          "/crm.js": ("crm.js", "text/javascript; charset=utf-8"),
          "/style.css": ("style.css", "text/css; charset=utf-8")}
CSP = "default-src 'self'; script-src 'self' https://telegram.org; media-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'"


def make_handler(store, bot_token, media_path, *, preview=False, crm_token='', bothelp_token='',
                 funnel_id='', title='Урок'):
    media_route = f'/media/{store.lesson}/lesson.mp4'

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def headers_for(self, status, mime, size, **extra):
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(size))
            self.send_header("Content-Security-Policy", CSP)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Cache-Control", "no-store")
            for key, value in extra.items():
                self.send_header(key.replace("_", "-"), str(value))
            self.end_headers()

        def json_reply(self, status, data, **extra):
            raw = json.dumps(data, ensure_ascii=False).encode()
            self.headers_for(status, "application/json; charset=utf-8", len(raw), **extra)
            self.wfile.write(raw)

        def authorized(self, token):
            header = self.headers.get('Authorization', '').encode('utf-8')
            return bool(token) and hmac.compare_digest(header, f'Bearer {token}'.encode())

        def signed_session(self, data):
            if preview:
                user = 'local-preview'
            else:
                try:
                    user = telegram_identity(data.get('init_data'), bot_token)
                except (ValueError, TypeError, UnicodeError) as exc:
                    raise PermissionError('Invalid Telegram authorization') from exc
            result = store.start(user)
            ticket = result.pop('media_ticket')
            return {**result, 'media_url': f'{media_route}?ticket={ticket}', 'title': title, 'preview': preview}

        def do_POST(self):
            try:
                if self.path == '/api/bothelp/issuance' and not self.authorized(bothelp_token):
                    return self.json_reply(401, {'error': 'Unauthorized source'})
                content_length = int(self.headers.get("Content-Length", "0"))
                if not 0 < content_length <= 10000 or self.headers.get_content_type() != "application/json":
                    raise ValueError("Invalid payload")
                data = json.loads(self.rfile.read(content_length))
                if not isinstance(data, dict):
                    raise ValueError("Invalid payload")
                if self.path == "/api/session":
                    result = self.signed_session(data)
                elif self.path == "/api/watch":
                    result = store.report(data.get("session"), data.get("seq"),
                                          data.get("start_ms"), data.get("end_ms"))
                elif self.path == '/api/bothelp/issuance':
                    if data.get('funnel_id') != funnel_id or data.get('lm') != store.lesson:
                        raise PermissionError('Unexpected funnel')
                    if data.get('event_name') not in {'lm_issued', 'lm_reissued'}:
                        raise ValueError('Expected an issuance event')
                    if not all(data.get(k) for k in ('telegram_user_id', 'cuser_id')):
                        raise ValueError('Missing provider IDs')
                    result = store.ledger.from_bothelp(data)
                else:
                    return self.json_reply(404, {"error": "Not found"})
                self.json_reply(200, result)
            except PermissionError:
                self.json_reply(403, {"error": "Lesson access unavailable"})
            except Conflict:
                self.json_reply(409, {"error": "Contact or delivery conflict"})
            except LookupError:
                self.json_reply(401, {"error": "Playback session expired"})
            except (ValueError, TypeError):
                self.json_reply(400, {"error": "Invalid or expired request"})

        def send_media(self, head_only):
            size = media_path.stat().st_size
            lo, hi = 0, size - 1
            selection = self.headers.get("Range")
            if selection:
                match = re.fullmatch(r"bytes=(\d*)-(\d*)", selection)
                if match and (match[1] or match[2]):
                    if match[1]:
                        lo = int(match[1])
                        hi = min(hi, int(match[2])) if match[2] else hi
                    else:
                        lo = max(0, size - int(match[2]))
                else:
                    lo = size
                if lo > hi:
                    return self.headers_for(416, "video/mp4", 0, Content_Range=f"bytes */{size}")
            extra = {"Accept_Ranges": "bytes"}
            if selection:
                extra["Content_Range"] = f"bytes {lo}-{hi}/{size}"
            self.headers_for(206 if selection else 200, "video/mp4", hi - lo + 1, **extra)
            if head_only:
                return
            with media_path.open("rb") as stream:
                stream.seek(lo)
                left = hi - lo + 1
                while left:
                    chunk = stream.read(min(left, 128 * 1024))
                    if not chunk:
                        break
                    try:
                        self.wfile.write(chunk)
                    except (BrokenPipeError, ConnectionResetError):
                        break
                    left -= len(chunk)

        def get(self, head_only=False):
            request = urlsplit(self.path)
            path = request.path
            if path == media_route:
                token = parse_qs(request.query).get('ticket', [''])[0]
                if not store.permits_media(token):
                    return self.headers_for(401, "text/plain", 0)
                return self.send_media(head_only)
            if path in {'/api/crm/watch', '/api/crm/watch.csv'}:
                if not self.authorized(crm_token):
                    return self.headers_for(401, 'text/plain', 0)
                filters = parse_qs(request.query).get('q', [''])[0][:120]
                with store.ledger.transaction(write=False) as db:
                    rows = crm_rows(db, store.lesson, filters)
                if path.endswith('.csv'):
                    raw = csv_rows(rows).encode('utf-8-sig')
                    self.headers_for(200, 'text/csv; charset=utf-8', len(raw),
                                     Content_Disposition='attachment; filename="watch.csv"')
                    if not head_only:
                        self.wfile.write(raw)
                    return
                if head_only:
                    return self.headers_for(405, 'text/plain', 0)
                return self.json_reply(200, {'mode': store.ledger.mode, 'lesson': store.lesson, 'rows': rows})
            if path not in ASSETS:
                return self.headers_for(404, "text/plain", 0)
            filename, mime = ASSETS[path]
            data = (ROOT / filename).read_bytes()
            self.headers_for(200, mime, len(data))
            if not head_only:
                self.wfile.write(data)

        def do_GET(self):
            self.get()

        def do_HEAD(self):
            self.get(head_only=True)

    return Handler


def main():
    media = Path(os.environ["VIDEO_FILE"])
    if not media.is_file() or not media.stat().st_size:
        raise SystemExit("Set VIDEO_FILE to the approved MP4")
    preview = os.getenv("LOCAL_PREVIEW") == "1"
    token = "" if preview else os.environ["TELEGRAM_BOT_TOKEN"]
    if not preview and not token:
        raise SystemExit("Set TELEGRAM_BOT_TOKEN")
    mode = 'test' if preview else os.environ['DATA_MODE']
    crm_token = os.getenv('CRM_READ_TOKEN', '')
    bothelp_token = os.getenv('BOTHELP_INGRESS_TOKEN', '')
    funnel_id = os.getenv('BOTHELP_FUNNEL_ID', '')
    if crm_token and len(crm_token) < 32:
        raise SystemExit('CRM_READ_TOKEN must be a high-entropy secret of at least 32 characters')
    if not preview and (len(bothelp_token) < 32 or not funnel_id or bothelp_token == crm_token):
        raise SystemExit('Configure an independent BotHelp ingress secret and the BotHelp funnel ID')
    if mode == 'live' and not crm_token:
        raise SystemExit('Configure CRM_READ_TOKEN in live mode')
    ledger = Ledger(os.getenv('WATCH_DB', 'preview.sqlite3' if preview else 'watch.sqlite3'), mode)
    store = Watch(ledger, os.getenv('LESSON_ID', 'LM02'), float(os.environ['LESSON_DURATION_SECONDS']),
                  int(os.environ['COMPLETION_THRESHOLD_PERCENT']), require_issued=not preview)
    server = ThreadingHTTPServer(('127.0.0.1', int(os.getenv('PORT', '8000'))), make_handler(
        store, token, media, preview=preview, crm_token=crm_token, bothelp_token=bothelp_token,
        funnel_id=funnel_id, title=os.getenv('LESSON_TITLE', 'Урок')))
    server.serve_forever()


if __name__ == "__main__":
    main()
